"""Transactional work queue. Source records own business state, the inbox owns assignments."""

from datetime import timedelta

from django.db.models import Count, Q
from django.utils import timezone

from . import lanes
from .accounts import User
from .common import (
    admin,
    event,
    num,
    optional_list,
    pick,
    require,
    reviewer,
    stale,
    style_for,
    txt,
)
from .models import (
    Asset,
    Batch,
    Job,
    Launch,
    Listing,
    Purchase,
    Refund,
    Route,
    Sale,
    Style,
    Supplier,
    Work,
    WorkLog,
)

DEPARTMENTS = {
    "design": "商品与设计",
    "supply": "计划采购",
    "make": "生产制造",
    "quality": "品质管理",
    "studio": "视觉内容",
    "store": "店铺运营",
    "warehouse": "仓储物流",
    "support": "客户服务",
    "finance": "财务复核",
    "lead": "经营管理",
}
STEPS = {
    "stock_ready": ("supply", "上新备货确认"),
    "artwork": ("studio", "上新图文交付"),
    "compose": ("store", "制作渠道上架包"),
    "retrospect": ("lead", "上新后复盘"),
    "vendor": ("supply", "供应商准入"),
    "sample": ("design", "核对样衣与成本"),
    "amend": ("design", "修订退回样衣"),
    "kit": ("supply", "面辅料齐套"),
    "buy": ("finance", "审核采购申请"),
    "place": ("supply", "登记采购回执"),
    "inbound": ("supply", "按采购单收料"),
    "start": ("make", "确认首件"),
    "make": ("make", "报工与送检"),
    "hold": ("quality", "处理巡检异常"),
    "inspect": ("quality", "成衣终检"),
    "repair": ("make", "返修与送复检"),
    "recheck": ("quality", "复检放行"),
    "ai": ("studio", "复核 AI 成果"),
    "redo": ("studio", "修订退回成果"),
    "audit": ("finance", "审核上架包"),
    "revise": ("store", "修订上架包"),
    "post": ("store", "登记发布回执"),
    "ship": ("warehouse", "备货与发货"),
    "return": ("warehouse", "验收退件"),
    "refund": ("finance", "核对实退"),
    "confirm": ("support", "确认售后结果"),
    "analysis": ("lead", "复盘异常"),
}
REVIEW_STEPS = {"vendor", "sample", "buy", "hold", "inspect", "recheck", "ai", "audit", "refund"}
CLOSED = ("done", "void")
ROUTES = {
    "quality": [
        ["support", "核对顾客反馈与原单"],
        ["quality", "复查批次及缺陷"],
        ["make", "落实工艺纠正"],
        ["quality", "验证改进结果"],
    ],
    "launch": [
        ["studio", "交付主图与商品详情"],
        ["store", "核对页面与活动条件"],
        ["finance", "确认价格和费用"],
        ["store", "核对渠道回执"],
    ],
    "retro": [
        ["lead", "界定本次经营偏差"],
        ["supply", "核对库存与产能影响"],
        ["design", "提出下一批方案"],
        ["lead", "记录复盘决议"],
    ],
    "external": [["store", "登记外部处理结果与凭证"]],
}
LABELS = {
    "custom": "自定义接力",
    "quality": "品质改进",
    "launch": "活动协作",
    "retro": "产销复盘",
    "external": "外部操作回查",
}
STATUS = {
    "open": "待认领",
    "working": "处理中",
    "hold": "已挂起",
    "review": "待验收",
    "returned": "已退回",
    "done": "已完成",
    "void": "已取消",
}


def available_for_ai(user, style, pk):
    if not pk or not style:
        return False
    qs = Work.objects.filter(
        pk=num(pk, "协作单", 1, 2147483647),
        style=style,
        revision=style.revision,
        state__in=("open", "working", "returned"),
    )
    if not user.is_staff:
        qs = qs.filter(Q(owner=None) | Q(owner=user))
    return qs.exists()


def active():
    return Work.objects.exclude(state__in=CLOSED)


def eligible(person, step):
    return person and person.is_active and (step not in REVIEW_STEPS or person.is_staff)


