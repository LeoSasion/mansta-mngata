"""Purchase commitments, production evidence, physical returns and reviewed reference material."""

from decimal import Decimal

from django.utils import timezone

from . import workflow
from .common import (
    day,
    event,
    fen,
    num,
    pick,
    require,
    reviewer,
    stale,
    style_for,
    txt,
    units,
    yuan,
)
from .models import Batch, Checkpoint, Knowledge, Purchase, Refund, Sale, Supplier


def buy(user, d):
    b = pick(Batch, d.get("id"))
    stale(b.state == "purchase")
    i = num(d.get("index"), "物料行", 0, len(b.materials) - 1)
    material = b.materials[i]
    needed = Decimal(material["need"]) - Decimal(material["received"])
    require(needed > 0, "该物料已齐套。")
    number = txt(d, "number", "采购单号", 80)
    require(not Purchase.objects.filter(number__iexact=number).exists(), "采购单号已使用。", 409)
    require(
        not b.purchases.filter(position=i, state__in=["pending", "approved", "ordered"]).exists(),
        "该材料已有在途的采购单。",
        409,
    )
    due = day(d.get("deadline"), "预计到货日期", future=True)
    require(due >= timezone.localdate(), "预计到货日已过。请先确认新的生产交期。")
    require(due <= b.deadline, "到料日晚于交货日，请调整到料计划。")
    supplier = txt(d, "supplier", "供应商", 120)
    check_vendor(supplier)
    p = Purchase.objects.create(
        batch=b,
        position=i,
        number=number,
        supplier=supplier,
        quantity=needed,
        amount=fen(d.get("amount"), "采购总额", True),
        deadline=due,
        creator=user,
    )
    event(
        user,
        b.sku.style,
        "申请采购",
        f"{p.number} · {p.supplier} · {material['name']} {needed} {material['unit']} · ¥{yuan(p.amount)}",
        p.number,
    )
    return {"purchase": p.pk, "message": "采购单待审核，尚未发送供应商。"}


def conclude(user, p, action):
    p.save()
    event(user, p.batch.sku.style, action, f"{p.number} · {p.supplier} · {p.evidence or p.note}", p.number)
    return {"purchase": p.pk, "message": action + "已记录。"}


def review_purchase(user, d):
    reviewer(user)
    p = pick(Purchase, d.get("id"))
    stale(p.state == "pending" and p.batch.state == "purchase")
    p.note = txt(d, "note", "审核结论", 500)
    p.state = "approved" if d.get("approve") is True else "rejected"
    if p.state == "approved":
        check_vendor(p.supplier)
    return conclude(user, p, "批准采购" if p.state == "approved" else "退回采购")


def place(user, d):
    p = pick(Purchase, d.get("id"))
    stale(p.state == "approved" and p.batch.state == "purchase")
    check_vendor(p.supplier)
    p.evidence = txt(d, "proof", "供应商确认单号", 200)
    p.state = "ordered"
    return conclude(user, p, "供应商确认")


def cancel_purchase(user, d):
    reviewer(user)
    p = pick(Purchase, d.get("id"))
    stale(p.state in ("pending", "approved", "ordered"))
    m = p.batch.materials[p.position]
    require(Decimal(m["need"]) - Decimal(m["received"]) == p.quantity, "已有部分交付，不能取消整单。")
    p.note = txt(d, "note", "撤销原因或供应商撤单回执", 500)
    p.state = "cancelled"
    p.save()
    event(user, p.batch.sku.style, "采购撤销", f"{p.number} · {p.note}", p.number)
    return {"purchase": p.pk}


