"""Confirmed order imports reuse the same transactional actions as single-record entry."""

from . import trading, workflow
from .common import day, fen, num, require, txt, yuan
from .models import Batch, Sale

# These are explicit local import templates, not remote API responses.
TYPES = {"reserve": "待发货订单", "dispatch": "出库与取消回执", "request": "待处理售后"}
COLUMNS = {
    "reserve": "店铺编号 线上订单号 订单明细号 商品编码 下单日期 订单状态 销售数量 分摊后实收 费用 锁库方式",
    "dispatch": "店铺编号 线上订单号 订单明细号 商品编码 数量 处理结果 发货凭证或取消原因 生产批号",
    "request": "店铺编号 线上订单号 订单明细号 商品编码 售后单号 售后日期 售后状态 退货数量 申请金额 退款原因",
}
EXTRA = {
    "reserve_kind": "锁库方式|reserve_kind",
    "scope": "锁定口径|stock_scope",
    "outcome": "处理结果|dispatch_result",
    "proof": "发货凭证或取消原因|发货凭证|物流单号|proof",
    "batch": "生产批号|batch_no",
    "requested": "申请金额|应退金额|apply_amount",
}
LIMIT = 300


def fields(v, kind):
    row = {
        k: txt(v, k, label, 120 if k == "line" else 100)
        for k, label in (
            ("channel", "店铺编号"),
            ("ref", "线上订单号"),
            ("line", "订单明细号"),
            ("sku", "商品编码"),
        )
    }
    row["qty"] = num(v["qty"], "数量", 0 if kind == "request" else 1, 100000)
    if kind == "reserve":
        require(
            v["status"] in ("待发货", "待出库", "已付款待发货"),
            "只导入已付款待发货明细，请移除已发货、取消和未付款单。",
        )
        require(v["reserve_kind"] in ("新增锁定", "转入占用"), "锁库方式请填 新增锁定 或 转入占用。")
        row.update(
            day=day(v["day"]).isoformat(),
            amount=fen(v["amount"], "分摊后实收", True),
            fees=fen(v["fees"] or 0, "费用"),
            mode=v["reserve_kind"],
        )
    elif kind == "dispatch":
        if v["outcome"] == "暂缓":
            require(not v["proof"] and not v["batch"], "暂缓行请清除发货凭证和批号，或明确选发货/取消。")
            return {"skip": "暂缓明细未处理。", "sku": row["sku"]}
        require(v["outcome"] in ("发货", "取消"), "处理结果请填 发货、取消 或 暂缓。")
        require(v["outcome"] != "取消" or not v["batch"], "取消订单请移除生产批号。")
        row.update(
            step="ship" if v["outcome"] == "发货" else "cancel",
            proof=txt(v, "proof", "发货凭证或取消原因", 120),
            batch=txt(v, "batch", "生产批号", 80, True),
        )
    else:
        require(
            v["status"] in ("待处理", "申请中", "待审核", "待退货"), "只处理待办申请，已完结售后请单独核对。"
        )
        row.update(
            rref=txt(v, "rref", "售后单号", 120),
            day=day(v["rday"]).isoformat(),
            amount=fen(v["requested"], "申请金额", True),
            reason=txt(v, "reason", "退款原因", 220),
        )
    return row


