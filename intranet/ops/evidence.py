"""Attach bounded, versioned operating evidence to workbench tasks."""

import re

from django.utils import timezone

from . import ai, workflow
from .common import pick, require, yuan
from .models import Job, Knowledge, Work


def sources(user, style, d, key):
    work = pick(Work, d["work"], style=style, revision=style.revision) if d.get("work") else None
    if work:
        require(work.state in ("open", "returned", "working"), "请先核对该协作单状态。", 409)
        require(work.owner_id in (None, user.pk) or user.is_staff, "请由负责人或复核人关联任务。", 403)
    old = (
        pick(Job, d["redoes"], style=style, revision=style.revision, status="rejected", task=key)
        if d.get("redoes")
        else None
    )
    if old:
        workflow.enforce(user, "assess", {"id": old.pk})
        require(
            not Job.objects.filter(
                redoes=old, status__in=("queued", "running", "done", "accepted", "rejected")
            ).exists(),
            "已为这份退回稿创建修订，请在最新任务上继续。",
            409,
        )
        if old.work_id and not work and old.work.state in ("open", "working", "returned"):
            work = old.work
    return work, old


def knowledge(style, instruction, limit=4200):
    # Prefer entries matching the current question. Include only signed facts of this revision.
    words = set(re.findall(r"[a-z0-9]+", instruction.lower()))
    words.update(re.findall(r"(?=([\u4e00-\u9fff]{2}))", instruction))
    entries = list(
        Knowledge.objects.filter(style=style, revision=style.revision, active=True).order_by("-pk")
    )
    entries.sort(
        key=lambda r: sum(4 * (t in r.title.lower()) + (t in r.facts.lower()) for t in words), reverse=True
    )
    out = []
    for entry in entries:
        if len(entry.facts) > limit:
            continue
        out.append({"编号": entry.pk, "标题": entry.title, "事实": entry.facts})
        limit -= len(entry.facts)
        if len(out) == 8:
            break
    return out


def work_brief(w, public):
    if not w:
        return {}
    obj = workflow.MODELS[w.subject].objects.get(pk=w.ref) if w.subject in workflow.MODELS else None
    result = {}
    if not public:
        result = {
            "协作号": w.pk,
            "目标": w.title,
            "交付要求": w.body[:1500],
            "最新记录": [{"动作": l.action, "备注": l.note[:400]} for l in w.entries.order_by("-pk")[:4]],
        }
        if w.job_id and w.job.status == "accepted" and w.job.revision == w.revision:
            result["上游核准交付"] = {
                "编号": w.job_id,
                "任务": w.job.label,
                "正文": w.job.result.get("body", "")[:2000],
            }
    if w.subject == "launch":
        result["上新渠道"] = obj.channel
        if not public:
            from .launch import performance, stock_rows

            result.update(
                {
                    "上新目标日": obj.deadline.isoformat(),
                    "分码备货": stock_rows(obj)[:24],
                    "备货确认": obj.stock_evidence,
                    "图文标题": obj.title,
                    "复盘数据": performance(obj),
                }
            )
    if w.subject == "listing":
        result.update(
            {
                "渠道": obj.channel,
                "待核标题": obj.title,
                "待核正文": obj.body[:3500],
                "提交依据": obj.evidence[:750],
            }
        )
        if not public:
            result["活动价元"] = yuan(obj.price)
    if w.subject == "batch" and not public:
        result.update(
            {
                "生产批号": obj.number,
                "SKU": obj.sku.code,
                "投产": obj.qty,
                "报工": obj.reported,
                "合格": obj.good,
                "返修": obj.rework,
                "报废": obj.scrap,
                "暂停": obj.quality_hold,
                "末次处理": obj.note,
                "工序凭证": list(
                    obj.checks.order_by("-pk").values("ref", "kind", "count", "defects", "note")[:6]
                ),
            }
        )
    if w.subject == "buy" and not public:
        result.update(
            {
                "供应商": obj.supplier,
                "采购单": obj.number,
                "采购量": str(obj.quantity),
                "申请额元": yuan(obj.amount),
                "日期": obj.deadline.isoformat(),
            }
        )
    if w.subject == "refund":
        result["售后反馈"] = obj.reason
        result["处理进展"] = (
            "申请中，尚未实退"
            if obj.state == "pending"
            else ("已登记实退" if obj.state == "settled" else "已驳回")
        )
        if not public:
            result.update(
                {
                    "订单": obj.sale.ref,
                    "退款申请元": yuan(obj.amount),
                    "退货件数": obj.qty,
                    "验收": obj.inspection,
                }
            )
    if w.subject == "sale":
        result["实际订单状态"] = {
            "reserved": "已锁定，待发货",
            "shipped": "已登记发货",
            "cancelled": "已取消",
        }.get(obj.state, "待确认")
        if not public:
            result.update({"渠道": obj.channel, "订单号": obj.ref, "数量": obj.qty})
    return result


def enrich(context, style, key, instruction, work, old, basis):
    public = ai.public_task(key)
    if public:
        context = ai.public_context(context)
    if ai.only_material(key):
        context = {}
    else:
        entries = knowledge(style, instruction)
        if entries:
            context["本版核准知识"] = entries
        if work:
            context["本次任务依据"] = work_brief(work, public)
    if old:
        context["修订意见"] = old.review
        context["退回稿待修订"] = old.result.get("body", "")[:2000]
    if basis:
        require(not public, "对客任务不可直接引用内部报表。")
        # Do not infer totals from a partial table. Always retain the signed source ID.
        doc = pick(Job, basis, style=style, revision=style.revision, status__in=("done", "accepted"))
        tables = doc.result.get("tables")
        require(tables, "请选择本款核算记录。")
        evidence = {
            "编号": doc.pk,
            "工具": doc.label,
            "核算时间": timezone.localtime(doc.updated).isoformat(),
            "口径": doc.result["body"],
            "数据": [],
            "提示": "只按提供明细定位问题，不根据局部行重算整表。",
        }
        for table in tables[:3]:
            evidence["数据"].append(
                {
                    "表名": table["name"],
                    "全表行数": len(table["rows"]),
                    "列名": table["columns"],
                    "前十行": [[str(x)[:90] for x in row] for row in table["rows"][:10]],
                }
            )
        context["引用核算"] = evidence
    return context
