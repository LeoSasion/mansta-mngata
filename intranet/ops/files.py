"""Authenticated file intake, local OCR and document extraction."""

import io
import re
from functools import lru_cache
from pathlib import Path
from threading import Lock

from PIL import Image, ImageOps, UnidentifiedImageError

from .common import Problem, event, require, style_for
from .models import Asset
from .tabular import as_text, safe_archive, safe_file, table

MIME = {
    "txt": "text/plain",
    "md": "text/plain",
    "csv": "text/csv",
    "pdf": "application/pdf",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "xls": "application/vnd.ms-excel",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}
IMAGES = {"PNG": "image/png", "JPEG": "image/jpeg", "WEBP": "image/webp"}
Image.MAX_IMAGE_PIXELS = 36_000_000


def raw_image(data):
    try:
        with Image.open(io.BytesIO(data)) as im:
            require(
                im.format in IMAGES and im.width * im.height <= Image.MAX_IMAGE_PIXELS,
                "图片需为 JPG、PNG 或 WebP，最多 3600 万像素。",
            )
            im.load()
            return ImageOps.exif_transpose(im).convert("RGBA")
    except (UnidentifiedImageError, Image.DecompressionBombError, ValueError, OSError):
        raise Problem("无法读取图片，请重新导出为 JPG、PNG 或 WebP。")


def image_bytes(im, fmt="PNG", **options):
    file = io.BytesIO()
    im.save(file, format=fmt, **options)
    return file.getvalue()


def rgb(im):
    if im.mode == "RGB":
        return im
    bg = Image.new("RGB", im.size, "white")
    bg.paste(im, mask=im.getchannel("A"))
    return bg


def clean_name(name):
    return re.sub(r"[^\w\u4e00-\u9fff.() -]", "_", name)[:160].lstrip(".") or "文件"


def save_asset(user, style, name, mime, kind, blob, note="", revision=None, job=None):
    require(len(blob) <= 32 * 1024**2, "文件过大，请降低分辨率。")
    return Asset.objects.create(
        generated_by=job,
        style=style,
        revision=revision or style.revision,
        name=clean_name(name),
        mime=mime,
        kind=kind,
        size=len(blob),
        data=blob,
        creator=user,
        note=note[:450],
    )


def approved_media(style, ids):
    pending = (
        Asset.objects.filter(style=style, pk__in=ids, generated_by__isnull=False)
        .exclude(generated_by__status="accepted")
        .values_list("generated_by_id", flat=True)
        .first()
    )
    require(not pending, f"请先复核并采纳工作台素材 #{pending}，或更换图片或视频。", 409)


def upload(user, d, files):
    s = style_for(d)
    require(1 <= len(files) <= 12, "每次上传 1 至 12 份文件。")
    ids = []
    for f in files:
        name, blob = safe_file(f)
        ext = Path(name).suffix.lower().lstrip(".")
        kind = "document"
        if ext in ("jpg", "jpeg", "png", "webp"):
            im = raw_image(blob)
            kind = "original"
            # A second JPEG pass changes sampled colours. Preserve decoded pixels without EXIF.
            im.info.clear()
            if im.getextrema()[3][0] == 255:
                im = im.convert("RGB")
            if im.width * im.height <= 9_000_000:
                blob, mime, name = image_bytes(im), "image/png", Path(name).stem[:140] + ".png"
            else:
                blob, mime, name = (
                    image_bytes(im, "WEBP", lossless=True, method=2),
                    "image/webp",
                    Path(name).stem[:140] + ".webp",
                )
        else:
            require(ext in MIME, "仅支持 JPG、PNG、WebP、PDF、DOCX、XLS(X)、CSV、TXT、MD。")
            if ext in ("xlsx", "docx"):
                safe_archive(blob)
            if ext == "pdf":
                require(blob.startswith(b"%PDF-"), "不是有效的 PDF。")
            mime = MIME[ext]
        ids.append(save_asset(user, s, name, mime, kind, blob).pk)
    event(user, s, "上传资料", f"{len(ids)} 份 · 资料编号 " + ", ".join(map(str, ids)), s.code)
    return {"assets": ids, "message": f"已归档 {len(ids)} 份资料。"}


@lru_cache(maxsize=1)
def ocr_engine():
    from rapidocr import RapidOCR

    return RapidOCR(
        params={
            "EngineConfig.onnxruntime.intra_op_num_threads": 4,
            "EngineConfig.onnxruntime.inter_op_num_threads": 1,
        }
    )


def ocr(im):
    import numpy as np

    im.thumbnail((1800, 1800))
    out = ocr_engine()(np.asarray(rgb(im))[:, :, ::-1].copy())
    return "\n".join(
        ("" if conf >= 0.85 else "[待核对] ") + t for t, conf in zip(out.txts or (), out.scores or ())
    )


_pdf_lock = Lock()


def pdf_text(data):
    with _pdf_lock:
        return _read_pdf(data)


def _read_pdf(data):
    import pypdfium2 as pdf

    chunks = []
    with pdf.PdfDocument(data) as doc:
        n = len(doc)
        for i in range(min(n, 16)):
            page = doc[i]
            text_page = page.get_textpage()
            txt = text_page.get_text_bounded().strip()
            text_page.close()
            if not txt and i < 6:
                scale = min(2, 1600 / max(page.get_size()))
                txt = ocr(page.render(scale=scale).to_pil().convert("RGBA"))
            chunks.append(f"第 {i + 1} 页\n{txt or '未提取到文字'}")
            page.close()
        if n > 16:
            chunks.append(f"文档共 {n} 页，只解析前 16 页，扫描页最多前 6 页。")
    return "\n".join(chunks)


def extract(asset, use_ocr=True):
    data = bytes(asset.data)
    name = asset.name
    ext = Path(name).suffix.lower()
    if asset.mime.startswith("image/"):
        return ocr(raw_image(data)) if use_ocr else ""
    if ext == ".pdf":
        return pdf_text(data)
    if ext in (".csv", ".xls", ".xlsx"):
        values = table(name, data)
        header = values[0]
        keep = [
            i
            for i, field in enumerate(header)
            if not re.search(
                "姓名|地址|电话|手机|收件|收货人|证件|邮箱|receiver|buyer|address|mobile|email|phone",
                field,
                re.IGNORECASE,
            )
        ]
        return "\n".join("\t".join(line[i] for i in keep if i < len(line)) for line in values)
    if ext == ".docx":
        from docx import Document

        doc = Document(io.BytesIO(data))
        return "\n".join(
            [p.text for p in doc.paragraphs]
            + ["\t".join(c.text for c in r.cells) for t in doc.tables for r in t.rows]
        )
    if ext in (".txt", ".md"):
        return as_text(data)
    raise Problem("当前任务不支持此文件。")