def reserve(user, row, s, existing):
    n = row["qty"]
    if existing:
        require(
            existing.state == "reserved"
            and existing.sku_id == s.pk
            and existing.qty == n
            and existing.day.isoformat() == row["day"]
            and existing.amount == row["amount"]
            and existing.fees == row["fees"],
            "该订单明细的状态、色码、件数或金额与现有记录不符。",
        )
        return "skip", "待发货单已登记，不重复锁库。", existing.pk
    prior = [s.pk, s.stock, s.value, s.reserved, s.external_hold, s.style.revision, s.style.floor]
    if row["mode"] == "转入占用":
        require(n <= s.external_hold, "快照外部占用不足，不能将同一份占用重复转入。")
        s.external_hold -= n
        s.reserved -= n
        s.save(update_fields=["external_hold", "reserved"])
    result = trading.order(
        user,
        {
            "sku": s.pk,
            "channel": row["channel"],
            "ref": row["ref"],
            "qty": n,
            "line": row["line"],
            "day": row["day"],
            "amount": yuan(row["amount"]),
            "fees": yuan(row["fees"]),
        },
    )
    sale = Sale.objects.get(pk=result["sale"])
    sale.source = "file"
    sale.save(update_fields=["source"])
    workflow.shipping(user, sale, "待发货导入 · " + row["mode"])
    return (
        "post",
        f"{sale.channel} / {sale.ref} / {sale.line} · {row['mode']} {n} 件 · 实收 ¥{yuan(sale.amount)}",
        prior,
    )


def fulfill(user, row, s, sale):
    ship = row["step"] == "ship"
    require(sale.qty == row["qty"], "数量不同，请按完整订单明细核对。")
    if sale.state != "reserved":
        require(
            sale.state == ("shipped" if ship else "cancelled")
            and sale.fulfillment == row["proof"]
            and (sale.batch.number if sale.batch_id else "") == row["batch"],
            "订单已处理，回执、批号或状态冲突。",
        )
        return "skip", "已登记相同回执。", sale.pk
    d = {"id": sale.pk, "step": row["step"], "proof": row["proof"]}
    if row["batch"]:
        batch = Batch.objects.filter(sku=s, number=row["batch"]).first()
        require(batch, "生产批号与商品编码不匹配。")
        d["batch"] = batch.pk
    ticket = workflow.active().filter(subject="sale", ref=sale.pk).values_list("pk", "version").first()
    prior = [sale.pk, sale.mark_version, s.stock, s.reserved, s.value, d.get("batch"), ticket]
    workflow.enforce(user, "ship", d)
    trading.ship(user, d)
    sale.refresh_from_db()
    workflow.shipping(user, sale, "批量登记 · " + row["proof"])
    result = f"扣减 {sale.qty} 件 · 结转成本 ¥{yuan(sale.cost)}" if ship else f"取消并释放 {sale.qty} 件"
    return "post", f"{sale.channel} / {sale.ref} / {sale.line} · {result} · {row['proof']}", prior


def request(user, row, sale):
    require(sale.day.isoformat() <= row["day"], "申请日期早于原订单。")
    existing = sale.refunds.filter(ref=row["rref"]).first()
    if existing:
        require(
            existing.state == "pending"
            and existing.qty == row["qty"]
            and existing.amount == row["amount"]
            and existing.reason == row["reason"]
            and existing.day.isoformat() == row["day"],
            "该售后号已办理或内容不一致。",
        )
        return "skip", "申请已登记。", existing.pk
    prior = [sale.pk, list(sale.refunds.order_by("pk").values_list("ref", "state", "amount", "qty"))]
    result = trading.refund(
        user,
        {
            "id": sale.pk,
            "qty": row["qty"],
            "ref": row["rref"],
            "amount": yuan(row["amount"]),
            "reason": row["reason"],
        },
    )
    refund = sale.refunds.get(pk=result["refund"])
    refund.day = day(row["day"])
    refund.save(update_fields=["day"])
    workflow.refund(user, refund, "售后申请导入")
    return (
        "post",
        f"{sale.ref} / {sale.line} · {refund.ref} · ¥{yuan(refund.amount)} · "
        + ("交仓库验货" if refund.qty else "待财务复核"),
        prior,
    )


def post(user, kind, row, s):
    sale = Sale.objects.filter(channel=row["channel"], ref=row["ref"], line=row["line"]).first()
    if kind == "reserve":
        return reserve(user, row, s, sale)
    require(sale and sale.sku_id == s.pk, "未匹配到该店铺、单号、明细号和商品编码。")
    if kind == "dispatch":
        if not user.is_staff:
            require(
                workflow.active().filter(subject="sale", ref=sale.pk, owner=user).exists(),
                "只能批量办理已由本人认领的发货单。",
            )
        return fulfill(user, row, s, sale)
    return request(user, row, sale)