def candidate(pk, step):
    user = pick(User, pk, is_active=True)
    require(eligible(user, step), "此环节要指派给复核人或管理员。")
    return user


def route(user, d):
    admin(user)
    dept = txt(d, "department", "部门")
    require(dept in DEPARTMENTS, "部门无效。")
    owner = pick(User, d["owner"], is_active=True) if d.get("owner") else None
    hours = num(d.get("hours"), "处理时限", 1, 720)
    Route.objects.update_or_create(department=dept, defaults={"owner": owner, "hours": hours})
    event(
        user,
        None,
        "设置派单",
        f"{DEPARTMENTS[dept]} · {owner.username if owner else '待认领'} · {hours} 小时",
    )
    return {"message": "派单设置已保存，对新任务生效。"}


def log(user, t, action, note="", files=(), job=None):
    WorkLog.objects.create(task=t, actor=user, action=action, note=note, files=list(files), job=job)
    event(user, t.style, "协作 · " + action, f"#{t.pk} {t.title} · {note}", t.pk)


def touch(t):
    t.version += 1
    t.save()


def issue(
    user,
    style,
    subject,
    ref,
    step,
    caption="",
    *,
    dept=None,
    previous=None,
    owner=None,
    hours=None,
    body="",
    itinerary=(),
    job=None,
    urgent=False,
    revision=None,
    due=None,
    external=False,
):
    if subject != "manual":
        old = active().filter(subject=subject, ref=ref, step=step).first()
        if old:
            return old
    default, title = STEPS.get(step, (dept, caption))
    dept = dept or default
    cfg = Route.objects.filter(department=dept).select_related("owner").first()
    person = owner or (cfg.owner if cfg else None)
    person = person if eligible(person, step) else None
    hours = hours or (cfg.hours if cfg else 24)
    title = caption if subject == "manual" else f"{title} · {caption}"
    task = Work.objects.create(
        style=style,
        revision=revision or style.revision,
        subject=subject,
        ref=ref,
        step=step,
        department=dept,
        title=title[:160],
        body=body,
        creator=user,
        owner=person,
        state="working" if person else "open",
        urgency=urgent,
        previous=previous,
        job=job,
        itinerary=list(itinerary),
        external=external,
        due=due or timezone.now() + timedelta(hours=hours),
    )
    log(user, task, "派单", DEPARTMENTS[dept] + " · " + (person.username if person else "待认领"))
    return task


def resolve(user, t, note, void=False):
    if not t or t.state in CLOSED:
        return
    t.state = "void" if void else "done"
    if not t.owner_id:
        t.owner = user
    t.outcome = note
    touch(t)
    log(user, t, "取消" if void else "完成", note)


def files_for(style, d):
    ids = [num(v, "附件", 1, 2147483647) for v in optional_list(d, "files", "附件", 8)]
    require(Asset.objects.filter(style=style, pk__in=ids).count() == len(ids), "请使用本款资料，不可重复。")
    return ids


def confirmed_job(s, id):
    if not id:
        return None
    return pick(Job, id, style=s, revision=s.revision, status="accepted")


def itinerary(d, route):
    if route != "custom":
        require(not d.get("stages"), "只有自定义接力可以指定环节。")
        return ROUTES.get(route, [])
    rows = optional_list(d, "stages", "交接环节", 8)
    require(len(rows) >= 2, "自定义接力请安排 2 至 8 步。")
    result = []
    for i, row in enumerate(rows, 1):
        require(isinstance(row, dict), "请核对交接环节。")
        department = txt(row, "department", f"第 {i} 步部门")
        require(department in DEPARTMENTS, "请选择有效部门。")
        step = txt(row, "title", f"第 {i} 步交付物", 32)
        require(" · " not in step and "\n" not in step, "环节名请使用单行文字，不含分隔符。")
        proof = row.get("external", False)
        require(isinstance(proof, bool), "请核对回执设置。")
        result.append([department, step, proof])
    return result


