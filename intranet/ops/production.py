"""Style, costing, material receipts, manufacturing and inspection."""

from decimal import ROUND_CEILING, Decimal

from django.utils import timezone

from .common import (
    day,
    event,
    fen,
    num,
    optional_list,
    pick,
    ratio,
    require,
    reviewer,
    rounded,
    stale,
    style_for,
    txt,
    units,
    yuan,
)
from .models import Batch, Listing, Movement, Sku, Style, StyleRecord


def cost_of(style):
    material = sum(
        Decimal(str(m["usage"])) * m["price"] * (10000 + m["waste"]) / 10000 for m in style.materials
    )
    return style.labor + rounded(material)


def requirements(style, count):
    result = []
    for m in style.materials:
        need = Decimal(m["usage"]) * count * (10000 + m["waste"]) / 10000
        result.append(
            {
                **m,
                "need": str(need.quantize(Decimal("0.001"), rounding=ROUND_CEILING)),
                "received": "0",
                "spent": 0,
            }
        )
    return result


def move(user, sku, qty, amount, reason, ref):
    require(sku.stock + qty >= sku.reserved, "库存不足，不能动用已为订单锁定的数量。", 409)
    require(sku.value + amount >= 0, "库存成本不能为负数。", 409)
    sku.stock += qty
    sku.value += amount
    require(sku.stock or not sku.value, "库存已清空，请核对金额。")
    sku.save(update_fields=["stock", "value", "reserved"])
    return Movement.objects.create(
        sku=sku,
        delta=qty,
        value=amount,
        reason=reason,
        ref=ref[:160],
        balance=sku.stock,
        balance_value=sku.value,
        actor=user,
    )


def new_variant(style, data):
    require(isinstance(data, dict), "请检查 SKU。")
    code = txt(data, "code", "SKU 编码")
    color, size = txt(data, "color", "颜色", 60), txt(data, "size", "尺码", 60)
    require(not Sku.objects.filter(code__iexact=code).exists(), f"SKU {code} 已存在。", 409)
    require(not style.skus.filter(color=color, size=size).exists(), f"本款已有 {color} / {size}。")
    return Sku.objects.create(style=style, code=code, color=color, size=size)


def definition(s):
    return {
        **{
            k: getattr(s, k)
            for k in (
                "code",
                "name",
                "revision",
                "approved",
                "season",
                "spec",
                "sample_note",
                "price",
                "floor",
                "labor",
                "materials",
                "target",
                "lead_days",
                "safety_days",
            )
        },
        "cost": cost_of(s),
        "variants": list(s.skus.order_by("pk").values("code", "color", "size")),
    }


def revise(user, s):
    require(
        not Batch.objects.filter(sku__style=s).exclude(state__in=["closed", "cancelled"]).exists(),
        "请先处理该款在制批次，再修订工艺、成本或新增色码。",
    )
    StyleRecord.objects.create(style=s, revision=s.revision, definition=definition(s), archived_by=user)
    s.revision += 1
    s.approved = False
    s.sample_note = ""
    Listing.objects.filter(style=s, state__in=["pending", "approved"]).update(state="expired")


def save_style(user, d):
    change = bool(d.get("style"))
    if change:
        s = style_for(d, True)
        revise(user, s)
    else:
        code = txt(d, "code", "款号", 60)
        require(not Style.objects.filter(code__iexact=code).exists(), "款号已存在，请在原款上新增 SKU。", 409)
        s = Style(code=code)
    s.name = txt(d, "name", "款名", 120)
    s.season = txt(d, "season", "季节", 60, True)
    s.spec = txt(d, "spec", "款式规格", 6000, True)
    s.price = fen(d.get("price"), "吊牌价", True)
    s.floor = fen(d.get("floor"), "最低到手价", True)
    require(s.floor <= s.price, "最低到手价不能高于吊牌价。")
    s.labor = fen(d.get("labor", 0), "每件加工与其他费用")
    s.lead_days = units(d, "lead_days", "交期天数", 1, 365)
    s.safety_days = units(d, "safety_days", "安全天数", 0, 365)
    s.target = units(d, "target", "计划销售量", 0, 10000000)
    s.materials = []
    for item in optional_list(d, "materials", "物料", 50):
        require(isinstance(item, dict), "物料明细格式有误")
        s.materials.append(
            {
                "name": txt(item, "name", "物料名称", 90),
                "unit": txt(item, "unit", "物料单位", 12),
                "usage": str(num(item.get("usage"), "单耗", Decimal("0.001"), 10000, 3)),
                "waste": int(num(item.get("waste", 0), "损耗率", 0, 100, 2) * 100),
                "price": fen(item.get("price"), "物料单价", True),
            }
        )
    s.save()
    for item in optional_list(d, "variants", "SKU", 200):
        new_variant(s, item)
    require(s.skus.exists(), "请至少添加一个颜色尺码。")
    event(
        user,
        s,
        "修订款式" if change else "建立款式",
        f"{s.name} V{s.revision} · 计划成本 ¥{yuan(cost_of(s))}",
        s.code,
    )
    return {"style": s.pk, "message": f"已保存 {s.code} V{s.revision}"}


