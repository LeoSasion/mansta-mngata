"""Workshop handoff. The file is generated from the approved batch, never from the latest AI draft."""

import io
import math
from decimal import Decimal

from django.utils import timezone

from .common import pick
from .models import Batch, StyleRecord

PHASES = {
    "purchase": "待到料",
    "ready": "待开工",
    "making": "生产中",
    "inspection": "待质检",
    "rework": "返修中",
    "closed": "已完成",
    "cancelled": "已取消",
}


def workbook(pk):
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter
    from openpyxl.worksheet.properties import PageSetupProperties

    b = pick(Batch, pk)
    s = b.sku.style
    spec, name = s.spec, s.name
    if s.revision != b.revision:
        record = StyleRecord.objects.filter(style=s, revision=b.revision).first()
        spec = record.definition["spec"] if record else "请调阅原版工艺单。"
        name = record.definition["name"] if record else s.code
    code = b.work_order or b.number
    rows = (
        Batch.objects.filter(work_order=code, sku__style=s, revision=b.revision)
        .select_related("sku")
        .order_by("pk")
        if b.work_order
        else [b]
    )
    active = [x for x in rows if x.state != "cancelled"]
    total = sum(x.qty for x in active)
    book = Workbook()
    order = book.active
    order.title = "生产通知单"
    bom = book.create_sheet("分批用料")
    now = timezone.localtime().strftime("%Y-%m-%d %H:%M")

    def line(sheet, values, kind="normal", merge=False, height=26):
        idx = sheet.max_row + 1 if sheet["A1"].value is not None else 1
        if merge:
            sheet.merge_cells(start_row=idx, end_row=idx, start_column=1, end_column=7)
        sheet.row_dimensions[idx].height = height
        for col, value in enumerate(values, 1):
            c = sheet.cell(idx, col)
            c.value = value
            if isinstance(value, str):
                c.data_type = "s"
            bg, fg = {
                "title": ("0B1D30", "FFFFFF"),
                "section": ("DFF052", "132338"),
                "header": ("1A384C", "FFFFFF"),
                "total": ("DCEAF3", "142B44"),
            }.get(kind, ("F3F7FA" if idx % 2 else "FFFFFF", "162E41"))
            c.fill = PatternFill("solid", fgColor=bg)
            c.font = Font(
                name="Microsoft YaHei", size=16 if kind == "title" else 10, bold=kind != "normal", color=fg
            )
            c.alignment = Alignment(
                vertical="center",
                horizontal="left" if merge or col == 1 else "center",
                wrap_text=True,
                indent=1 if merge else 0,
            )
            c.border = Border(bottom=Side(style="hair", color="B6CCDC"))
        return idx

    for sheet in (order, bom):
        sheet.sheet_view.showGridLines = False
        sheet.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)
        sheet.page_setup.paperSize = sheet.PAPERSIZE_A4
        sheet.page_setup.orientation = "landscape"
        sheet.page_setup.fitToWidth = 1
        sheet.page_setup.fitToHeight = 0
        sheet.oddFooter.left.text = "MNGATA  /  " + now
        sheet.oddFooter.right.text = "&P / &N"
        for i, w in enumerate([29, 26, 19, 15, 15, 17, 16], 1):
            sheet.column_dimensions[get_column_letter(i)].width = w
        line(sheet, ["曼斯塔 x MNGATA     /     " + sheet.title + "     ·     " + code], "title", True, 42)
        line(
            sheet,
            [
                f"{s.code}    {name}   /   V{b.revision}     ·     {b.vendor}      ·      交货 {b.deadline.isoformat()}"
            ],
            "section",
            True,
            32,
        )
        line(
            sheet,
            [
                f"下达 {total} 件    /    有效批次 {len(active)}    /    含取消批次时请按行核对状态，仅执行有效批次。"
            ],
            "total",
            True,
        )
        sheet.print_title_rows = "1:4"
        sheet.freeze_panes = "B5"

    line(order, ["生产批号", "商品编码", "颜色", "尺码", "下达件数", "当前状态", "累计合格"], "header")
    for x in rows:
        line(
            order,
            [
                x.number,
                x.sku.code,
                x.sku.color,
                x.sku.size,
                0 if x.state == "cancelled" else x.qty,
                PHASES[x.state],
                x.good,
            ],
            height=32,
        )
    line(order, ["有效合计", "", "", "", total, "", sum(x.good for x in active)], "total")
    line(order, ["封样工艺   /   V" + str(b.revision)], "header", True)
    for para in spec.splitlines() or [""]:
        for j in range(0, len(para) or 1, 180):
            text = para[j : j + 180]
            line(order, [text], "normal", True, max(25, math.ceil(len(text) / 55) * 20))
    line(
        order,
        [
            "首件确认 __________________      成衣终检 __________________      收货签名 __________________      日期 ______________"
        ],
        "total",
        True,
        42,
    )

    line(bom, ["生产批号", "面辅料", "单耗", "单位", "损耗率", "需求量", "已收数量"], "header")
    materials = {}
    for x in active:
        for item in x.materials:
            key = (item["name"], item["unit"])
            need, received = Decimal(item["need"]), Decimal(item["received"])
            used, stocked = materials.get(key, (0, 0))
            materials[key] = (used + need, stocked + received)
            line(
                bom,
                [x.number, key[0], Decimal(item["usage"]), key[1], item["waste"] / 10000, need, received],
                height=32,
            )
            bom.cell(bom.max_row, 5).number_format = "0.00%"
    if materials:
        line(bom, ["按同名同单位汇总   /   用料已含损耗"], "section", True)
        for (mat, unit), (need, received) in materials.items():
            line(bom, ["合计", mat, "", unit, "", need, received], "total")
    else:
        line(bom, ["本单无待执行的分项用料。"], "normal", True)
    for sheet in (order, bom):
        sheet.print_area = f"A1:G{sheet.max_row}"
    out = io.BytesIO()
    book.save(out)
    return out.getvalue(), f"{code}-V{b.revision}-生产单.xlsx"
