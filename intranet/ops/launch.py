"""Parallel stock and content preparation. Only a validated join opens channel submission."""

from datetime import datetime, time, timedelta

from django.db.models import Sum
from django.utils import timezone

from . import production, workflow
from .common import (
    day,
    event,
    num,
    optional_list,
    pick,
    require,
    reviewer,
    stale,
    style_for,
    txt,
    units,
)
from .models import Asset, Batch, Launch, Listing, Refund, Sale, Sku, Work


def stock_rows(plan):
    skus = {s.pk: s for s in plan.style.skus.all()}
    results = []
    for entry in plan.targets:
        s = skus[entry["sku"]]
        incoming = sum(
            b.qty - b.good - b.scrap for b in s.batch_set.exclude(state__in=("closed", "cancelled"))
        )
        available = s.stock - s.reserved
        results.append(
            {
                "id": s.pk,
                "code": s.code,
                "target": entry["qty"],
                "available": available,
                "incoming": incoming,
                "short": max(0, entry["qty"] - available),
                "needed": max(0, entry["qty"] - available - incoming),
            }
        )
    return results


def tickets(plan):
    return workflow.active().filter(subject="launch", ref=plan.pk)


def due(plan):
    return timezone.make_aware(datetime.combine(plan.deadline, time(23, 59)))


def permit(plan, user, step):
    w = tickets(plan).filter(step=step).first()
    stale(w and w.state != "hold")
    require(
        not w.owner_id or w.owner_id == user.pk or user.is_superuser,
        f"请先从协作单 #{w.pk} 确认经办人。",
        403,
    )
    return w


def changed(plan):
    plan.version += 1
    plan.save()


def sync(user, plan):
    if plan.state != "open":
        return
    if plan.style.revision != plan.revision:
        plan.state = "expired"
        for w in tickets(plan):
            workflow.resolve(user, w, "款式已换版，请重新制定上新计划。", True)
        changed(plan)
        return
    rows = stock_rows(plan)
    if plan.stock_evidence and any(r["short"] for r in rows):
        plan.stock_evidence = ""
        changed(plan)
        event(user, plan.style, "撤回齐套确认", f"{plan.channel} · 可售低于目标，需要再次核对。", plan.pk)
        for w in tickets(plan).filter(step="compose"):
            workflow.resolve(user, w, "库存不足，暂缓上架。", True)
    if not plan.stock_evidence and not tickets(plan).filter(step="stock_ready").exists():
        parent = (
            Work.objects.filter(subject="launch", ref=plan.pk, step="stock_ready").order_by("-pk").first()
        )
        workflow.issue(
            user,
            plan.style,
            "launch",
            plan.pk,
            "stock_ready",
            plan.channel,
            body="确认现有可售数量，如有缺口安排生产。",
            due=due(plan),
            previous=parent,
            urgent=True,
        )
    if plan.stock_evidence and plan.pictures and not plan.listings.exists():
        parent = Work.objects.filter(subject="launch", ref=plan.pk, state="done").order_by("-changed").first()
        workflow.issue(
            user,
            plan.style,
            "launch",
            plan.pk,
            "compose",
            plan.channel,
            due=due(plan),
            previous=parent,
            body="图片与可售已齐，请确定活动价、费率和运费，提交渠道审核。",
            job=plan.source_job,
        )


def check_listing(item):
    if not item.launch_id:
        return
    plan = item.launch
    require(
        item.style_id == plan.style_id and item.revision == plan.revision and item.channel == plan.channel,
        "上架渠道、版本与上新计划不一致。",
        409,
    )
    require(
        plan.state == "open" and plan.stock_evidence and plan.pictures,
        "请先在上新计划中完成库存与图文交接。",
        409,
    )
    require(not any(r["short"] for r in stock_rows(plan)), "实存不足，请重新确认库存。", 409)


def start(user, d):
    s = style_for(d, True)
    require(s.approved, "请先封样确认。")
    channel = txt(d, "channel", "渠道")
    deadline = day(d.get("deadline"), "目标上新日", future=True)
    require(deadline >= timezone.localdate(), "目标上新日不能早于今天。")
    require(
        not Launch.objects.filter(style=s, channel__iexact=channel, state="open").exists(),
        "该渠道已有进行中的上新计划，请从协作流程继续。",
        409,
    )
    require(
        not Listing.objects.filter(
            style=s, channel__iexact=channel, state__in=("approved", "pending")
        ).exists(),
        "请先处理同渠道在途的上架包。",
        409,
    )
    targets = []
    seen = set()
    for row in optional_list(d, "lines", "备货目标", 80):
        require(isinstance(row, dict), "请逐项填写色码。")
        sku = pick(Sku, row.get("sku"), style=s)
        require(sku.pk not in seen, "色码不可重复。")
        seen.add(sku.pk)
        targets.append({"sku": sku.pk, "qty": units(row)})
    require(targets, "请至少指定一个色码的目标可售量。")
    obj = Launch.objects.create(
        style=s, channel=channel, deadline=deadline, targets=targets, revision=s.revision, creator=user
    )
    parent = (
        Work.objects.filter(subject="style", ref=s.pk, revision=s.revision, state="done")
        .order_by("-pk")
        .first()
    )
    workflow.issue(
        user,
        s,
        "launch",
        obj.pk,
        "stock_ready",
        channel,
        body="按色码核对库存与在制，必要时下达生产。",
        previous=parent,
        due=due(obj),
    )
    workflow.issue(
        user,
        s,
        "launch",
        obj.pk,
        "artwork",
        channel,
        body="交付商品标题、详情与主图，可关联本机工作台已采纳文稿。",
        previous=parent,
        due=due(obj),
    )
    event(user, s, "启动上新", channel + " · " + deadline.isoformat(), obj.pk)
    return {"launch": obj.pk, "message": "备货和视觉已分别派单。"}