def create(user, d):
    s = style_for(d, True)
    title = txt(d, "title", "任务名称", 120)
    body = txt(d, "body", "交付要求", 4500)
    route = txt(d, "route", "交接方式", 30, True)
    require(not route or route in LABELS, "请选择有效流程。")
    seq = itinerary(d, route)
    dept = seq[0][0] if seq and route != "external" else txt(d, "department", "接收岗位")
    require(dept in DEPARTMENTS, "接收岗位无效。")
    target = candidate(d["owner"], "manual") if d.get("owner") else None
    job = confirmed_job(s, d.get("job"))
    files = files_for(s, d)
    prev = pick(Work, d["previous"], style=s) if d.get("previous") else None
    task = issue(
        user,
        s,
        "manual",
        0,
        "manual",
        f"{seq[0][1]} · {title}" if seq else title,
        dept=dept,
        previous=prev,
        owner=target,
        hours=num(d["hours"], "处理时限", 1, 720) if d.get("hours") else None,
        body=body,
        itinerary=seq[1:],
        job=job,
        urgent=d.get("urgent") is True,
        external=route == "external" or (route == "custom" and seq[0][2]),
    )
    if files or job:
        log(user, task, "交付资料", job.label if job else "附件", files, job)
    return {"ticket": task.pk, "message": f"已派至{DEPARTMENTS[dept]} · #{task.pk}"}


def transition(user, d):
    t = pick(Work, d.get("id"))
    stale(t.version == d.get("version") and t.state not in CLOSED)
    op = txt(d, "op", "动作")
    note = txt(d, "note", "处理说明", 2500, op in ("claim",))
    files = files_for(t.style, d)
    job = confirmed_job(t.style, d.get("job"))
    own = t.owner_id == user.pk
    if op == "claim":
        require(t.state == "open" and not t.owner_id, "任务已有负责人。", 409)
        require(eligible(user, t.step), "此环节须由复核人认领。", 403)
        t.owner = user
        t.state = "working"
        label = "认领"
    elif op == "assign":
        require(
            t.state != "review" and (own or t.creator_id == user.pk or user.is_staff),
            "请由负责人、发起人或复核人转派。",
            403,
        )
        t.owner = candidate(d.get("owner"), t.step)
        if t.state == "open":
            t.state = "working"
        note = f"交给 {t.owner.username} · {note}"
        if d.get("hours"):
            t.due = timezone.now() + timedelta(hours=num(d["hours"], "处理时限", 1, 720))
        label = "转派"
    elif op == "comment":
        label = "补充说明"
    elif op in ("hold", "resume"):
        require(own or user.is_staff, "请由负责人或复核人处理。", 403)
        if op == "hold":
            stale(t.state in ("open", "working", "returned"))
            t.state = "hold"
            label = "挂起"
        else:
            stale(t.state == "hold")
            t.state = "working" if t.owner_id else "open"
            label = "恢复"
    elif op == "submit":
        require(t.subject == "manual", "请在原单完成业务操作。")
        require(own, "请由当前负责人提交。", 403)
        stale(t.state in ("working", "returned"))
        if t.external:
            ref = txt(d, "proof", "外部处理回执或未执行依据", 140)
            note = "回查凭证 " + ref + " · " + note
        t.outcome = note
        if job:
            t.job = job
        t.state = "review"
        label = "提交验收"
    elif op in ("accept", "return"):
        reviewer(user)
        stale(t.subject == "manual" and t.state == "review")
        if op == "return":
            if not t.owner_id or not t.owner.is_active:
                t.owner = None
                t.state = "open"
            else:
                t.state = "returned"
            label = "退回修改"
        else:
            t.state = "done"
            label = "验收通过"
            if t.itinerary:
                dept, title, *proof = t.itinerary[0]
                following = issue(
                    user,
                    t.style,
                    "manual",
                    0,
                    "manual",
                    title + " · " + t.title.split(" · ", 1)[-1],
                    dept=dept,
                    previous=t,
                    body=t.body,
                    itinerary=t.itinerary[1:],
                    urgent=t.urgency,
                    job=t.job,
                    revision=t.revision,
                    external=bool(proof and proof[0]),
                )
                submitted = t.entries.filter(action="提交验收").order_by("-pk").first()
                if submitted:
                    log(user, following, "上游交付", submitted.note, submitted.files, submitted.job)
                note += f" · 已交接 #{following.pk}"
    elif op == "cancel":
        require(
            t.subject == "manual" and (t.creator_id == user.pk or user.is_staff),
            "仅可取消自行发起或有权复核的人工任务。",
            403,
        )
        t.state = "void"
        label = "取消"
    else:
        raise ValueError()
    touch(t)
    log(user, t, label, note, files, job)
    next_id = following.pk if op == "accept" and t.itinerary else None
    return {
        "ticket": t.pk,
        "next": next_id,
        "message": label + "已记录。" + (f"已交接至 #{next_id}。" if next_id else ""),
    }


