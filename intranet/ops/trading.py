"""Publication review, local order fulfillment and proof-based after-sales."""

from django.db.models import Q, Sum
from django.utils import timezone

from .common import (
    day,
    event,
    fen,
    num,
    optional_list,
    pick,
    public_copy,
    ratio,
    require,
    reviewer,
    stale,
    style_for,
    txt,
    units,
    yuan,
)
from .models import Asset, Batch, Job, Listing, Refund, Sale, Sku
from .production import cost_of, move

CAUTION = (
    "最高级",
    "第一名",
    "全网第一",
    "全网最低",
    "绝对",
    "永久",
    "100%",
    "100％",
    "防水",
    "阻燃",
    "抗菌",
    "防晒",
    "零甲醛",
    "纯羊绒",
    "免熨",
    "无毒",
    "治疗",
)


def flags(content):
    return [w for w in CAUTION if w in content]


def margin(style, price, fee_bp, shipping):
    costs = [ratio(s.value, 1, s.stock) for s in style.skus.all() if s.stock]
    basis = max([cost_of(style), *costs])
    return price - ratio(price, fee_bp, 10000) - shipping - basis, basis


def listing_check(item):
    s = item.style
    if item.launch_id:
        from .launch import check_listing

        check_listing(item)
    require(s.approved and s.revision == item.revision, "请先确认最新样衣。")
    require(
        item.sku_ids == list(s.skus.order_by("pk").values_list("id", flat=True)),
        "当前色码已变更，请重新提交上新。",
        409,
    )
    require(s.floor <= item.price <= s.price, f"活动到手价须在 ¥{yuan(s.floor)} 至 ¥{yuan(s.price)} 之间。")
    contribution, _ = margin(s, item.price, item.fee_bp, item.shipping)
    require(contribution >= 0, f"扣除成本、渠道费和运费后每件亏损 ¥{yuan(-contribution)}，请重算价格。")
    require(any(x.stock > x.reserved for x in s.skus.all()), "没有可售库存。请先质检入库或盘点。")
    public_copy(item.title, item.body)
    warnings = flags(item.title + item.body)
    require(not warnings or item.evidence, f"请补充宣传依据或调整措辞：{'、'.join(warnings)}")
    return contribution


def submit(user, d):
    s = style_for(d, True)
    source = None
    if d.get("source_job"):
        source = pick(Job, d["source_job"], style=s, revision=s.revision, task="detail", status="accepted")
    ids = [num(v, "图片编号", 1, 2147483647) for v in optional_list(d, "assets", "商品图", 12)]
    require(
        ids
        and Asset.objects.filter(pk__in=ids, style=s, revision=s.revision, mime__startswith="image/").count()
        == len(ids),
        "请至少选择一张本款当前版本商品图，不能重复。",
    )
    video = (
        pick(Asset, d["video"], style=s, revision=s.revision, mime="video/mp4") if d.get("video") else None
    )
    from .files import approved_media

    approved_media(s, ids + ([video.pk] if video else []))
    replaces = (
        pick(Listing, d["replaces"], style=s, revision=s.revision, state="rejected")
        if d.get("replaces")
        else None
    )
    if replaces:
        require(not Listing.objects.filter(replaces=replaces).exists(), "退回稿已有修订版。", 409)
    from .models import Launch

    channel = txt(d, "channel", "店铺或渠道")
    launched = (
        pick(Launch, d["launch"], style=s, state="open", revision=s.revision) if d.get("launch") else None
    )
    if replaces:
        require(replaces.launch == launched, "请沿用原稿的上新计划。", 409)
    require(
        launched or not Launch.objects.filter(style=s, channel__iexact=channel, state="open").exists(),
        "此渠道已有计划，请从上新计划制作上架包。",
        409,
    )
    if launched:
        require(not launched.listings.exists() or replaces, "此计划已有上架包，请从原单修订。", 409)
    obj = Listing(
        style=s,
        video=video,
        replaces=replaces,
        launch=launched,
        sku_ids=list(s.skus.order_by("pk").values_list("id", flat=True)),
        source_job=source,
        channel=channel,
        revision=s.revision,
        title=txt(d, "title", "商品标题", 120),
        body=txt(d, "body", "商品详情", 12000),
        price=fen(d.get("price"), "活动到手价", True),
        fee_bp=int(num(d.get("fee", 0), "渠道费率", 0, 100, 2) * 100),
        shipping=fen(d.get("shipping", 0), "单件运费"),
        assets=ids,
        evidence=txt(d, "evidence", "宣传依据", 1800, True),
        creator=user,
    )
    contribution = listing_check(obj)
    require(
        not Listing.objects.filter(style=s, channel=obj.channel, state="pending").exists(),
        "此渠道已有待审核版本。",
    )
    obj.save()
    event(
        user,
        s,
        "提交上新",
        f"{obj.channel} · ¥{yuan(obj.price)} · 预计单件贡献 ¥{yuan(contribution)}",
        obj.pk,
    )
    return {"listing": obj.pk, "message": "上新资料已送审。"}


