"""Offline platform checks. Every run, export and assignment stays in the synthetic trial."""

import hashlib
import json
import os
from collections import Counter
from datetime import timedelta
from pathlib import Path

from django.conf import settings

from . import (
    jst_checks,
    jst_sample,
    offline_checks,
    offline_samples,
    rehearsal,
    workflow,
)
from .common import Problem, event, num, pick, require, reviewer, style_for, txt
from .jst_gateway import descriptors
from .models import PlatformCase, PlatformReview, PlatformRun, Style
from .platform_catalog import JST, PLANS, entries, role
from .platform_data import DATE_FORMAT, STATES, clock, finding, moment, preview_document, summary
from .tabular import safe_file

ORIGINS = {"initial": "合成初检", "recheck": "合成补证", "file": "自备合成文件", "form": "本机表单模拟回执"}


def available():
    return os.getenv("MNGATA_TRIAL") == "1" and settings.RUNTIME.name == "trial"


def trial_only():
    require(available(), "仅限独立试用库的合成演练。正式库不接收模拟回执。", 403)


def role_map():
    return {x["code"]: x for x in entries()}


def index(q):
    docs = descriptors()
    result = {
        "entries": [{**row, "methods": [docs[k] for k in JST.get(row["code"], [])]} for row in entries()],
        "departments": workflow.DEPARTMENTS,
        "states": STATES,
        "origins": ORIGINS,
        "trial": available(),
        "recent": [],
        "methods": docs,
    }
    if available() and q.get("style"):
        s = pick(Style, q.get("style"))
        select = txt(q, "code", "业务", 12, True)
        runs = PlatformRun.objects.filter(style=s)
        if select:
            runs = runs.filter(code=select)
        position = num(q.get("p", "1"), "页码", 1, 100000) - 1
        batch = list(
            runs.order_by("-id").values(
                "id", "code", "revision", "created", "origin", "counts", "actor__username"
            )[position * 12 : position * 12 + 13]
        )
        result.update(recent=batch[:12], has_more=len(batch) > 12)
    return result


def sample_data(s, code, now):
    if code in JST or code == "jst":
        return jst_sample.sample(s, now)
    return offline_samples.synthetic(s, code, now)


def fingerprint(row):
    code = row["code"]
    if code in ("10.03", "10.05"):
        code = "stop"
    return hashlib.sha256(
        json.dumps([code, row.get("shop"), row.get("warehouse"), row["ref"]], ensure_ascii=False).encode()
    ).hexdigest()


def evaluate(s, code, origin, now, upload):
    require(code in PLANS or code in ("jst", "all"), "未知业务项。")
    require(
        origin in ("initial", "file", "recheck") and bool(upload) == (origin == "file"),
        "请确认合成数据来源。",
    )
    using_jst = code in JST or code in ("jst", "all")
    require(origin != "recheck" or (using_jst and code != "all"), "补证样本仅用于聚水潭联查。")
    require(code != "all" or origin == "initial", "整批检查仅使用内置合成案例。")
    rows, sources, observed = [], [], now.strftime(DATE_FORMAT)
    digest = hashlib.sha256()
    if upload:
        require(upload.size <= 2 * 1024 * 1024, "单次合成回放文件不能超过 2 MB。")
        name, raw = safe_file(upload)
        digest.update(raw)
    if using_jst:
        if upload:
            require(Path(name).suffix.lower() == ".json", "聚水潭回放请上传本款 JSON 合成包。")
            doc = preview_document(raw)
        else:
            doc = jst_sample.sample(s, now, origin == "recheck")
        rows, sources, observed = jst_checks.run(s, doc, "jst" if code == "all" else code, now)
    codes = list(offline_samples.FIELDS) if code == "all" else [] if using_jst else [code]
    for k in codes:
        records = offline_checks.intake(k, name, raw) if upload else offline_samples.synthetic(s, k, now)
        checked = offline_checks.run(k, records, s, now)
        rehearsal.attach(k, records, checked, s)
        rows.extend(checked)
    require(0 < len(rows) <= 750, "检查结果为空或过多，请分批。")
    if not upload:
        digest.update(
            json.dumps([code, rows, sources, observed], sort_keys=True, ensure_ascii=False).encode()
        )
    return rows, sources, observed, digest.hexdigest()