# One resolver per controlled document. All use the caller's business transaction.
HOOKS = {
    "sample": "style",
    "save": "style",
    "variant": "style",
    "buy": "batch",
    "receive": "batch",
    "batch": "batch",
    "inspect": "batch",
    "checkpoint": "batch",
    "buy_review": "buy",
    "buy_post": "buy",
    "buy_cancel": "buy",
    "stop_supply": "buy",
    "reschedule": "batch",
    "review": "listing",
    "posted": "listing",
    "ship": "sale",
    "settle": "refund",
    "receive_return": "refund",
    "assess": "job",
    "followup": "refund",
    "vendor": "vendor",
}
MODELS = {
    "launch": Launch,
    "vendor": Supplier,
    "style": Style,
    "batch": Batch,
    "buy": Purchase,
    "listing": Listing,
    "sale": Sale,
    "refund": Refund,
    "job": Job,
}


def enforce(user, action, d):
    if action == "listing" and d.get("replaces"):
        return enforce(user, "review", {"id": d["replaces"]})
    subject = HOOKS.get(action)
    if not subject:
        return
    pk = d.get("style") if subject == "style" else d.get("id")
    if not pk:
        return
    task = active().filter(subject=subject, ref=num(pk, "单据", 1, 2147483647)).first()
    if not task:
        return
    require(task.state != "hold", "此单已挂起，请从协作流程核对原因后恢复。", 409)
    # Checkpoint notes can be made by QC even while a manufacturer owns the batch.
    if action == "checkpoint" and d.get("kind") in ("patrol", "stop"):
        return
    if action == "receive" and d.get("purchase"):
        return  # receipt() checks the assigned PO
    if action == "settle" and d.get("approve") is False and user.is_staff:
        return
    if action in ("save", "variant") and task.step == "sample":
        return
    if action == "vendor" and d.get("action") == "edit":
        return
    require(
        not task.owner_id or task.owner_id == user.pk or user.is_superuser,
        f"本环节由 {task.owner.username if task.owner else ''} 负责，请核对协作单 #{task.pk}。",
        403,
    )


def advance(
    user,
    obj,
    subject,
    step,
    caption,
    why,
    *,
    dept=None,
    owner=None,
    body="",
    urgent=False,
    previous=None,
    void=False,
):
    old = active().filter(subject=subject, ref=obj.pk).first()
    if subject == "style":
        s = obj
    elif subject in ("batch", "sale"):
        s = obj.sku.style
    elif subject == "refund":
        s = obj.sale.sku.style
    elif subject == "buy":
        s = obj.batch.sku.style
    else:
        s = obj.style
    revision = getattr(obj, "revision", None) or s.revision
    if (
        old
        and old.step == step
        and (old.revision == revision or subject in ("sale", "refund", "buy", "vendor"))
    ):
        if why:
            if body:
                old.body = body
            log(user, old, "更新", why)
            touch(old)
        return old
    if old:
        resolve(user, old, why or "原单状态更新", void)
    if step:
        return issue(
            user,
            s,
            subject,
            obj.pk,
            step,
            caption,
            body=body,
            owner=owner,
            dept=dept,
            revision=revision,
            urgent=urgent,
            previous=old or previous,
            job=obj if subject == "job" else None,
        )
    return old