def stop_supply(user, d):
    reviewer(user)
    p = pick(Purchase, d.get("id"))
    b = p.batch
    stale(p.state == "ordered" and b.state == "purchase")
    m = b.materials[p.position]
    rows = [r for r in m.get("receipts", []) if r.get("purchase") == p.pk]
    supplied = sum(Decimal(r["qty"]) for r in rows)
    spent = sum(r["paid"] for r in rows)
    require(0 < supplied < p.quantity, "仅部分到货的采购单可结束余量。")
    stale(len(rows) == d.get("count") and spent == d.get("spent") and d.get("last") == rows[-1]["ref"])
    p.closure = {
        "by": user.username,
        "at": timezone.now().isoformat(),
        "received": str(supplied),
        "spent": spent,
        "note": txt(d, "note", "余量终止原因", 450),
        "proof": txt(d, "proof", "供应商终止回执", 180),
    }
    p.state = "short"
    p.save(update_fields=["closure", "state"])
    msg = (
        f"{p.number} 已收 {supplied}{m['unit']} · ¥{yuan(spent)} · 结束余量 {p.quantity - supplied}{m['unit']} · "
        + p.closure["proof"]
    )
    event(user, b.sku.style, "采购余量终止", msg, p.pk)
    workflow.purchase(user, p, msg)
    workflow.batch(user, b, msg + "，请核对剩余缺口。")
    return {"purchase": p.pk, "message": "已保留签收与成本，余量可另行采购或领用。"}


def reschedule(user, d):
    reviewer(user)
    b = pick(Batch, d.get("id"))
    stale(b.state not in ("closed", "cancelled") and d.get("before") == b.deadline.isoformat())
    due = day(d.get("deadline"), "新交货日", future=True)
    require(due >= timezone.localdate() and b.deadline != due, "请填写不同于原计划且不早于今天的交货日期。")
    require(
        not b.purchases.filter(state__in=("pending", "approved", "ordered"), deadline__gt=due).exists(),
        "在途采购的到料日晚于新交货日，请先核对供应商计划。",
    )
    reason = txt(d, "note", "改期依据", 380)
    msg = f"{b.number} · {b.deadline} → {due} · {reason}"
    b.deadline = due
    b.save(update_fields=["deadline"])
    workflow.batch(user, b, msg)
    event(user, b.sku.style, "调整生产交期", msg, b.pk)
    if b.launch_id and b.launch.state == "open":
        for task in workflow.active().filter(subject="launch", ref=b.launch_id):
            workflow.log(user, task, "生产交期变更", msg)
            workflow.touch(task)
    return {"batch": b.pk, "message": "已更新交期与在办记录。"}


def receipt(user, b, index, qty, amount, d):
    p = b.purchases.filter(position=index, state__in=("pending", "approved", "ordered")).first()
    if not p:
        require(not d.get("purchase"), "此采购单状态已变更。", 409)
        require(
            not b.purchases.filter(position=index).exists() or d.get("own_stock") is True,
            "此前采购已取消或被退回。如使用现有物料，请明确选择领用。",
        )
        return None
    require(p.state == "ordered", "采购尚未审核或未登记供应商回执，不能收货。")
    require(str(p.pk) == str(d.get("purchase")), "该物料已关联采购单，请刷新后按采购单收料。", 409)
    workflow.enforce(user, "buy_post", {"id": p.pk})
    material = b.materials[index]
    paid = amount + sum(r["paid"] for r in material.get("receipts", []) if r.get("purchase") == p.pk)
    require(paid <= p.amount, "累计到料成本超过已批金额。")
    if Decimal(material["received"]) + qty == Decimal(material["need"]):
        require(paid == p.amount, "最后一批到料后金额应与采购单一致，请核对分批成本。")
        p.state = "received"
        p.save(update_fields=["state"])
    else:
        require(paid < p.amount, "分批收货请为剩余物料保留对应金额。")
    return p.pk


def repair_ready(b):
    last = b.checks.order_by("-pk").first()
    return bool(last and last.kind == "repaired" and last.count == b.rework)