def preview(user, d, uploads):
    """Inspect fictional inputs without creating a run, assignment, request, or receipt."""
    trial_only()
    s = style_for(d, True)
    code = txt(d, "code", "业务", 12)
    require(d.get("synthetic") is True, "请确认仅使用合成数据。")
    require(code in PLANS or code == "jst", "请指定一项业务或聚水潭联查。")
    exercise = d.get("exercise")
    if exercise is not None:
        from .trial import validate_exercise

        require(code in PLANS, "请打开单项练习。")
        validate_exercise(exercise, role(code), s)
    now = clock()
    if code in JST or code == "jst":
        require(not uploads, "补证对照仅使用内置合成样本。")
        if exercise:
            from .role_replay import replay

            before = replay(s, now, code, exercise, False)
            after = replay(s, now, code, exercise, True)
        else:
            before, *_ = evaluate(s, code, "initial", now, None)
            after, *_ = evaluate(s, code, "recheck", now, None)

        # Warehouse and carrier stops can share an identity. Compare the same
        # channel only, and never turn a missing or ambiguous row into success.
        def identity(row):
            return row["code"], fingerprint(row)

        left = Counter(map(identity, before))
        right = Counter(map(identity, after))
        compare = {identity(row): row for row in after}
        return {
            "pairs": [
                {
                    "before": row,
                    "after": compare[k] if left[k] == right[k] == 1 else None,
                }
                for row in before
                for k in [identity(row)]
            ],
            "sources": summary(before),
            "updated": summary(after),
        }
    reviewer(user)
    require(len(uploads) <= 1, "一次仅核对一份合成表。")
    if uploads:
        rows, *_ = evaluate(s, code, "file", now, uploads[0])
        return {"rows": rows, "counts": summary(rows)}
    records = (offline_samples.exercise(s, code, now, exercise.endswith("-B"))
               if exercise else offline_samples.synthetic(s, code, now))
    try:
        rows = offline_checks.run(code, records, s, now)
        rehearsal.attach(code, records, rows, s)
    except Problem as exc:
        if code != "03.08" or exercise != "03-08-B":
            raise
        # The stale release is the exercise. It may be inspected but still has
        # to pass the existing 15-day forecast validation before it can be saved.
        rows = [finding(code, records[0]["地区"], "unknown", "旧预报", str(exc),
                        "核对整份预报的发布时间，过期数据不可保存。")]
    return {"fields": list(records[0]), "records": records, "rows": rows, "counts": summary(rows)}


def execute(user, d, uploads):
    trial_only()
    s = style_for(d, True)
    code = txt(d, "code", "业务", 12)
    origin = txt(d, "origin", "来源", 12)
    require(len(uploads) <= 1, "一次仅核对一份文件。")
    if uploads:
        reviewer(user)
        require(d.get("synthetic") is True, "请确认文件只有虚构数据。")
    rows, sources, observed, digest = evaluate(s, code, origin, clock(), uploads[0] if uploads else None)
    return save_run(user, s, code, origin, rows, sources, observed, digest)


def rehearse(user, d):
    trial_only()
    reviewer(user)
    s = style_for(d, True)
    run = pick(PlatformRun, d.get("run"), style=s, revision=s.revision)
    report = detail(run.pk)
    target = report["rows"][num(d.get("i"), "结果序号", 0, len(report["rows"]) - 1)]
    records = [rehearsal.simulated_response(target, d)]
    now = clock()
    code = "14.15"
    rows = offline_checks.run(code, records, s, now)
    rehearsal.attach(code, records, rows, s)
    return save_run(user, s, code, "form", rows, [], now.strftime(DATE_FORMAT), rehearsal.digest(records))


def save_run(user, s, code, origin, rows, sources, observed, digest):
    # The trial workflow and markers share the caller's IMMEDIATE transaction.
    keys = {fingerprint(x) for x in rows}
    qs = PlatformCase.objects.filter(style=s, revision=s.revision)
    active = {
        x.fingerprint: x
        for x in qs.filter(fingerprint__in=keys).select_related("ticket").prefetch_related("latest")
    }
    prior = {}
    for old in {a.latest_id: a.latest for a in active.values()}.values():
        for item in old.rows:
            fp = fingerprint(item)
            if fp in active and active[fp].latest_id == old.pk:
                prior[item["code"], fp] = (item["state"], item["title"], item["evidence"])
    for x in rows:
        oldcase = active.get(fingerprint(x))
        x["was"] = (
            prior.get((x["code"], fingerprint(x)), (None,))[0]
            if oldcase and moment(observed) >= moment(oldcase.latest.observed)
            else None
        )
    run = PlatformRun.objects.create(
        style=s,
        revision=s.revision,
        actor=user,
        code=code,
        origin=origin,
        observed=observed,
        digest=digest,
        rows=rows,
        counts=summary(rows),
        sources=sources,
    )
    # Older snapshots are available for inspection but never displace a newer check.
    PlatformCase.objects.bulk_create(
        [PlatformCase(style=s, revision=s.revision, fingerprint=k, latest=run) for k in keys - active.keys()]
    )
    update = [a.pk for a in active.values() if moment(observed) >= moment(a.latest.observed)]
    if update:
        qs.filter(pk__in=update).update(latest=run)
        ongoing = {
            a.pk: a
            for a in active.values()
            if a.pk in update and a.ticket_id and a.ticket.state not in workflow.CLOSED
        }
        PlatformReview.objects.bulk_create(
            [PlatformReview(run=run, case=c, ticket=c.ticket) for c in ongoing.values()]
        )
        # New evidence is appended to the open ticket for the same business object.
        # No status is accepted, cleared, settled or closed by an imported result.
        noted = set()
        for item in rows:
            case = active.get(fingerprint(item))
            if not case or case.pk not in ongoing or case.ticket_id in noted:
                continue
            if prior.get((item["code"], fingerprint(item))) == (
                item["state"],
                item["title"],
                item["evidence"],
            ):
                continue
            noted.add(case.ticket_id)
            workflow.touch(case.ticket)
            workflow.log(
                user,
                case.ticket,
                "核对更新",
                f"合成核对 #{run.pk} · {item['code']} · {STATES[item['state']]} · {item['title']}\n{item['evidence']}\n仅补充演练记录，需人工验收。",
            )
    rehearsal.record(run, fingerprint)
    event(
        user, s, "合成核对", f"{ORIGINS[origin]} · #{run.pk} · {code} · {len(rows)} 条 · 无外部操作", run.pk
    )
    return {"run": run.pk, "message": f"已核对 {len(rows)} 条合成记录"}