def batch(user, b, why="", previous=None):
    step = {
        "purchase": "kit",
        "ready": "start",
        "making": "make",
        "inspection": "inspect",
        "rework": "repair",
    }.get(b.state)
    from .operations import repair_ready

    if step == "repair" and repair_ready(b):
        step = "recheck"
    if b.quality_hold:
        step = "hold"
    return advance(
        user,
        b,
        "batch",
        step,
        b.number,
        why,
        body=f"{b.sku.code} · {b.qty} 件 · {b.vendor} · 交货 {b.deadline}",
        previous=previous,
        urgent=step in ("repair", "hold"),
        void=b.state == "cancelled",
    )


def purchase(user, p, why=""):
    return advance(
        user,
        p,
        "buy",
        {"pending": "buy", "approved": "place", "ordered": "inbound"}.get(p.state),
        p.number,
        why,
        body=f"{p.batch.number} · {p.supplier} · 到货 {p.deadline}",
        previous=active().filter(subject="batch", ref=p.batch_id).first(),
        void=p.state == "cancelled",
    )


def listing(user, l, why="", previous=None):
    return advance(
        user,
        l,
        "listing",
        {"pending": "audit", "approved": "post", "rejected": "revise"}.get(l.state),
        l.channel + " / " + l.title,
        why,
        owner=l.creator if l.state == "rejected" else None,
        previous=previous,
        body=l.note or l.title,
        void=l.state == "expired",
    )


def ai_ready(user, j, why=""):
    from .analytics import REPORTS

    if j.task in REPORTS and not j.work_id and j.status == "done":
        return
    if j.redoes_id and j.status in ("accepted", "rejected"):
        old = active().filter(subject="job", ref=j.redoes_id, step="redo").first()
        if old:
            resolve(user, old, f"修订稿 #{j.pk} 已复核")
    step = {"done": "ai", "rejected": "redo"}.get(j.status)
    if j.revision != j.style.revision:
        step = None
    dept = {
        "action_plan": "lead",
        "vision": "quality",
        "quality": "quality",
        "daily": "lead",
        "replenish": "supply",
        "price": "finance",
        "qa": "support",
        "reviews": "support",
        "insight": "design",
        "design": "design",
        "sizes": "design",
        "claims": "store",
        "document": "design",
    }.get(j.task)
    if j.options.get("department") in DEPARTMENTS:
        dept = j.options["department"]
    return advance(
        user,
        j,
        "job",
        step,
        f"{j.label} #{j.pk}",
        why,
        dept=dept,
        owner=j.creator if step == "redo" else None,
        body=j.review or f"{j.engine} · V{j.revision}",
        previous=j.work
        or (
            Work.objects.filter(subject="job", ref=j.redoes_id).order_by("-pk").first()
            if j.redoes_id
            else None
        ),
    )


def shipping(user, sale, why=""):
    linked = (
        Listing.objects.filter(style=sale.sku.style, channel=sale.channel, state="posted")
        .order_by("-pk")
        .first()
    )
    parent = (
        Work.objects.filter(subject="listing", ref=linked.pk, step="post").order_by("-pk").first()
        if linked and sale.sku_id in linked.sku_ids
        else None
    )
    return advance(
        user,
        sale,
        "sale",
        "ship" if sale.state == "reserved" else None,
        sale.ref + " / " + sale.sku.code,
        why,
        body=f"{sale.channel} · {sale.qty} 件 · 明细 {sale.line}",
        void=sale.state == "cancelled",
        previous=parent,
    )


def refund(user, r, why=""):
    step = ("return" if r.qty and not r.inspection else "refund") if r.state == "pending" else None
    if r.source == "local" and r.state in ("settled", "rejected") and not r.followup:
        step = "confirm"
    return advance(
        user,
        r,
        "refund",
        step,
        r.ref,
        why,
        owner=r.originator if step == "confirm" else None,
        body=f"{r.sale.ref} · {r.sale.sku.code} · {r.qty} 件 · {r.reason}",
        previous=Work.objects.filter(subject="sale", ref=r.sale_id).order_by("-pk").first(),
    )