def review(user, d):
    reviewer(user)
    obj = pick(Listing, d.get("id"))
    stale(obj.state == "pending")
    ok = d.get("approve") is True
    if ok:
        listing_check(obj)
        Listing.objects.filter(style=obj.style, channel=obj.channel, state="approved").update(state="expired")
    obj.note = txt(d, "note", "复核记录", 1000)
    obj.state = "approved" if ok else "rejected"
    obj.save()
    event(user, obj.style, "上新通过" if ok else "上新退回", f"{obj.channel} · {obj.note}", obj.pk)
    return {"message": "已通过，可以下载上架包。" if ok else "已退回，可从原稿修改。"}


def posted(user, d):
    obj = pick(Listing, d.get("id"))
    stale(obj.state == "approved")
    listing_check(obj)
    obj.reference = txt(d, "ref", "外部商品编号或平台回执", 150)
    obj.state = "posted"
    obj.save()
    event(user, obj.style, "登记上架回执", f"{obj.channel} · {obj.reference}", obj.pk)
    return {"message": "已记录人工上架回执。"}


def order(user, d):
    sku = pick(Sku, d.get("sku"))
    count = units(d)
    total = fen(d.get("amount"), "货品实收合计", True)
    fees = fen(d.get("fees", 0), "履约及渠道费用")
    require(count <= sku.stock - sku.reserved, f"仅余 {sku.stock - sku.reserved} 件可售。")
    require(sku.style.floor > 0 and total >= count * sku.style.floor, "实收低于底价或未设置底价，不能锁单。")
    channel, ref = txt(d, "channel", "渠道"), txt(d, "ref", "订单号")
    line = txt(d, "line", "明细号", 120, True) or sku.code
    require(not Sale.objects.filter(channel=channel, ref=ref, line=line).exists(), "该订单明细已登记。", 409)
    obj = Sale.objects.create(
        sku=sku,
        channel=channel,
        ref=ref,
        line=line,
        qty=count,
        amount=total,
        fees=fees,
        day=day(d.get("day")),
        state="reserved",
    )
    sku.reserved += count
    sku.save(update_fields=["reserved"])
    event(user, sku.style, "订单锁库", f"{ref} · {sku.code} × {count} · ¥{yuan(total)}", obj.pk)
    return {"sale": obj.pk, "message": f"已锁定 {count} 件，待出库。"}


