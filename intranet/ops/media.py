"""CPU-only matte extraction, batch canvases and silent MP4 assembly."""

import os
import subprocess
import tempfile
from functools import lru_cache
from pathlib import Path

from django.conf import settings
from install_cutout import TARGET
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

from .common import Problem, num, require, txt
from .files import image_bytes, raw_image, rgb

ROOMS = {"hall": "银白展厅", "sun": "日光长廊", "dark": "暗场秀台", "white": "白底", "clear": "透明底"}
RATIOS = {"1:1": (1080, 1080), "3:4": (1080, 1440), "9:16": (1080, 1920)}


@lru_cache(maxsize=1)
def session():
    import onnxruntime as ort

    require(TARGET.is_file(), "缺少抠图模型，请在本机运行 install_cutout.py，或上传透明 PNG。")
    config = ort.SessionOptions()
    config.intra_op_num_threads = min(8, os.cpu_count() or 4)
    return ort.InferenceSession(str(TARGET), sess_options=config, providers=["CPUExecutionProvider"])


def isolate(source):
    import numpy as np

    image = raw_image(source)
    image.thumbnail((3000, 3000))
    alpha = image.getchannel("A")
    if alpha.getextrema()[0] > 15:
        engine = session()
        x = np.asarray(rgb(image).resize((1024, 1024), Image.Resampling.LANCZOS), dtype=np.float32) / 255
        x = ((x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).astype(np.float32)
        y = engine.run(None, {engine.get_inputs()[0].name: x.transpose((2, 0, 1))[None]})[0][0, 0]
        y = 1 / (1 + np.exp(-np.clip(y, -30, 30)))
        require(y.max() - y.min() > 0.15, "主体识别不清晰，请换一张对比更明显的商品照片。")
        mask = Image.fromarray((np.clip((y - 0.02) / 0.96, 0, 1) * 255).astype(np.uint8))
        alpha = mask.resize(image.size, Image.Resampling.LANCZOS)
        image.putalpha(alpha)
    box = alpha.point(lambda v: 255 if v > 42 else 0).getbbox()
    require(box, "图片缺少清晰主体。")
    subject = image.crop(box)
    subject.info["source"] = (*image.size, box[0], box[1])
    return subject


def room(name, size):
    if name in ("white", "clear"):
        return Image.new("RGBA", size, (255, 255, 255, 255 if name == "white" else 0))
    with Image.open(settings.BASE.parent / "docs" / "rooms.webp") as sheet:
        h = sheet.height / 3
        i = ["hall", "sun", "dark"].index(name)
        im = sheet.crop((2, round(h * i) + 4, sheet.width - 2, round(h * (i + 1)) - 4))
        return ImageOps.fit(im, size, Image.Resampling.LANCZOS).convert("RGBA")


def render(im, name, size, scale, pos_x, pos_y):
    w, h = size
    canvas = room(name, size)
    factor = min(w / im.width, h / im.height) * scale / 100
    subject = im.resize(
        (max(1, round(im.width * factor)), max(1, round(im.height * factor))), Image.Resampling.LANCZOS
    )
    left = round((w - subject.width) / 2 + w * pos_x / 100)
    top = round((h - subject.height) / 2 + h * pos_y / 100)
    if name not in ("clear", "white"):
        shadow = Image.new("RGBA", size)
        draw = ImageDraw.Draw(shadow)
        cy = top + subject.height - round(h * 0.008)
        draw.ellipse(
            (left + subject.width * 0.08, cy - 0.012 * h, left + subject.width * 0.92, cy + 0.018 * h),
            fill=(0, 4, 12, 112),
        )
        canvas.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(18)))
    canvas.alpha_composite(subject, (left, top))
    sw, sh, x, y = im.info["source"]
    sx, sy = subject.width / im.width, subject.height / im.height
    alignment = {
        "ratio": w / h,
        "width": sw * sx / w,
        "height": sh * sy / h,
        "left": (left - x * sx) / w,
        "top": (top - y * sy) / h,
    }
    return canvas, alignment