def operate(user, d):
    if d.get("action") == "new":
        return start(user, d)
    p = pick(Launch, d.get("id"))
    op = txt(d, "action", "上新操作")
    stale(p.state == ("posted" if op == "close" else "open"))
    # The other branch can finish while this form is open. Check this exact
    # ticket, including owner changes, reissued stock checks and holds.
    step = {"stock": "stock_ready", "plan": "stock_ready", "content": "artwork"}.get(op)
    if step and d.get("ticket"):
        active = tickets(p).filter(step=step).first()
        stale(active and active.pk == d["ticket"] and active.version == d.get("ticket_version"))
    else:
        stale(p.version == d.get("version"))
    if op != "close":
        stale(p.revision == p.style.revision)
    if op == "plan":
        w = permit(p, user, "stock_ready")
        lines = [
            {
                "sku": row["id"],
                "qty": row["needed"],
                "available": row["available"],
                "incoming": row["incoming"],
            }
            for row in stock_rows(p)
            if row["needed"]
        ]
        stale(lines and lines == d.get("lines"))
        order = production.plan_many(
            user,
            {
                "lines": lines,
                "number": d.get("number"),
                "vendor": d.get("vendor"),
                "deadline": d.get("deadline"),
                "style": p.style_id,
                "revision": p.revision,
            },
        )
        for b in Batch.objects.filter(pk__in=order["batches"]):
            b.launch = p
            b.save(update_fields=["launch"])
            workflow.batch(user, b, previous=w)
        workflow.log(user, w, "安排生产", order["message"])
        workflow.touch(w)
        changed(p)
        return {**order, "launch": p.pk}
    if op == "stock":
        w = permit(p, user, "stock_ready")
        rows = stock_rows(p)
        require(not any(r["short"] for r in rows), "仍有色码可售不足，待合格入库后再确认。", 409)
        stale(d.get("available") == [r["available"] for r in rows])
        p.stock_evidence = txt(d, "note", "仓库核对记录", 400)
        workflow.resolve(user, w, p.stock_evidence)
        label = "渠道库存确认"
    elif op == "content":
        w = permit(p, user, "artwork")
        p.source_job = workflow.confirmed_job(p.style, d.get("job"))
        require(not p.source_job or p.source_job.task == "detail", "请选已采纳的本款详情。")
        p.title = txt(d, "title", "商品标题", 120)
        p.body = txt(d, "body", "详情稿", 12000)
        pics = [num(v, "图片", 1, 2147483647) for v in optional_list(d, "assets", "商品图", 12)]
        require(
            pics
            and Asset.objects.filter(
                style=p.style, revision=p.revision, pk__in=pics, mime__startswith="image/"
            ).count()
            == len(pics),
            "请选择本版商品图，不可重复。",
        )
        from .common import public_copy

        public_copy(p.title, p.body)
        p.pictures = pics
        p.video = (
            pick(Asset, d["video"], style=p.style, revision=p.revision, mime="video/mp4")
            if d.get("video")
            else None
        )
        from .files import approved_media

        approved_media(p.style, p.pictures + ([p.video_id] if p.video_id else []))
        workflow.log(
            user, w, "交付图文", p.title, p.pictures + ([p.video_id] if p.video_id else []), p.source_job
        )
        workflow.resolve(user, w, f"已交付 {len(pics)} 图 · " + p.title)
        label = "视觉交付"
    elif op == "close":
        w = permit(p, user, "retrospect")
        p.note = txt(d, "note", "复盘结论", 1800)
        p.state = "closed"
        workflow.resolve(user, w, p.note)
        label = "上新复盘"
    elif op == "cancel":
        reviewer(user)
        p.note = txt(d, "note", "终止原因", 800)
        p.state = "cancelled"
        for w in tickets(p):
            workflow.resolve(user, w, p.note, True)
        for li in p.listings.filter(state__in=("pending", "approved", "rejected")):
            li.state = "expired"
            li.save(update_fields=["state"])
            for t in workflow.active().filter(subject="listing", ref=li.pk):
                workflow.resolve(user, t, "上新计划终止。", True)
        label = "计划终止，生产单仍需独立处理"
    else:
        raise ValueError("无效操作")
    changed(p)
    event(user, p.style, label, p.channel + " · " + (p.note or p.title or p.stock_evidence), p.pk)
    sync(user, p)
    return {"launch": p.pk, "message": label + "已记录。"}


