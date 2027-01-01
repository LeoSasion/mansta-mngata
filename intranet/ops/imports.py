"""Review the exact posting function in a rolled-back savepoint before committing."""

import hashlib
import json
from datetime import timedelta

from django.db import IntegrityError, transaction
from django.db.models import Sum
from django.utils import timezone

from . import live_orders
from .common import Problem, day, event, pick, ratio, require, reviewer, stale, yuan
from .jst_read import HEADERS, KINDS, parse
from .models import ImportPlan, Movement, Refund, Sale, Sku, Style
from .production import move
from .tabular import MAX_ROWS, csv_bytes, safe_file
from .trading import validate_refund


def fingerprint(data):
    return hashlib.sha256(json.dumps(data, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def template(kind):
    require(kind in KINDS, "无此模板。")
    return csv_bytes([HEADERS[kind].split()])


def product(row):
    require(
        not Style.objects.filter(code__iexact=row["code"]).exclude(code=row["code"]).exists(),
        "款号与已有款号大小写冲突。",
    )
    style, _ = Style.objects.get_or_create(
        code=row["code"],
        defaults={"name": row["name"], "price": row["price"], "floor": row["price"], "labor": row["cost"]},
    )
    sku = Sku.objects.filter(code=row["sku"]).first()
    if sku:
        require(
            sku.style_id == style.id
            and (not row["color"] or row["color"] == sku.color)
            and (not row["size"] or row["size"] == sku.size),
            "编码与已有款式或颜色尺码冲突。",
        )
        return "skip", "已有商品，未覆盖原资料。", style.pk
    require(not style.approved, "该款已封样，请先在款式页修订后新增色码。")
    require(not Sku.objects.filter(code__iexact=row["sku"]).exists(), "商品编码与已有编码大小写冲突。")
    if row["color"] and row["size"]:
        require(
            not style.skus.filter(color=row["color"], size=row["size"]).exists(),
            "该颜色尺码已有编码，请核实。",
        )
    Sku.objects.create(style=style, code=row["sku"], color=row["color"], size=row["size"], cost=row["cost"])
    return "post", f"{row['code']} · {row['name']} · {row['color']} {row['size']}", style.pk


def stock(user, row, sku, receipt):
    unit = row["cost"] if row["cost"] is not None else sku.cost
    count = row["qty"]
    require(not count or unit > 0, "库存需提供非零单位成本。")
    before = [sku.stock, sku.value, sku.reserved, sku.external_hold]
    local = sku.reserved - sku.external_hold
    external = row["hold"] - local if row.get("scope") == "全部锁定" else row["hold"]
    require(external >= 0, "快照全部锁定低于本机待发货数，请对账。")
    require(local >= 0 and local + external <= count, "本机锁单与来源占用合计超过库存。")
    sku.reserved = local + external
    sku.external_hold = external
    money = count * unit
    suffix = f"实存 {sku.stock} → {count} · 外部占用 {before[3]} → {external} · 库存金额 ¥{yuan(sku.value)} → ¥{yuan(money)}"
    if before == [count, money, sku.reserved, sku.external_hold]:
        return "skip", "账实一致。", before
    latest = Movement.objects.filter(sku=sku).order_by("-pk").values_list("pk", flat=True).first()
    move(user, sku, count - sku.stock, money - sku.value, "导入盘点", receipt)
    sku.save(update_fields=["external_hold"])
    return "post", suffix, [before, latest]


def history(row, sku):
    channel, ref, line = row["channel"], row["ref"], row["line"]
    prior = Sale.objects.filter(channel=channel, ref=ref, line=line).first()
    if prior:
        require(
            prior.state == "shipped"
            and prior.qty == row["qty"]
            and prior.amount == row["amount"]
            and prior.sku_id == sku.pk
            and prior.day.isoformat() == row["day"]
            and prior.fees == row["fees"]
            and (row["cost"] is None or prior.cost == row["cost"] * row["qty"]),
            "订单明细已存在，但状态、日期、数量或金额不同，请先对账。",
        )
        return "skip", "该销售行已入账。", prior.pk
    cost, basis = row["cost"], "imported"
    if cost is None:
        cost, basis = sku.cost or None, "estimated" if sku.cost else "missing"
    sale = Sale.objects.create(
        sku=sku,
        channel=channel,
        ref=ref,
        line=line,
        day=day(row["day"]),
        qty=row["qty"],
        amount=row["amount"],
        fees=row["fees"],
        cost=cost * row["qty"] if cost is not None else None,
        cost_basis=basis,
        source="jst",
        state="shipped",
    )
    hint = {"estimated": " · 商品成本估算", "missing": " · 缺成本"}.get(basis, "")
    return "post", f"{ref} · {row['qty']} 件 · ¥{yuan(row['amount'])}{hint}", [sale.sku_id, cost]


def returned(row, sku):
    matches = Sale.objects.filter(channel=row["channel"], ref=row["ref"], sku=sku)
    sale = matches.filter(line=row["line"]).first()
    if not sale and matches.count() == 1:
        sale = matches.first()
    require(sale, "找不到唯一的原销售明细，请核对店铺、订单、SKU 和明细号。")
    require(sale.source == "jst", "本机订单请在售后工作台操作，避免漏记返仓。")
    require(sale.day.isoformat() <= row["day"], "售后日期早于订单。")
    existing = sale.refunds.filter(ref=row["rref"]).first()
    if existing:
        require(
            existing.state == "settled"
            and existing.amount == row["amount"]
            and existing.qty == row["qty"]
            and existing.reinstate == row["good"]
            and existing.day.isoformat() == row["day"],
            "售后单已存在，字段不一致，请先对账。",
        )
        return "skip", "该售后行已入账。", existing.pk
    validate_refund(sale, row["amount"], row["qty"])
    prev = sale.refunds.filter(state="settled").aggregate(n=Sum("reinstate"))["n"] or 0
    value = ratio(sale.cost or 0, prev + row["good"], sale.qty) - ratio(sale.cost or 0, prev, sale.qty)
    Refund.objects.create(
        sale=sale,
        ref=row["rref"],
        amount=row["amount"],
        reason=row["reason"],
        day=day(row["day"]),
        qty=row["qty"],
        reinstate=row["good"],
        value=value,
        source="jst",
        state="settled",
        receipt="历史导入",
    )
    return "post", f"{row['rref']} · ¥{yuan(row['amount'])} · 退货 {row['qty']} 件", [sale.pk, value]


def post(user, kind, row, receipt, seen):
    if row.get("error"):
        raise Problem(row["error"])
    if row.get("skip"):
        return "skip", row["skip"], None
    key = tuple(row.get(x) for x in ("sku", "channel", "ref", "line", "rref"))
    require(key not in seen, "同一文件重复行。多仓请汇总，同订单同 SKU 请提供唯一明细号。")
    seen.add(key)
    if kind == "product":
        return product(row)
    sku = Sku.objects.filter(code=row["sku"]).first()
    require(sku, "未知商品编码，请先导入商品资料。")
    if kind == "stock":
        return stock(user, row, sku, receipt)
    if kind in live_orders.TYPES:
        return live_orders.post(user, kind, row, sku)
    if kind == "sale":
        return history(row, sku)
    return returned(row, sku)


def run(user, kind, rows, receipt):
    result, seen = [], set()
    counts = {"skip": 0, "post": 0, "error": 0}
    total = 0
    for index, row in rows:
        try:
            with transaction.atomic():
                status, msg, before = post(user, kind, row, receipt, seen)
        except (Problem, IntegrityError) as e:
            status, msg, before = "error", str(e) if isinstance(e, Problem) else "编码冲突，请核对。", None
        counts[status] += 1
        if status == "post":
            total += row.get("amount", 0)
        result.append(
            {"row": index, "sku": row.get("sku", ""), "status": status, "info": msg, "check": before}
        )
    return result, {**counts, "total": total}


def preview(user, kind, file):
    if kind != "dispatch":
        reviewer(user)
    name, blob = safe_file(file)
    digest = hashlib.sha256(kind.encode() + blob).hexdigest()
    if kind == "stock":
        require(
            not ImportPlan.objects.filter(committed=True, digest=digest).exists(),
            "同一库存快照已入账，不能用旧表覆盖当前库存。",
            409,
        )
    rows = []
    try:
        for i, row in parse(name, blob, kind):
            if kind in live_orders.TYPES:
                require(len(rows) < live_orders.LIMIT, "待办单据请分批上传，每次最多 300 行。")
            require(len(rows) < MAX_ROWS, f"请将每批明细控制在 {MAX_ROWS} 条内。")
            rows.append([i, row])
    except (ValueError, RecursionError, ArithmeticError):
        raise Problem("JSON 文件解析失败，请检查格式。")
    require(rows, "没有可解析的明细。")
    with transaction.atomic():
        checks, counts = run(
            user,
            kind,
            rows,
            "预览",
        )
        transaction.set_rollback(True)
    plan = None
    if not counts["error"] and counts["post"]:
        plan = ImportPlan.objects.create(
            kind=kind, rows=rows, name=name, digest=digest, planned=fingerprint(checks), creator=user
        )
    checks.sort(key=lambda x: {"error": 0, "post": 1, "skip": 2}[x["status"]])
    return {
        "plan": plan.pk if plan else None,
        "kind": kind,
        "name": name,
        "summary": counts,
        "rows": [{k: v for k, v in r.items() if k != "check"} for r in checks[:150]],
    }


def commit(user, d):
    p = pick(ImportPlan, d.get("id"), creator=user)
    if p.kind != "dispatch":
        reviewer(user)
    stale(not p.committed and p.created >= timezone.now() - timedelta(minutes=30))
    if p.kind == "stock":
        require(
            not ImportPlan.objects.filter(committed=True, digest=p.digest).exists(), "库存快照重复。", 409
        )
    checks, counts = run(user, p.kind, p.rows, f"JST-{p.pk}")
    require(
        not counts["error"] and counts["post"] and p.planned == fingerprint(checks),
        "账面数据已变化，本批未入账，请重新预览。",
        409,
    )
    p.committed = True
    p.save(update_fields=["committed"])
    msg = f"{KINDS[p.kind]} · 入账 {counts['post']} 行 · 跳过 {counts['skip']} 行"
    event(user, None, "聚水潭导入", f"JST-{p.pk} · {msg} · {p.name}", p.pk)
    return {"message": msg, "kind": p.kind}