def add_sku(user, d):
    s = style_for(d, True)
    if s.approved:
        revise(user, s)
        s.save(update_fields=["revision", "approved", "sample_note"])
    sku = new_variant(s, d)
    event(user, s, "新增色码", f"{sku.code} · {sku.color} / {sku.size}", sku.code)
    return {"sku": sku.pk, "message": f"已加入 V{s.revision}，待封样确认。"}


def sample(user, d):
    reviewer(user)
    s = style_for(d, True)
    stale(not s.approved)
    ok = d.get("approve") is True
    if ok:
        require(
            s.spec and cost_of(s) > 0 and s.floor >= cost_of(s) and s.price >= s.floor,
            "请先补全样衣规格、核算成本与价格。最低到手价不能低于计划成本。",
        )
    s.sample_note = txt(d, "note", "样衣核对记录", 1200)
    s.approved = ok
    s.save()
    event(user, s, "封样通过" if ok else "样衣退修", f"V{s.revision} · {s.sample_note}", s.code)
    return {"message": "封样完成，可以排产。" if ok else "已记录退修原因。"}


def plan_many(user, d):
    """The caller holds the same transaction for all sizes, including the audit entries."""
    s = style_for(d, True)
    code = txt(d, "number", "生产单号", 72)
    require(
        not Batch.objects.filter(work_order__iexact=code).exists()
        and not Batch.objects.filter(number__iexact=code).exists(),
        "该生产单号已使用。",
        409,
    )
    rows = optional_list(d, "lines", "分码明细", 80)
    require(rows, "请至少填入一个色码的下单件数。")
    selected, ids = set(), []
    for i, row in enumerate(rows, 1):
        require(isinstance(row, dict), "分码明细格式有误。")
        sku = pick(Sku, row.get("sku"), style=s)
        require(sku.pk not in selected, "同一张生产单不能重复提交同款色码。")
        selected.add(sku.pk)
        if "available" in row:
            require(
                sku.stock - sku.reserved == row["available"], f"{sku.code} 可售已变化，请刷新后确认。", 409
            )
        if "incoming" in row:
            current = sum(
                b.qty - b.good - b.scrap
                for b in Batch.objects.filter(sku=sku).exclude(state__in=["closed", "cancelled"])
            )
            require(current == row["incoming"], f"{sku.code} 在制已变化，请刷新后确认。", 409)
        item = {**d, "number": f"{code}-{i:02d}", "sku": sku.pk, "qty": row.get("qty")}
        ids.append(plan(user, item, work_order=code)["batch"])
    return {"batch": ids[0], "batches": ids, "message": f"已下达 {code}，共 {len(ids)} 个色码批次。"}


def plan(user, d, *, work_order=None):
    s = style_for(d, True)
    require(s.approved, "请先确认样衣和核价。")
    sku = pick(Sku, d.get("sku"), style=s)
    count = units(d)
    number = txt(d, "number", "生产批号", 80)
    due = day(d.get("deadline"), "交货日期", future=True)
    require(not Batch.objects.filter(number__iexact=number).exists(), "批号已存在。", 409)
    require(not Batch.objects.filter(work_order__iexact=number).exists(), "此编号已用于分码生产单。", 409)
    batch = Batch.objects.create(
        number=number,
        work_order=work_order or number,
        sku=sku,
        revision=s.revision,
        qty=count,
        vendor=txt(d, "vendor", "承做工厂或班组"),
        deadline=due,
        labor=s.labor,
        materials=requirements(s, count),
        state="purchase" if s.materials else "ready",
    )
    event(user, s, "下达生产", f"{number} · {sku.code} × {count} · {due} 交货", number)
    return {"batch": batch.pk, "message": "已生成批次与用料清单。"}


def receive(user, d):
    b = pick(Batch, d.get("id"))
    stale(b.state == "purchase")
    idx = num(d.get("index"), "物料序号", 0, len(b.materials) - 1)
    item = b.materials[idx]
    qty = num(
        d.get("qty"), "实收数量", Decimal("0.001"), Decimal(item["need"]) - Decimal(item["received"]), 3
    )
    from .operations import receipt

    paid = fen(d.get("paid"), "本次实收成本", True)
    purchase = receipt(user, b, idx, qty, paid, d)
    item["received"] = str(Decimal(item["received"]) + qty)
    item["spent"] += paid
    ref = txt(d, "ref", "到料凭证", 100)
    log = item.setdefault("receipts", [])
    require(not any(r["ref"] == ref for r in log), "该物料已按此单号收货。", 409)
    log.append({"ref": ref, "qty": str(qty), "paid": paid, "purchase": purchase})
    if all(Decimal(m["received"]) == Decimal(m["need"]) for m in b.materials):
        b.state = "ready"
    b.save()
    event(
        user,
        b.sku.style,
        "到料签收",
        f"{b.number} · {item['name']} {qty}{item['unit']} · ¥{yuan(paid)} · {ref}",
        b.number,
    )
    return {"batch": b.pk}


