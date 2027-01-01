from django.db.models import Case, Q, Value, When
from django.utils import timezone

from . import accounts, ai
from .common import day, num, pick, txt
from .models import (
    Asset,
    Batch,
    Event,
    ImportPlan,
    Job,
    Listing,
    Movement,
    Refund,
    Sale,
    Style,
)
from .production import cost_of
from .report import report
from .trading import flags, margin


def period(q):
    return (
        day(q.get("end")) if q.get("end") else timezone.localdate(),
        num(q.get("days", 30), "天数", 1, 366),
    )


def ordered(sales, page, *, page_size=50):
    count = sales.count()
    pages = max(1, (count + page_size - 1) // page_size)
    pos = min(pages, num(page, "页码", 1, 1000000))
    return sales[(pos - 1) * page_size : pos * page_size], {"page": pos, "pages": pages, "count": count}


def priority(pk):
    return Case(When(pk=pk, then=Value(0)), default=Value(1))


def orders(s, keyword="", page=1, focus=0):
    sales = Sale.objects.filter(sku__style=s).select_related("sku", "batch").prefetch_related("refunds")
    waiting = sales.filter(state="reserved")
    pending = list(waiting.order_by("pk").values("id", "ref", "sku__code", "sku_id", "qty")[:8])
    reserved = waiting.count()
    prior_orders = sales.exclude(state="cancelled").exists()
    if keyword:
        sales = sales.filter(
            Q(ref__icontains=keyword)
            | Q(sku__code__icontains=keyword)
            | Q(channel__icontains=keyword)
            | Q(line__icontains=keyword)
        )
    result = []
    pending_first = Case(When(state="reserved", then=Value(0)), default=Value(1))
    rows, info = ordered(sales.order_by(priority(focus), pending_first, "-day", "-pk"), page)
    for x in rows:
        rs = [r for r in x.refunds.all() if r.state != "rejected"]
        result.append(
            {
                "id": x.pk,
                "sku_id": x.sku_id,
                "batch": x.batch_id,
                "number": x.batch.number if x.batch else "",
                "channel": x.channel,
                "ref": x.ref,
                "line": x.line,
                "sku": x.sku.code,
                "qty": x.qty,
                "day": x.day,
                "amount": x.amount,
                "fees": x.fees,
                "cost": x.cost,
                "cost_basis": x.cost_basis,
                "source": x.source,
                "state": x.state,
                "fulfillment": x.fulfillment,
                "memo": x.memo,
                "flag": x.flag,
                "mark_version": x.mark_version,
                "remaining": x.amount - sum(r.amount for r in rs),
                "returnable": x.qty - sum(r.qty for r in rs),
                "after_sales": [
                    {"id": r.pk, "ref": r.ref, "state": r.state, "amount": r.amount, "qty": r.qty,
                     "good": r.reinstate, "recovered": r.value}
                    for r in x.refunds.all()
                ],
            }
        )
    return {
        "sales": result,
        "order_info": info,
        "waiting": reserved,
        "pendingSales": pending,
        "priorOrders": prior_orders,
    }


def state(user, q):
    from . import launch, operations, workflow
    from .models import Knowledge

    stamp = marker()
    qs = Style.objects.order_by("-pk")
    sid = q.get("style")
    s = pick(Style, sid) if sid and sid != "all" else qs.first()
    styles = list(qs.values("id", "code", "name", "revision", "approved"))
    end, days = period(q)
    response = {
        "marker": stamp,
        "work_counts": workflow.counts(user, s),
        "attached_work": workflow.available_for_ai(user, s, q.get("attached_work")),
        "user": accounts.account(user),
        "today": timezone.localdate(),
        "styles": styles,
        "style": None,
        "model": ai.status(),
        "overview": report(None, end, days) if sid == "all" or not s or q.get("overview") == "1" else None,
        "tasks": {k: v[0] for k, v in ai.TASKS.items()},
        "reports": list(ai.REPORT_TASKS),
        "recentImports": list(
            ImportPlan.objects.filter(committed=True)
            .order_by("-pk")
            .values("id", "kind", "name", "created", "creator__username")[:12]
        )
        if user.is_staff
        else [],
        "accounts": [accounts.account(u) for u in accounts.User.objects.order_by("pk")]
        if user.is_superuser
        else [],
    }
    events = Event.objects.select_related("actor")
    if s and sid != "all":
        events = events.filter(Q(style=s) | Q(style=None))
    response["events"] = list(
        events.order_by("-id").values(
            "id", "action", "actor__username", "created", "note", "subject", "style_id"
        )[:90]
    )
    if not s:
        return response
    focus = q.get("target", "")
    obj_id = num(q["ref"], "单据", 1, 2147483647) if focus else 0

    def target(kind):
        return obj_id if focus == kind else 0

    batch_focus = target("batch")
    if focus == "buy":
        batch_focus = pick(operations.Purchase, obj_id, batch__sku__style=s).batch_id
    product = Style.objects.filter(pk=s.pk).values().get()
    product["cost"] = cost_of(s)
    open_first = Case(When(state__in=["pending", "approved"], then=Value(0)), default=Value(1))
    invoices = list(
        Listing.objects.filter(style=s).order_by(priority(target("listing")), open_first, "-pk").values()[:40]
    )
    for l in invoices:
        l["flags"] = flags(l["title"] + l["body"])
        l["margin"], _ = margin(s, l["price"], l["fee_bp"], l["shipping"])
    refund_qs = (
        Refund.objects.filter(sale__sku__style=s)
        .order_by(priority(target("refund")), "state", "-pk")
        .values(
            "id",
            "ref",
            "sale__ref",
            "sale__channel",
            "sale_id",
            "sale__batch_id",
            "sale__batch__number",
            "sale__sku__code",
            "amount",
            "qty",
            "reinstate",
            "inspection",
            "followup",
            "state",
            "receipt",
            "day",
            "reason",
            "source",
        )
    )
    ticket, ticket_info = ordered(refund_qs, q.get("refund_page", 1))
    batches = Batch.objects.filter(sku__style=s)
    active_first = Case(When(state__in=["closed", "cancelled"], then=Value(1)), default=Value(0))
    response.update(
        style=product,
        report=report(s, end, days),
        batchCount=batches.count(),
        batches=list(
            batches.order_by(priority(batch_focus), active_first, "-pk").values(
                "id",
                "number",
                "work_order",
                "vendor",
                "revision",
                "qty",
                "sku__code",
                "sku_id",
                "deadline",
                "state",
                "good",
                "rework",
                "scrap",
                "first_good",
                "reported",
                "quality_hold",
                "materials",
                "labor",
                "note",
                "created",
                "finished",
            )[:90]
        ),
        assets=list(materials(s)[:180]),
        asset_total=materials(s).count(),
        signed_count=signed_images(s).count(),
        cover=signed_images(s).first(),
        approvals=list(
            Job.objects.filter(style=s, status="accepted", revision=s.revision)
            .order_by("-pk")
            .values("id", "task", "label", "created", "creator__username")
        ),
        jobs=list(
            Job.objects.filter(style=s)
            .order_by("-pk")
            .values(
                "id",
                "task",
                "label",
                "status",
                "created",
                "revision",
                "creator__username",
                "work_id",
                "redoes_id",
                "progress",
            )[:80]
        ),
        **orders(s, txt(q, "q", "订单搜索", 100, True), q.get("order_page", 1), target("sale")),
        listings=invoices,
        movements=list(
            Movement.objects.filter(sku__style=s)
            .order_by("-pk")
            .values(
                "id",
                "sku__code",
                "ref",
                "delta",
                "value",
                "reason",
                "balance",
                "balance_value",
                "actor__username",
                "created",
            )[:100]
        ),
        refund_info=ticket_info,
        pendingRefunds=refund_qs.filter(state="pending").count(),
        refundTodo=list(refund_qs.filter(state="pending")[:8]),
        refunds=list(ticket),
    )
    response.update(operations.details([b["id"] for b in response["batches"]]))
    response["launches"] = launch.cards(s)
    response["vendors"] = list(
        operations.Supplier.objects.order_by("name").values(
            "id",
            "name",
            "category",
            "lead_days",
            "evidence",
            "version",
            "state",
            "note",
            "style_id",
            "creator__username",
        )
    )
    response["knowledge"] = list(
        Knowledge.objects.filter(style=s)
        .order_by("-pk")
        .values(
            "id", "revision", "title", "facts", "source", "job_id", "active", "actor__username", "created"
        )[:100]
    )
    return response


def marker():
    return {
        "event": Event.objects.order_by("-pk").values_list("pk", flat=True).first() or 0,
        "day": timezone.localdate().isoformat(),
    }


ASSET_FIELDS = ("id", "name", "mime", "kind", "revision", "generated_by_id", "generated_by__status")


def materials(s):
    # Only the light per-style index is used by the UI. Actual files stay behind /api/file.
    return Asset.objects.filter(style=s).order_by("-pk").values(*ASSET_FIELDS)


def signed_images(s):
    return (
        materials(s)
        .filter(revision=s.revision, mime__startswith="image/")
        .filter(Q(generated_by=None) | Q(generated_by__status="accepted"))
    )


def handoffs():
    """Use the very same records as the department view, including manual and AI work."""
    from django.db.models import Count

    from .workflow import active

    targets = {
        "style": ("style", "封样"),
        "batch": ("factory", "生产质检"),
        "sale": ("stock", "发货"),
        "listing": ("store", "上架审核"),
        "launch": ("store", "上新"),
        "refund": ("refund", "售后"),
        "buy": ("factory", "采购"),
        "vendor": ("flow", "供应商"),
        "job": ("flow", "AI 成果"),
        "manual": ("flow", "协作"),
    }
    raw = active().values("style_id", "style__name", "style__code", "subject").annotate(n=Count("pk"))
    rows = {}
    for i in raw:
        row = rows.setdefault(
            i["style_id"],
            {
                "style": i["style_id"],
                "items": [],
                "count": 0,
                "code": i["style__code"],
                "name": i["style__name"],
            },
        )
        page, label = targets[i["subject"]]
        row["items"].append({"page": page, "label": label, "count": i["n"], "subject": i["subject"]})
        row["count"] += i["n"]
    for row in rows.values():
        row["items"].sort(key=lambda x: list(targets).index(x["subject"]))
    return {"rows": sorted(rows.values(), key=lambda row: -row["count"]), "marker": marker()}
