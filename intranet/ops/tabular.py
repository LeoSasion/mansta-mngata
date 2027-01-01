"""Readers shared by the import preview and the local document tool."""

import csv
import io
import zipfile
from datetime import datetime
from pathlib import Path

from .common import Problem, require

MAX_FILE = 12 * 1024 * 1024
MAX_ROWS = 10000


def safe_file(file):
    require(file and 0 < file.size <= MAX_FILE, "请上传不超过 12 MB 的非空文件。")
    return Path(file.name).name[:150], file.read()


def safe_archive(blob):
    try:
        with zipfile.ZipFile(io.BytesIO(blob)) as z:
            entries = z.infolist()
            require(
                len(entries) <= 2500 and sum(x.file_size for x in entries) <= 90 * 1024**2,
                "文件解压后过大，请分批上传。",
            )
    except zipfile.BadZipFile:
        raise Problem("文件损坏，或不是有效的 Office 文件。")


def as_text(blob):
    for codec in ["utf-8-sig", "gb18030", "utf-16"]:
        try:
            return blob.decode(codec)
        except UnicodeError:
            pass
    raise Problem("无法识别编码，请另存为 UTF-8。")


def cell(v):
    if v is None:
        return ""
    if isinstance(v, datetime):
        return v.strftime("%Y-%m-%d %H:%M:%S")
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v).strip()


def table(name, blob, limit=MAX_ROWS):
    ext = Path(name).suffix.lower()
    wc = None
    rows = []
    try:
        if ext in (".csv", ".tsv"):
            content = as_text(blob)
            sep = (
                "\t"
                if ext == ".tsv" or content.split("\n")[0].count("\t") > content.split("\n")[0].count(",")
                else ","
            )
            data = csv.reader(io.StringIO(content), delimiter=sep, strict=True)
        elif ext == ".xlsx":
            import openpyxl

            safe_archive(blob)
            wc = openpyxl.load_workbook(io.BytesIO(blob), data_only=True, read_only=True, keep_links=False)
            page = wc.worksheets[0]
            require(not page.max_column or page.max_column <= 300, "表格列过多，请仅保留相关字段。")
            require(not page.max_row or page.max_row <= limit + 1, f"请拆分到每批 {limit} 行以内。")
            data = page.iter_rows(values_only=True)
        elif ext == ".xls":
            import xlrd

            book = xlrd.open_workbook(file_contents=blob, on_demand=True)
            sheet = book.sheet_by_index(0)
            data = (
                [
                    xlrd.xldate_as_datetime(c.value, book.datemode)
                    if c.ctype == xlrd.XL_CELL_DATE
                    else c.value
                    for c in sheet.row(i)
                ]
                for i in range(sheet.nrows)
            )
        else:
            raise Problem("请使用 CSV、XLS、XLSX 或 JSON 文件。")
        for i, row in enumerate(data):
            require(i <= limit and len(row) <= 300, f"请拆分到每批 {limit} 行、300 列以内。")
            values = [cell(v) for v in row]
            if any(values):
                rows.append(values)
        require(rows, "没有非空数据。")
    except Problem:
        raise
    except Exception:
        raise Problem("表格无法读取，请取消加密或另存为 CSV。")
    finally:
        if wc:
            wc.close()
    return rows


def csv_bytes(rows):
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer)
    for row in rows:
        writer.writerow(
            [
                "'" + v if isinstance(v, str) and v.lstrip().startswith(("=", "+", "-", "@")) else v
                for v in row
            ]
        )
    return buffer.getvalue().encode("utf-8-sig")