def batch_step(user, d):
    b = pick(Batch, d.get("id"))
    op = d.get("step")
    note = txt(d, "note", "处理记录", 500)
    if op == "cancel":
        reviewer(user)
        stale(b.state in ("purchase", "ready"))
        require(not any(m["spent"] for m in b.materials), "该批已有到料记录，请先核实物料去向。")
        require(
            not b.purchases.filter(state__in=["pending", "ordered", "approved"]).exists(),
            "请先处理已关联采购单。",
        )
        b.state, action = "cancelled", "取消批次"
    elif op == "start":
        stale(b.state == "ready")
        b.state, action = "making", "首件确认开工"
    elif op == "inspect":
        stale(b.state == "making")
        require(not b.quality_hold, "该批次因巡检异常已暂停，请先由品控解除。", 409)
        require(b.reported in (0, b.qty), "请先完成本批剩余报工。", 409)
        b.reported = b.qty
        b.labor = fen(d.get("labor"), "实际单件加工与其他费用")
        require(b.labor or b.materials, "本批成本缺失。")
        b.state, action = "inspection", "完工送检"
    else:
        raise ValueError("未知批次步骤")
    if op in ("start", "inspect"):
        from .models import Checkpoint

        Checkpoint.objects.create(
            batch=b,
            actor=user,
            kind="start" if op == "start" else "finish",
            count=1 if op == "start" else b.qty,
            ref="SYS-" + op,
            note=note,
        )
    b.note = note
    b.save()
    event(user, b.sku.style, action, f"{b.number} · {note}", b.number)
    return {}


def inspect(user, d):
    reviewer(user)
    b = pick(Batch, d.get("id"))
    stale(b.state in ("inspection", "rework") and b.state == d.get("state"))
    first = b.state == "inspection"
    if not first:
        from .operations import repair_ready

        require(repair_ready(b), "请先记录本轮返修送检凭证。", 409)
    before = b.qty if first else b.rework
    good, rework, scrap = (
        units(d, k, label, 0) for k, label in (("good", "合格"), ("rework", "待返修"), ("scrap", "报废"))
    )
    require(good + rework + scrap == before, f"本次三项合计必须等于待检的 {before} 件。")
    require(first or good + scrap, "返修复检至少要处理一件。")
    b.note = txt(d, "note", "检验结论", 900)
    if first:
        b.first_good = good
    total_cost = b.qty * b.labor + sum(m["spent"] for m in b.materials)
    if good:
        value = ratio(total_cost, b.good + good, b.qty) - ratio(total_cost, b.good, b.qty)
        move(user, b.sku, good, value, "首检入库" if first else "复检入库", b.number)
    from .models import Checkpoint

    n = b.checks.filter(kind__in=("inspect", "recheck")).count() + 1
    Checkpoint.objects.create(
        batch=b,
        actor=user,
        kind="inspect" if first else "recheck",
        count=before,
        defects=before - good,
        ref=f"SYS-QC-{n}",
        note=f"合格 {good} · 返修 {rework} · 报废 {scrap} · {b.note}",
    )
    b.good += good
    b.rework = rework
    b.scrap += scrap
    b.state = "rework" if rework else "closed"
    if b.state == "closed":
        b.finished = timezone.now()
    b.save()
    event(
        user,
        b.sku.style,
        "首检" if first else "复检",
        f"{b.number} · 入库 {good} · 返修 {rework} · 报废 {scrap} · {b.note}",
        b.number,
    )
    return {"message": f"合格入库 {good} 件，待返修 {rework} 件。"}


def adjust(user, d):
    reviewer(user)
    sku = pick(Sku, d.get("sku"))
    stale(sku.stock == d.get("before") and sku.value == d.get("before_value"))
    count = units(d, "qty", "盘点实存", 0, 10000000)
    ref = txt(d, "ref", "盘点单号", 80)
    note = txt(d, "note", "差异原因", 240)
    require(
        not Movement.objects.filter(sku=sku, reason="库存盘点", ref=ref).exists(), "该盘点单已入账。", 409
    )
    unit = fen(d.get("cost"), "单位成本", count > 0)
    diff = count - sku.stock
    amount = count * unit - sku.value
    require(diff or amount, "盘点数量和金额均无变化。")
    move(user, sku, diff, amount, "库存盘点", ref)
    event(user, sku.style, "库存盘点", f"{sku.code} · {diff:+} 件 · ¥{yuan(amount)} · {note}", ref)
    return {}