def ship(user, d):
    o = pick(Sale, d.get("id"))
    stale(o.state == "reserved")
    ship_now = d.get("step") == "ship"
    require(ship_now or d.get("step") == "cancel", "订单操作错误")
    o.fulfillment = txt(d, "proof", "发货凭证" if ship_now else "取消原因", 120)
    sku = o.sku
    sku.reserved -= o.qty
    if ship_now:
        require(o.flag != "block", "该单已暂停发货，请先由复核人解除标记。", 409)
        if d.get("batch"):
            b = pick(Batch, d["batch"], sku=sku)
            sent = Sale.objects.filter(batch=b, state="shipped").aggregate(n=Sum("qty"))["n"] or 0
            returned = (
                Refund.objects.filter(sale__batch=b, state="settled").aggregate(n=Sum("reinstate"))["n"] or 0
            )
            require(o.qty <= b.good - sent + returned, "超出该批次已放行且未登记发货的数量。")
            o.batch = b
        o.cost = ratio(sku.value, o.qty, sku.stock)
        move(user, sku, -o.qty, -o.cost, "销售出库", f"{o.channel} / {o.ref} / {o.line}")
        o.state = "shipped"
    else:
        o.state = "cancelled"
        sku.save(update_fields=["reserved"])
    o.save()
    event(
        user,
        sku.style,
        "销售发货" if ship_now else "取消锁库",
        f"{o.ref} · {o.fulfillment}" + (f" · {o.batch.number}" if o.batch_id else ""),
        o.pk,
    )
    return {"message": "已扣减库存并计入销售。" if ship_now else "已释放锁定库存。"}


def validate_refund(sale, amount, count, exclude=None):
    require(sale.state == "shipped", "只有已出库销售明细能发起售后。")
    prev = sale.refunds.exclude(state="rejected").exclude(pk=exclude).aggregate(a=Sum("amount"), q=Sum("qty"))
    require(amount > 0 and amount + (prev["a"] or 0) <= sale.amount, "本次金额超出可退余额，含待处理售后。")
    require(count + (prev["q"] or 0) <= sale.qty, "累计退货件数超过该订单明细。")


def refund(user, d):
    sale = pick(Sale, d.get("id"))
    amount = fen(d.get("amount"), "应退金额", True)
    qty = units(d, "qty", "退货数", 0)
    validate_refund(sale, amount, qty)
    number = txt(d, "ref", "售后单号", 120)
    require(not sale.refunds.filter(ref=number).exists(), "该售后单已经登记。", 409)
    r = Refund.objects.create(
        sale=sale,
        originator=user,
        ref=number,
        qty=qty,
        amount=amount,
        reason=txt(d, "reason", "退货或退款原因", 220),
    )
    event(user, sale.sku.style, "售后申请", f"{sale.ref} · {r.ref} · ¥{yuan(r.amount)} · {r.reason}", r.pk)
    return {"refund": r.pk, "message": "售后已登记，待复核。"}


def settle(user, d):
    reviewer(user)
    r = pick(Refund, d.get("id"))
    stale(r.state == "pending")
    s = r.sale
    r.receipt = txt(d, "proof", "外部退款凭证或退回原因", 120)
    if d.get("approve") is True:
        validate_refund(s, r.amount, r.qty, r.pk)
        require(not r.qty or r.inspection, "请先登记实物签收与验货。", 409)
        r.reinstate = r.inspection.get("good", 0)
        require(
            "good" not in d or units(d, "good", "验收可再次销售件数", 0, r.qty) == r.reinstate,
            "验收数量与仓库记录不符。",
            409,
        )
        require(not r.reinstate or s.cost is not None, "原销售成本缺失，先核实入库计价。")
        prev = s.refunds.filter(state="settled").aggregate(n=Sum("reinstate"))["n"] or 0
        r.value = ratio(s.cost or 0, prev + r.reinstate, s.qty) - ratio(s.cost or 0, prev, s.qty)
        if r.reinstate:
            move(user, s.sku, r.reinstate, r.value, "售后入库", r.ref)
        r.day = timezone.localdate()
        r.state = "settled"
    else:
        r.state = "rejected"
    r.save()
    event(
        user,
        s.sku.style,
        "登记实退" if r.state == "settled" else "售后驳回",
        f"{r.ref} · ¥{yuan(r.amount)} · 回库 {r.reinstate} 件 · {r.receipt}",
        r.pk,
    )
    return {"message": "退款与验收入库已登记。" if r.state == "settled" else "申请已驳回。"}