def dispatch_sheet(user, style):
    import io
    from collections import Counter

    from openpyxl import Workbook
    from openpyxl.comments import Comment
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.utils import get_column_letter
    from openpyxl.worksheet.datavalidation import DataValidation

    qs = (
        Sale.objects.filter(state="reserved")
        .exclude(flag="block")
        .exclude(pk__in=workflow.active().filter(subject="sale", state="hold").values("ref"))
    )
    if style:
        qs = qs.filter(sku__style=style)
    if not user.is_superuser:
        if not user.is_staff:
            qs = qs.filter(pk__in=workflow.active().filter(subject="sale", owner=user).values("ref"))
        else:
            qs = qs.exclude(
                pk__in=workflow.active()
                .filter(subject="sale", owner__isnull=False)
                .exclude(owner=user)
                .values("ref")
            )
    rows = list(qs.select_related("sku__style").order_by("day", "pk")[:LIMIT])
    require(rows, "没有你可批量办理的待发货单。请先认领、解除挂起或核对库存。")
    book = Workbook()
    sheet = book.active
    sheet.title = "出库回执"
    summary = book.create_sheet("分码拣货")
    for tab, headers, widths in [
        (sheet, COLUMNS["dispatch"].split(), (21, 28, 28, 24, 10, 15, 32, 23)),
        (summary, ["款号", "商品名称", "商品编码", "颜色", "尺码", "待拣件数"], (18, 28, 26, 16, 12, 14)),
    ]:
        tab.append(headers)
        tab.freeze_panes = "A2"
        tab.sheet_view.showGridLines = False
        for idx, w in enumerate(widths, 1):
            tab.column_dimensions[get_column_letter(idx)].width = w

    def add(t, values):
        t.append(values)
        for c in t[t.max_row]:
            if c.value is None or isinstance(c.value, str):
                c.data_type = "s"
                c.number_format = "@"

    counts = Counter()
    for line in rows:
        s = line.sku
        add(sheet, [line.channel, line.ref, line.line, s.code, line.qty, "暂缓", None, None])
        counts[s.style.code, s.style.name, s.code, s.color, s.size] += line.qty
    for sk, n in sorted(counts.items()):
        add(summary, [*sk, n])
    for tab in book.worksheets:
        tab.auto_filter.ref = tab.dimensions
        tab.sheet_properties.pageSetUpPr.fitToPage = True
        tab.page_setup.orientation = "landscape"
        tab.page_setup.fitToWidth = 1
        tab.page_setup.fitToHeight = 0
        tab.print_title_rows = "1:1"
        for i, line in enumerate(tab.iter_rows(), 1):
            tab.row_dimensions[i].height = 26 if i > 1 else 32
            for c in line:
                editable = tab == sheet and c.column >= 6
                base = "F6FAFC" if i % 2 == 0 else "EAF1F7"
                fill = ("155061" if editable else "102439") if i == 1 else ("FFF5C9" if editable else base)
                c.fill = PatternFill("solid", fgColor=fill)
                c.font = Font(
                    name="Microsoft YaHei", size=10, bold=i == 1, color="FFFFFF" if i == 1 else "102439"
                )
                c.alignment = Alignment(vertical="center", horizontal="center", shrinkToFit=True)
    select = DataValidation(
        type="list", formula1='"暂缓,发货,取消"', allow_blank=False, showErrorMessage=True
    )
    select.error = "请选择 暂缓、发货 或 取消。"
    sheet.add_data_validation(select)
    select.add(f"F2:F{len(rows) + 1}")
    sheet["F1"].comment = Comment(
        "仅按已核实的回执填发货或取消，暂缓的明细不变更。导入时读取首张表。", "MNGATA"
    )
    sheet["G1"].comment = Comment("按单行填写真实回执号或取消依据，勿填收件人信息。", "MNGATA")
    out = io.BytesIO()
    book.save(out)
    book.close()
    return out.getvalue()