def checkpoint(user, d):
    b = pick(Batch, d.get("id"))
    kind = txt(d, "kind", "车间环节")
    note = txt(d, "note", "记录内容", 1000)
    ref = txt(d, "ref", "凭证号")
    require(not ref.upper().startswith("SYS-"), "请使用实际凭证号，SYS- 为系统保留。")
    require(not b.checks.filter(ref=ref).exists(), "该批次已登记此凭证。", 409)
    count, defects = 0, 0
    if kind == "repaired":
        stale(b.state == "rework" and not repair_ready(b))
        count = b.rework
        title = "返修送复检"
    elif kind == "clear":
        reviewer(user)
        stale(b.state == "making" and b.quality_hold)
        b.quality_hold = False
        title = "质检解除暂停"
    else:
        stale(b.state == "making" and not b.quality_hold)
        count = units(d, "qty", "数量", 1, b.qty)
        if kind == "progress":
            require(b.reported + count <= b.qty, "累计报工不能超过投产数量。")
            b.reported += count
            title = "车间报工"
        else:
            reviewer(user)
            require(kind in ("patrol", "stop"), "无效环节。")
            defects = units(d, "defects", "缺陷件数", 0, count)
            b.quality_hold = kind == "stop"
            title = "巡检暂停" if b.quality_hold else "巡检"
    Checkpoint.objects.create(
        batch=b,
        kind=kind,
        actor=user,
        count=count,
        defects=defects,
        note=note,
        ref=ref,
        files=workflow.files_for(b.sku.style, d),
    )
    b.save(update_fields=["reported", "quality_hold"])
    event(user, b.sku.style, title, f"{b.number} · {ref} · {count} 件 · {note}", b.number)
    return {"batch": b.pk, "message": title + "已记录。"}


def receive_return(user, d):
    r = pick(Refund, d.get("id"))
    stale(r.state == "pending" and r.qty > 0 and not r.inspection)
    actual = units(d, "qty", "实物签收", 1, r.qty)
    require(actual == r.qty, "实收与申请件数不符，暂不放行。请备注异常并先核对原单。", 409)
    good = units(d, "good", "可再售件数", 0, actual)
    r.inspection = {
        "qty": actual,
        "good": good,
        "proof": txt(d, "proof", "退货签收凭证", 140),
        "note": txt(d, "note", "验货记录", 600),
        "by": user.username,
        "at": timezone.now().isoformat(),
        "files": workflow.files_for(r.sale.sku.style, d),
    }
    r.save(update_fields=["inspection"])
    event(
        user,
        r.sale.sku.style,
        "退件验收",
        f"{r.ref} · 良品 {good} · 隔离 {actual - good} · {r.inspection['proof']}",
        r.pk,
    )
    return {"refund": r.pk, "message": "退件已独立验收，待复核实退后回库。"}


def knowledge(user, d):
    reviewer(user)
    s = style_for(d, True)
    if d.get("retire"):
        entry = pick(Knowledge, d["retire"], style=s, active=True)
        entry.active = False
        entry.save(update_fields=["active"])
        title = "停用知识"
    else:
        for word in ("底价", "成本价", "单件成本", "单件贡献", "利润率", "毛利率", "最低到手"):
            require(
                word not in str(d.get("facts")) + str(d.get("title")), "对客知识请去除内部定价与利润信息。"
            )
        entry = Knowledge.objects.create(
            style=s,
            revision=s.revision,
            actor=user,
            title=txt(d, "title", "条目", 100),
            facts=txt(d, "facts", "核准的对客事实", 2200),
            source=txt(d, "source", "依据", 210),
            job=workflow.confirmed_job(s, d.get("job")),
        )
        title = "核准知识"
    event(user, s, title, f"#{entry.pk} {entry.title} · V{entry.revision}", entry.pk)
    return {"message": title + "已记录。"}


def details(batch_ids):
    buys = list(
        Purchase.objects.filter(batch_id__in=batch_ids)
        .order_by("-pk")
        .values(
            "id",
            "batch_id",
            "position",
            "number",
            "supplier",
            "quantity",
            "amount",
            "deadline",
            "creator__username",
            "note",
            "evidence",
            "state",
            "closure",
        )
    )
    checks = list(
        Checkpoint.objects.filter(batch_id__in=batch_ids)
        .order_by("-pk")
        .values(
            "id", "batch_id", "actor__username", "kind", "count", "defects", "note", "ref", "files", "created"
        )
    )
    return {"purchases": buys, "checks": checks}


def check_vendor(name):
    supplier = Supplier.objects.filter(name__iexact=name).first()
    require(not supplier or supplier.state == "approved", "此供应商尚未准入或已停用，请先在供应商档案核对。")