def fix_cost(user, d):
    reviewer(user)
    sale = pick(Sale, d.get("id"), source="jst")
    stale(sale.cost_basis in ("missing", "estimated"))
    proof = txt(d, "proof", "成本凭证", 120)
    sale.cost = fen(d.get("cost"), "实际成本合计", True)
    sale.cost_basis = "confirmed"
    sale.save(update_fields=["cost", "cost_basis"])
    restored = 0
    for refund in sale.refunds.filter(state="settled", reinstate__gt=0).order_by("pk"):
        require(refund.source == "jst", "已有本机实物返仓，请单独核对盘点。")
        refund.value = ratio(sale.cost, restored + refund.reinstate, sale.qty) - ratio(
            sale.cost, restored, sale.qty
        )
        restored += refund.reinstate
        refund.save(update_fields=["value"])
    event(user, sale.sku.style, "补录成本", f"{sale.ref} · ¥{yuan(sale.cost)} · {proof}", sale.pk)
    return {"message": "已按实际成本重算原销售与历史退货。"}


def settlement_queue(user, s):
    from . import workflow

    reviewer(user)
    pending = Refund.objects.filter(sale__sku__style=s, state="pending", source="local")
    tickets = workflow.active().filter(style=s, subject="refund", step="refund").exclude(state="hold")
    if not user.is_superuser:
        tickets = tickets.filter(Q(owner=None) | Q(owner=user))
    items = []
    allowed = pending.filter(pk__in=tickets.values("ref")).select_related("sale__sku").order_by("pk")
    rows = list(allowed[:50])
    tasks = {t.ref: t for t in tickets.filter(ref__in=[r.pk for r in rows])}
    for r in rows:
        t = tasks.get(r.pk)
        if not t:
            continue
        sale = r.sale
        items.append(
            {
                "id": r.pk,
                "ticket": t.pk,
                "version": t.version,
                "ref": r.ref,
                "sku": sale.sku.code,
                "order": sale.ref,
                "line": sale.line,
                "channel": sale.channel,
                "reason": r.reason,
                "amount": r.amount,
                "qty": r.qty,
                "good": r.inspection.get("good", 0),
                "proof": r.inspection.get("proof", ""),
                "inspection": r.inspection.get("note", ""),
                "blocked": bool(r.inspection.get("good") and sale.cost is None),
            }
        )
    return {"rows": items, "queue": allowed.count(), "pending": pending.count()}


def settle_many(user, d):
    """Register individually verified external receipts, in the same atomic API transaction."""
    from . import workflow

    reviewer(user)
    style = style_for(d, True)
    lines = optional_list(d, "lines", "实退记录", 50)
    require(lines, "请勾选已逐笔核准的记录。")
    amount = 0
    good = 0
    seen = set()
    for line in lines:
        require(isinstance(line, dict), "请核对售后明细。")
        r = pick(Refund, line.get("id"), sale__sku__style=style, source="local")
        t = workflow.active().filter(subject="refund", ref=r.pk, step="refund").first()
        stale(t and t.pk == line.get("ticket") and t.version == line.get("version"))
        stale(
            r.state == "pending"
            and r.amount == line.get("amount")
            and r.inspection.get("good", 0) == line.get("good")
        )
        proof = txt(line, "proof", "外部实退凭证", 120)
        require(
            (r.sale_id, proof) not in seen
            and not r.sale.refunds.filter(state="settled", receipt=proof).exists(),
            f"{r.ref} 的回执与同一订单明细重复。请逐笔复查。",
        )
        seen.add((r.sale_id, proof))
        info = {"id": r.pk, "approve": True, "proof": proof, "good": line["good"]}
        workflow.enforce(user, "settle", info)
        settle(user, info)
        r.refresh_from_db()
        workflow.refund(user, r, "逐笔登记外部实退 · " + r.receipt)
        amount += r.amount
        good += r.reinstate
    stale(amount == d.get("amount") and good == d.get("good"))
    return {"message": f"登记实退 {len(lines)} 笔 · ¥{yuan(amount)} · 可售回库 {good} 件。已转客服确认。"}