def style(user, s, why=""):
    for t in active().filter(style=s, subject__in=["job", "listing"]).exclude(revision=s.revision):
        resolve(user, t, "款式已修订，旧版停止流转。", True)
    step = None if s.approved else ("amend" if s.sample_note else "sample")
    return advance(user, s, "style", step, f"{s.code} V{s.revision}", why, body=s.sample_note or s.name)


def after(user, action, d, r):
    why = str(d.get("note") or d.get("proof") or d.get("ref") or r.get("message") or "")[:600]
    if action in ("sample", "save", "variant"):
        style(user, pick(Style, r.get("style") or d.get("style")), why)
    if action in ("plan", "plan_many"):
        for pk in r.get("batches") or [r["batch"]]:
            b = pick(Batch, pk)
            parent = (
                Work.objects.filter(subject="style", ref=b.sku.style_id, revision=b.revision)
                .order_by("-pk")
                .first()
            )
            batch(user, b, previous=parent)
    if action in ("receive", "batch", "inspect", "checkpoint"):
        b = pick(Batch, d["id"])
        if action == "receive":
            for p in b.purchases.filter(position=int(d["index"]), state__in=["ordered", "received"]):
                purchase(user, p, "到料凭证 " + why)
        if action == "inspect":
            why = f"合格 {d['good']} · 返修 {d['rework']} · 报废 {d['scrap']} · {why}"
        batch(user, b, why)
    if action in ("buy", "buy_review", "buy_post", "buy_cancel"):
        purchase(user, pick(Purchase, r["purchase"]), why)
    if action in ("listing", "review", "posted"):
        l = pick(Listing, r.get("listing") or d.get("id"))
        from . import launch

        prev = None
        if action == "listing":
            prev = launch.submitted(user, l)
            if l.replaces_id:
                prev = active().filter(subject="listing", ref=l.replaces_id, step="revise").first()
                if prev:
                    resolve(user, prev, f"已提交修订稿 #{l.pk}")
            elif l.source_job_id and not prev:
                prev = Work.objects.filter(subject="job", ref=l.source_job_id).order_by("-pk").first()
        listing(user, l, why, prev)
        if action == "review":
            for old in active().filter(
                subject="listing",
                style=l.style,
                ref__in=Listing.objects.filter(style=l.style, state="expired").values("pk"),
            ):
                resolve(user, old, "同渠道新版已通过。", True)
    if action in ("order", "ship"):
        shipping(user, pick(Sale, r.get("sale") or d.get("id")), why)
    if action == "vendor":
        supplier = pick(Supplier, r["vendor"])
        advance(
            user,
            supplier,
            "vendor",
            "vendor" if supplier.state == "pending" else None,
            supplier.name,
            why,
            body=supplier.evidence,
        )
    if action in ("refund", "receive_return", "settle", "followup"):
        refund(user, pick(Refund, r.get("refund") or d.get("id")), why)
    if action in ("assess", "draft"):
        j = pick(Job, d["id"])
        ai_ready(user, j, why)
        if action == "assess" and j.work_id:
            log(
                user,
                j.work,
                "已采纳成果" if j.status == "accepted" else "退回成果",
                j.label + " · " + j.review,
                j.result.get("assets", []),
                j,
            )
            touch(j.work)
    if action == "commit" and r.get("kind") == "product":
        for s in Style.objects.filter(approved=False).exclude(
            pk__in=active().filter(subject="style").values("ref")
        ):
            style(user, s)


def initialize(user):
    # Only pending objects need handoffs. Imported historical sales never become shipping orders.
    if not user:
        return
    for s in Style.objects.filter(approved=False):
        style(user, s)
    for b in Batch.objects.exclude(state__in=("closed", "cancelled")):
        batch(user, b)
    for p in Purchase.objects.filter(state__in=("pending", "approved", "ordered")):
        purchase(user, p)
    for v in Supplier.objects.filter(state="pending"):
        advance(user, v, "vendor", "vendor", v.name, "", body=v.evidence)
    for o in Sale.objects.filter(state="reserved"):
        shipping(user, o)
    for r in Refund.objects.filter(state="pending"):
        refund(user, r)
    for l in Listing.objects.filter(state__in=("pending", "approved")):
        listing(user, l)
    for j in Job.objects.filter(status="done"):
        ai_ready(user, j)