def submitted(user, item):
    if not item.launch_id:
        return None
    p = item.launch
    if item.replaces_id:
        return None
    w = permit(p, user, "compose")
    workflow.resolve(user, w, f"已提交上架包 #{item.pk}")
    changed(p)
    return w


def posted(user, item):
    if not item.launch_id:
        return
    p = item.launch
    p.posted_at = timezone.now()
    p.state = "posted"
    changed(p)
    previous = Work.objects.filter(subject="listing", ref=item.pk, step="post").order_by("-pk").first()
    workflow.issue(
        user,
        p.style,
        "launch",
        p.pk,
        "retrospect",
        p.channel,
        previous=previous,
        revision=p.revision,
        body=f"回执 {item.reference}，核对渠道销售、实退与售后反馈，记录下一批决策。",
        due=timezone.now() + timedelta(days=7),
    )


def performance(p):
    if not p.posted_at:
        return None
    start = timezone.localdate(p.posted_at)
    rows = Sale.objects.filter(sku__style=p.style, channel=p.channel, state="shipped", day__gte=start)
    refunds = Refund.objects.filter(
        sale__sku__style=p.style, sale__channel=p.channel, state="settled", day__gte=start
    )
    sums = rows.aggregate(n=Sum("qty"), money=Sum("amount"))
    after = refunds.aggregate(n=Sum("qty"), money=Sum("amount"))
    return {
        "start": start.isoformat(),
        "sold": sums["n"] or 0,
        "returned": after["n"] or 0,
        "net": (sums["money"] or 0) - (after["money"] or 0),
    }


def present(plan, detail=False):
    listing = plan.listings.order_by("-pk").first()
    opened = tickets(plan)
    goods = stock_rows(plan)
    obj = {
        "id": plan.pk,
        "style": plan.style_id,
        "revision": plan.revision,
        "code": plan.style.code,
        "channel": plan.channel,
        "state": plan.state,
        "deadline": plan.deadline,
        "version": plan.version,
        "count": sum(r["target"] for r in goods),
        "missing": sum(r["short"] for r in goods),
        "stock": plan.stock_evidence,
        "pictures": plan.pictures,
        "video": plan.video_id,
        "note": plan.note,
        "title": plan.title,
        "source_job": plan.source_job_id,
        "posted_at": plan.posted_at,
        "listing": listing.pk if listing else None,
        "listingStatus": listing.state if listing else "",
        "tickets": {t.step: workflow.compact(t) for t in opened.select_related("owner", "style")},
    }
    if detail:
        obj.update(
            goods=goods,
            body=plan.body,
            creator=plan.creator.username,
            performance=performance(plan),
            batches=list(
                plan.batches.order_by("-pk").values("id", "number", "qty", "good", "deadline", "state")
            ),
            trail=[
                workflow.compact(t)
                for t in Work.objects.filter(subject="launch", ref=plan.pk)
                .order_by("pk")
                .select_related("style", "owner")
            ],
            assets=list(
                Asset.objects.filter(
                    pk__in=plan.pictures + ([plan.video_id] if plan.video_id else [])
                ).values("id", "name", "mime", "size", "kind", "revision", "created", "note")
            ),
        )
    return obj


def cards(s):
    return [
        present(p)
        for p in Launch.objects.filter(style=s, state__in=("open", "posted"))
        .select_related("style")
        .order_by("deadline", "pk")
    ]


def refresh(user, action, d, result):
    if action not in (
        "save",
        "variant",
        "order",
        "ship",
        "adjust",
        "inspect",
        "commit",
        "listing",
        "posted",
        "settle",
        "settle_many",
    ):
        return
    qs = Launch.objects.filter(state="open").select_related("style")
    if action == "order":
        qs = qs.filter(style_id=Sale.objects.get(pk=result["sale"]).sku.style_id)
    elif action in ("save", "variant", "settle_many"):
        qs = qs.filter(style=d.get("style") or result.get("style"))
    elif action == "ship":
        qs = qs.filter(style_id=Sale.objects.get(pk=d["id"]).sku.style_id)
    elif action == "adjust":
        qs = qs.filter(style_id=Sku.objects.get(pk=d["sku"]).style_id)
    elif action == "inspect":
        qs = qs.filter(style_id=Batch.objects.get(pk=d["id"]).sku.style_id)
    elif action == "settle":
        qs = qs.filter(style_id=Refund.objects.get(pk=d["id"]).sale.sku.style_id)
    elif action in ("listing", "posted"):
        item = Listing.objects.get(pk=result.get("listing") or d["id"])
        if action == "posted":
            posted(user, item)
        return
    for p in qs:
        sync(user, p)