def vendor(user, d):
    action = txt(d, "action", "供应商操作")
    if action == "new":
        style = style_for(d, True)
        name = txt(d, "name", "供应商", 120)
        require(not Supplier.objects.filter(name__iexact=name).exists(), "供应商已登记，请修改档案。", 409)
        obj = Supplier(name=name, creator=user, style=style)
    else:
        obj = pick(Supplier, d.get("id"))
        stale(obj.version == d.get("version"))
        obj.version += 1
    if action in ("new", "edit"):
        if action == "edit" and obj.state in ("approved", "paused"):
            reviewer(user)
        obj.category = txt(d, "category", "供应品类")
        obj.lead_days = units(d, "lead_days", "供货周期", 1, 730)
        obj.evidence = txt(d, "evidence", "评估记录", 1200)
        obj.state = "pending"
        obj.note = ""
        label = "供应商送审"
    else:
        reviewer(user)
        require(action in ("accept", "reject", "pause"), "不支持该操作。")
        stale(obj.state == ("approved" if action == "pause" else "pending"))
        obj.state = {"accept": "approved", "reject": "rejected", "pause": "paused"}[action]
        obj.note = txt(d, "note", "审批意见", 600)
        label = {"accept": "供应商准入", "reject": "供应商退回", "pause": "停用供应商"}[action]
    obj.save()
    event(user, obj.style, label, f"{obj.name} · {obj.note or obj.evidence}", obj.pk)
    return {"vendor": obj.pk, "message": label + "已记录。"}


def mark_order(user, d):
    o = pick(Sale, d.get("id"))
    stale(o.mark_version == d.get("version"))
    flag = txt(d, "flag", "标记", 20, True)
    require(flag in ("", "watch", "urgent", "block"), "无效标记。")
    if o.flag == "block" and flag != "block":
        reviewer(user)
    if flag == "block":
        stale(o.state == "reserved")
    o.flag = flag
    o.memo = txt(d, "note", "备注", 650)
    o.mark_version += 1
    o.save(update_fields=["mark_version", "memo", "flag"])
    title = {"": "无标记", "watch": "跟进", "urgent": "优先", "block": "暂停发货"}[flag]
    event(user, o.sku.style, "订单标记", f"{o.ref} · {title} · {o.memo}", o.pk)
    pending = workflow.active().filter(subject="sale", ref=o.pk).first()
    if pending:
        pending.urgency = flag in ("urgent", "block")
        workflow.touch(pending)
        workflow.log(user, pending, "订单标记", title + " · " + o.memo)
    return {"message": "本机标记已保存，未修改外部订单。"}


def followup(user, d):
    r = pick(Refund, d.get("id"))
    stale(r.state in ("settled", "rejected") and r.source == "local" and not r.followup)
    kind = txt(d, "kind", "回访方式")
    require(kind in ("平台已通知", "人工已回访", "无需触达"), "请选择回访方式。")
    r.followup = {
        "kind": kind,
        "note": txt(d, "note", "回执或原因", 500),
        "at": timezone.now().isoformat(),
        "by": user.username,
    }
    r.save(update_fields=["followup"])
    event(user, r.sale.sku.style, "售后回查", r.ref + " · " + kind + " · " + r.followup["note"], r.pk)
    return {"message": "售后结果已回查。"}


def reconfirm(user, d):
    from .files import approved_media, save_asset
    from .models import Asset

    reviewer(user)
    s = style_for(d, True)
    a = pick(Asset, d.get("id"), style=s)
    note = txt(d, "note", "沿用依据", 250)
    require(
        a.revision != s.revision and (a.mime.startswith("image/") or a.mime == "video/mp4"),
        "仅可重新核准旧版图片或视频。",
    )
    approved_media(s, [a.pk])
    marker = f"沿用 #{a.pk} · "
    require(
        not Asset.objects.filter(style=s, revision=s.revision, note__startswith=marker).exists(),
        "本版已核准该文件。",
        409,
    )
    copy = save_asset(user, s, a.name, a.mime, a.kind, bytes(a.data), marker + note)
    event(user, s, "复核旧版素材", f"V{a.revision} → V{s.revision} · {marker}{note}", copy.pk)
    return {"asset": copy.pk, "message": "已另存为本版核准素材，旧版未更改。"}