def unassign_ineligible(user, member):
    if member.is_active and member.is_staff:
        return
    pool = active().filter(owner=member)
    if member.is_active:
        pool = pool.filter(step__in=REVIEW_STEPS)
    else:
        Route.objects.filter(owner=member).update(owner=None)
    for t in pool:
        if t.state == "review":
            continue
        t.owner = None
        if t.state != "hold":
            t.state = "open"
        touch(t)
        log(user, t, "退回公用队列", "成员权限或状态已变化。")


def compact(t):
    return {
        "id": t.pk,
        "style": t.style_id,
        "code": t.style.code,
        "style_name": t.style.name,
        "revision": t.revision,
        "previous": t.previous_id,
        "step": t.step,
        "subject": t.subject,
        "ref": t.ref,
        "department": t.department,
        "title": t.title,
        "status": t.state,
        "due": t.due,
        "owner": t.owner_id,
        "person": (t.owner.first_name or t.owner.username) if t.owner_id else "",
        "creator": t.creator_id,
        "urgent": t.urgency,
        "version": t.version,
        "when": t.changed,
        "late": t.state not in CLOSED and t.due < timezone.now(),
        "reviewer": t.step in REVIEW_STEPS,
    }


def filters(user, q):
    src = Work.objects.select_related("style", "owner")
    if q.get("style") and q["style"] != "all":
        src = src.filter(style=pick(Style, q["style"]))
    subset = src.exclude(state__in=CLOSED)
    now = timezone.now()
    counts = {
        "open": subset.count(),
        "mine": subset.filter(owner=user).count(),
        "pick": subset.filter(state="open").count(),
        "review": subset.filter(Q(state="review") | Q(step__in=REVIEW_STEPS)).count(),
        "late": subset.filter(due__lt=now).count(),
        "hold": subset.filter(state="hold").count(),
        "archive": src.filter(state__in=CLOSED).count(),
    }
    mode = q.get("mode", "open")
    if mode == "trail":
        require(q.get("subject") in MODELS, "请选择业务类型。")
        src = src.filter(subject=q["subject"], ref=num(q.get("ref"), "单据", 1, 2147483647)).order_by("-pk")
    elif mode == "lane":
        src = lanes.selection(src, txt(q, "cell", "泳道"))
        if q.get("scope") == "active":
            src = src.exclude(state__in=CLOSED)
        elif q.get("scope") == "done":
            src = src.filter(state="done")
        elif q.get("scope") == "hold":
            src = src.filter(state="hold")
        elif q.get("scope") == "late":
            src = src.exclude(state__in=CLOSED).filter(due__lt=now)
    elif mode == "archive":
        src = src.filter(state__in=CLOSED).order_by("-changed", "-pk")
    else:
        src = subset.order_by("-urgency", "due", "pk")
        if mode == "mine":
            src = src.filter(owner=user)
        elif mode == "pick":
            src = src.filter(state="open")
        elif mode == "review":
            src = src.filter(Q(state="review") | Q(step__in=REVIEW_STEPS))
        elif mode == "late":
            src = src.filter(due__lt=now)
        elif mode == "hold":
            src = src.filter(state="hold")
    if q.get("kind"):
        src = src.filter(subject=q["kind"])
    if q.get("dept"):
        src = src.filter(department=q["dept"])
    if q.get("step"):
        src = src.filter(step=q["step"])
    term = txt(q, "term", "查找", 100, True)
    if term:
        src = src.filter(
            Q(title__icontains=term)
            | Q(body__icontains=term)
            | Q(style__code__icontains=term)
            | Q(owner__username__icontains=term)
        )
    return src, counts, subset