def case_info(case, run, t):
    current = (
        case.latest_id == run.pk
        and run.style.revision == run.revision
        and clock() - moment(run.observed) <= timedelta(hours=24)
    )
    return {
        "current": current,
        "ticket": t.pk if t else None,
        "ticket_status": workflow.STATUS[t.state] if t else "",
        "latest": case.latest_id,
        **rehearsal.status(case, run, current),
    }


def detail(pk):
    trial_only()
    run = pick(PlatformRun, pk)
    tickets = {
        link.case_id: link.ticket for link in PlatformReview.objects.filter(run=run).select_related("ticket")
    }
    cases = {
        x.fingerprint: case_info(x, run, tickets.get(x.pk))
        for x in PlatformCase.objects.filter(
            style=run.style, revision=run.revision, fingerprint__in={fingerprint(r) for r in run.rows}
        ).select_related("rehearsalrequest")
    }
    rows = [{**row, **cases[fingerprint(row)], "i": i} for i, row in enumerate(run.rows)]
    waiting = rehearsal.waiting(run)
    for row in rows:
        row["can_prepare"] = bool(rehearsal.allowed(row))
        if row.get("request") in waiting and row.get("latest") == run.pk:
            row["followup"] = waiting[row["request"]]
    return {
        "id": run.pk,
        "style": run.style_id,
        "revision": run.revision,
        "code": run.code,
        "observed": run.observed,
        "creator": run.actor.username,
        "created": run.created,
        "origin": run.origin,
        "counts": run.counts,
        "sources": run.sources,
        "rows": rows,
    }


def scope_note(row):
    if "shop" in row:
        return f" · 店铺 {row['shop']}"
    if "warehouse" in row:
        return f" · 仓库 {row['warehouse']}"
    return ""


def assign(user, d):
    trial_only()
    reviewer(user)
    s = style_for(d, True)
    run = pick(PlatformRun, d.get("run"), style=s, revision=s.revision)
    row = run.rows[num(d.get("i"), "结果序号", 0, len(run.rows) - 1)]
    case = PlatformCase.objects.get(style=s, revision=s.revision, fingerprint=fingerprint(row))
    link = PlatformReview.objects.select_related("ticket").filter(case=case, run=run).first()
    info = case_info(case, run, link.ticket if link else None)
    require(info["current"], "存在更新的核对结果或快照已过期，请查看最新批次。", 409)
    require(row["state"] != "ok", "通过项无需派异常单。")
    if info["ticket"]:
        return {"ticket": info["ticket"], "message": "该事项已派单，已打开原任务。"}
    plan = role_map()[row["code"]]
    note = txt(d, "note", "补充说明", 500, True)
    source = scope_note(row)
    task = workflow.issue(
        user,
        s,
        "manual",
        0,
        "manual",
        f"合成复核 · {row['title']} · {row['ref']}",
        dept=plan["dept"],
        urgent=row["state"] == "hold",
        external=True,
        body=(
            f"仅试用库练习，禁止对外执行。合成核对 #{run.pk} · {row['code']} {plan['name']}\n"
            f"对象 / {row['ref']}{source}\n依据 / {row['evidence']}\n下一步 / {row['next']}\n"
            f"演练凭证 / {plan['proof']}\n{note}"
        ).strip(),
    )
    case.ticket = task
    case.save(update_fields=["ticket"])
    PlatformReview.objects.create(case=case, run=run, ticket=task)
    event(user, s, "合成复核派单", f"核对 #{run.pk} · {row['code']} → #{task.pk}", task.pk)
    return {"ticket": task.pk, "message": f"已派至{workflow.DEPARTMENTS[task.department]} · #{task.pk}"}