def settings_for(d):
    aspect = txt(d, "ratio", "画幅")
    require(aspect in RATIOS, "画幅无效")
    names = d.get("rooms")
    require(
        isinstance(names, list)
        and 1 <= len(names) <= 5
        and all(isinstance(n, str) and n in ROOMS for n in names)
        and len(names) == len(set(names)),
        "请选择有效的背景。",
    )
    return (
        names,
        RATIOS[aspect],
        num(d.get("scale", 88), "主体比例", 40, 140),
        num(d.get("x", 0), "横移", -35, 35),
        num(d.get("y", 0), "纵移", -35, 35),
    )


def composites(files, options):
    names, size, scale, x, y = settings_for(options)
    outputs, alignments = [], []
    for img in files:
        im = isolate(bytes(img.data))
        for name in names:
            canvas, alignment = render(im, name, size, scale, x, y)
            alignments.append(alignment)
            blob = (
                image_bytes(canvas)
                if name == "clear"
                else image_bytes(canvas.convert("RGB"), "JPEG", quality=95)
            )
            ext, mime = ("png", "image/png") if name == "clear" else ("jpg", "image/jpeg")
            outputs.append(
                (f"{Path(img.name).stem[:70]}-{ROOMS[name]}-{size[0]}x{size[1]}.{ext}", mime, "product", blob)
            )
    return outputs, alignments


def font(size):
    for file in [
        os.getenv("MNGATA_FONT"),
        "C:/Windows/Fonts/msyhbd.ttc",
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    ]:
        if file and Path(file).is_file():
            return ImageFont.truetype(file, size)
    raise Problem("未找到中文字体，请设置 MNGATA_FONT。")