def board(user, q):
    from .state import ordered

    src, counts, subset = filters(user, q)
    part, info = ordered(src, q.get("p", 1), page_size=25)
    groups = list(subset.values("step", "department").annotate(n=Count("pk")))
    page_rows = list(part)
    matrix = (
        lanes.matrix(q.get("style") if q.get("style") != "all" else None)
        if q.get("view") == "lanes"
        else None
    )
    return {
        "matrix": matrix,
        "rows": [compact(t) for t in page_rows],
        "spot": detail(page_rows[0].pk) if page_rows else None,
        "totals": counts,
        "page": info,
        "groups": groups,
        "status": STATUS,
        "dept": DEPARTMENTS,
        "steps": STEPS,
        "routes": LABELS,
        "process": ROUTES,
        "members": list(
            User.objects.filter(is_active=True).values("id", "username", "first_name", "is_staff")
        ),
        "rules": list(Route.objects.values("department", "owner_id", "hours")),
    }


def export(user, q):
    from .tabular import csv_bytes

    src, _, _ = filters(user, q)
    rows = [
        [
            "协作号",
            "款号",
            "版本",
            "部门",
            "事项",
            "状态",
            "负责人",
            "截止时间",
            "上游",
            "处理结果",
            "更新时间",
        ]
    ]
    for w in src.iterator():
        item = compact(w)
        rows.append(
            [
                w.pk,
                w.style.code,
                w.revision,
                DEPARTMENTS[w.department],
                w.title,
                STATUS[w.state],
                item["person"],
                timezone.localtime(w.due).strftime("%Y-%m-%d %H:%M"),
                w.previous_id or "",
                w.outcome,
                timezone.localtime(w.changed).strftime("%Y-%m-%d %H:%M"),
            ]
        )
    return csv_bytes(rows)


def detail(pk):
    w = pick(Work, pk)
    history = []
    context = w
    for _ in range(32):
        if not context:
            break
        history.append(compact(context))
        context = context.previous
    logs = list(
        w.entries.order_by("-pk").values("action", "note", "files", "at", "actor__username", "job_id")
    )
    file_ids = {i for row in logs for i in row["files"]}
    linked = list(
        w.successors.order_by("pk").values("id", "title", "state", "department", "step", "subject", "ref")
    )
    related = []
    if w.subject == "batch":
        b = Batch.objects.filter(pk=w.ref).first()
        if b and b.launch_id:
            related.append(["launch", b.launch_id, b.launch.channel])
    if w.subject == "listing":
        l = Listing.objects.filter(pk=w.ref).first()
        if l and l.launch_id:
            related.append(["launch", l.launch_id, l.launch.channel])
    if w.subject == "sale":
        o = Sale.objects.filter(pk=w.ref).first()
        if o and o.batch_id:
            related.append(["batch", o.batch_id, o.batch.number])
    if w.subject == "refund":
        r = Refund.objects.select_related("sale__batch").filter(pk=w.ref).first()
        if r:
            related.append(["sale", r.sale_id, r.sale.ref])
            if r.sale.batch_id:
                related.append(["batch", r.sale.batch_id, r.sale.batch.number])
    if w.subject == "buy":
        p = Purchase.objects.select_related("batch").filter(pk=w.ref).first()
        if p:
            related.append(["batch", p.batch_id, p.batch.number])
    titles = {a.pk: a.name for a in Asset.objects.filter(pk__in=file_ids).only("pk", "name")}
    return {
        **compact(w),
        "origin_plan": w.proposal.source_id if hasattr(w, "proposal") else None,
        "body": w.body,
        "external": w.external,
        "outcome": w.outcome,
        "job": w.job_id,
        "title_files": titles,
        "history": history[::-1],
        "related": related,
        "logs": logs,
        "children": linked,
        "stages": w.itinerary,
        "obsolete": w.revision != w.style.revision,
        "created": w.created,
        "initiator": w.creator.username,
        "jobs": list(
            Job.objects.filter(work=w).order_by("-pk").values("id", "label", "status", "revision")[:20]
        ),
    }


def counts(user, s):
    qs = active()
    return {
        "total": qs.count(),
        "mine": qs.filter(owner=user).count(),
        "current": qs.filter(style=s).count() if s else 0,
        "late": qs.filter(due__lt=timezone.now()).count(),
        "focus": [
            compact(t)
            for t in qs.filter(style=s).select_related("owner", "style").order_by("-urgency", "due", "pk")[:7]
        ]
        if s
        else [],
    }