def short_video(files, captions, style, seconds):
    import imageio_ffmpeg as ffmpeg

    w, h = 720, 1280
    with tempfile.TemporaryDirectory(dir=settings.RUNTIME) as root:
        for i, f in enumerate(files):
            im = rgb(raw_image(bytes(f.data)))
            base = ImageOps.fit(im, (w, h)).filter(ImageFilter.GaussianBlur(36)).convert("RGBA")
            base.alpha_composite(Image.new("RGBA", (w, h), (1, 11, 20, 146)))
            im = ImageOps.contain(im, (w, 960), Image.Resampling.LANCZOS)
            base.paste(im, ((w - im.width) // 2, (h - im.height) // 2 - 45))
            draw = ImageDraw.Draw(base)
            draw.text((46, 60), f"{style.code[:16]}   /   {i + 1:02d}", font=font(24), fill="#efff17")
            line = captions[i].strip()[:32]
            draw.multiline_text(
                (42, 1084),
                "\n".join(line[j : j + 16] for j in range(0, len(line), 16)),
                font=font(38),
                fill="white",
                spacing=12,
                stroke_width=1,
                stroke_fill="#0d1628",
            )
            base.convert("RGB").save(Path(root) / f"{i:03d}.png")
        target = Path(root) / "result.mp4"
        p = subprocess.run(
            [
                ffmpeg.get_ffmpeg_exe(),
                "-v",
                "error",
                "-nostdin",
                "-framerate",
                f"1/{seconds}",
                "-i",
                str(Path(root) / "%03d.png"),
                "-c:v",
                "libx264",
                "-pix_fmt",
                "yuv420p",
                "-crf",
                "18",
                "-threads",
                "4",
                "-vf",
                "fps=24",
                "-movflags",
                "+faststart",
                "-an",
                str(target),
            ],
            timeout=130,
            check=False,
            capture_output=True,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        require(p.returncode == 0 and target.is_file(), "短片编码失败，请尝试精简图片。")
        return (f"{style.code}-竖版短片.mp4", "video/mp4", "video", target.read_bytes())


PRODUCT_MODES = {"poster": "商品海报", "crop": "材质特写", "resize": "多画幅适配"}


def product_options(key, opts, files):
    require(files and all(f["mime"].startswith("image/") for f in files), "请选择本款图片。")
    if key == "resize":
        require(len(files) <= 4, "一次最多选择四张图片，导出十二个画幅。")
        return {}
    ratio = txt(opts, "ratio", "画幅")
    require(ratio in RATIOS, "请选择画幅。")
    if key == "crop":
        return {
            "ratio": ratio,
            "cx": num(opts.get("cx", 50), "横坐标", 0, 100),
            "cy": num(opts.get("cy", 50), "纵坐标", 0, 100),
            "percent": num(opts.get("percent", 40), "截取比例", 10, 100),
        }
    headline = txt(opts, "headline", "主标题", 24)
    sub = txt(opts, "subtitle", "副标题", 45, True)
    require(not any(c in headline + sub for c in "\r\n\t"), "海报标题请使用单行文字。")
    tone = txt(opts, "layout", "海报底色", 12)
    require(tone in ("night", "pearl"), "请选择海报底色。")
    return {"ratio": ratio, "headline": headline, "subtitle": sub, "layout": tone}


def fit_font(draw, text, size, max_width):
    while size > 16 and draw.textlength(text, font=font(size)) > max_width:
        size -= 2
    return font(size)


def poster(im, size, opts):
    w, h = size
    background, ink, accent, quiet = (
        ("#071420", "#f7f8fa", "#edff1a", "#b8cbd4")
        if opts["layout"] == "night"
        else ("#eeeae3", "#181a1a", "#ae421e", "#695c50")
    )
    out = Image.new("RGB", size, background)
    draw = ImageDraw.Draw(out)
    block = 275 if opts["subtitle"] else 220
    usable = h - block
    # Protect all edges of the original. An extended backdrop fills the remaining width.
    wide = ImageOps.fit(rgb(im), (w, usable)).filter(ImageFilter.GaussianBlur(62))
    layer = Image.blend(wide, Image.new("RGB", wide.size, background), 0.42)
    out.paste(layer, (0, 0))
    original = ImageOps.contain(im, (w, usable), Image.Resampling.LANCZOS)
    out.paste(original, ((w - original.width) // 2, (usable - original.height) // 2), original)
    draw.rectangle((58, usable + 41, 150, usable + 47), fill=accent)
    draw.text(
        (52, usable + 68),
        opts["headline"],
        font=fit_font(draw, opts["headline"], 96, w - 110),
        fill=ink,
        anchor="lt",
    )
    if opts["subtitle"]:
        draw.text(
            (58, usable + 187),
            opts["subtitle"],
            font=fit_font(draw, opts["subtitle"], 35, w - 120),
            fill=quiet,
            anchor="lt",
        )
    return out


def product_views(files, key, opts):
    images = []
    for f in files:
        im = raw_image(bytes(f.data))
        im.thumbnail((4096, 4096))
        sizes = list(RATIOS.values()) if key == "resize" else [RATIOS[opts["ratio"]]]
        for w, h in sizes:
            if key == "poster":
                canvas = poster(im, (w, h), opts)
            elif key == "crop":
                width, height = im.size
                z = min(width / w, height / h) * opts["percent"] / 100
                rw = max(1, round(w * z))
                rh = max(1, round(h * z))
                x = max(0, min(width - rw, round(width * opts["cx"] / 100 - rw / 2)))
                y = max(0, min(height - rh, round(height * opts["cy"] / 100 - rh / 2)))
                canvas = rgb(im.crop((x, y, x + rw, y + rh))).resize((w, h), Image.Resampling.LANCZOS)
            else:
                canvas = Image.new("RGB", (w, h), "white")
                article = ImageOps.contain(im, (w, h), Image.Resampling.LANCZOS)
                canvas.paste(article, ((w - article.width) // 2, (h - article.height) // 2), article)
            images.append(
                (
                    f"{Path(f.name).stem[:66]}-{PRODUCT_MODES[key]}-{w}x{h}.jpg",
                    "image/jpeg",
                    "product",
                    image_bytes(canvas, "JPEG", quality=95, subsampling=0),
                )
            )
    return images
