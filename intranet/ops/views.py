import hashlib
import json
import os
import uuid
from functools import wraps

from django.conf import settings
from django.contrib.auth import update_session_auth_hash
from django.db import IntegrityError, OperationalError, transaction
from django.http import FileResponse, HttpResponse, HttpResponseRedirect, JsonResponse
from django.utils.http import content_disposition_header
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

from . import (
    accounts,
    action_plan,
    ai,
    bridge,
    export,
    files,
    imports,
    jobs,
    launch,
    network,
    operations,
    production,
    state,
    trading,
    workflow,
)
from .common import Problem, pick, require, txt
from .models import Asset, Job, RequestLog, Style, StyleRecord

ACTIONS = {
    "platform_assign": bridge.assign,
    "platform_rehearse": bridge.rehearse,
    "dispatch": action_plan.submit,
    "settle_many": trading.settle_many,
    "launch": launch.operate,
    "reconfirm": operations.reconfirm,
    "vendor": operations.vendor,
    "mark_order": operations.mark_order,
    "followup": operations.followup,
    "work": workflow.create,
    "transition": workflow.transition,
    "route": workflow.route,
    "buy": operations.buy,
    "buy_review": operations.review_purchase,
    "buy_post": operations.place,
    "buy_cancel": operations.cancel_purchase,
    "stop_supply": operations.stop_supply,
    "reschedule": operations.reschedule,
    "checkpoint": operations.checkpoint,
    "receive_return": operations.receive_return,
    "knowledge": operations.knowledge,
    "save": production.save_style,
    "variant": production.add_sku,
    "sample": production.sample,
    "plan": production.plan,
    "plan_many": production.plan_many,
    "receive": production.receive,
    "batch": production.batch_step,
    "inspect": production.inspect,
    "adjust": production.adjust,
    "listing": trading.submit,
    "review": trading.review,
    "posted": trading.posted,
    "cost": trading.fix_cost,
    "order": trading.order,
    "ship": trading.ship,
    "refund": trading.refund,
    "settle": trading.settle,
    "draft": jobs.edit_job,
    "start": jobs.start_job,
    "cancel_job": jobs.cancel,
    "assess": jobs.review_job,
    "commit": imports.commit,
    "member": accounts.manage,
}


def json_result(payload, code=200):
    response = JsonResponse(payload, status=code, json_dumps_params={"ensure_ascii": False})
    response["Cache-Control"] = "private, no-store"
    return response


def csrf_error(request, reason=""):
    return json_result({"error": "登录已变更，请刷新页面再操作。"}, 403)


def handle(private=True):
    def decorate(fn):
        @wraps(fn)
        def wrapped(request, *args, **kwargs):
            try:
                if private:
                    require(request.user.is_authenticated and request.user.is_active, "请先登录。", 401)
                result = fn(request, *args, **kwargs)
                return json_result(result) if isinstance(result, dict) else result
            except Problem as e:
                return json_result({"error": str(e)}, e.status)
            except IntegrityError:
                return json_result({"error": "这条单据可能已处理，请刷新核对。"}, 409)
            except OperationalError:
                return json_result({"error": "本机数据库暂时不可用，请保留原单号并刷新核对。"}, 503)
            except (ValueError, TypeError, RecursionError):
                return json_result({"error": "格式不正确，请核对输入。"}, 400)

        return wrapped

    return decorate


def payload(request):
    if request.content_type == "application/json":
        d = json.loads(request.body)
    elif request.content_type == "multipart/form-data":
        d = json.loads(request.POST.get("payload", "{}"))
    else:
        raise Problem("仅接受 JSON 或文件。")
    require(isinstance(d, dict), "请求格式错误。")
    return d


SHOW_ASSETS = {
    "index.html", "presentation.js", "experience.js", "site.css",
    "factory.webp", "scenes.webp", "model.webp", "rooms.webp", "sheet.webp", "stage.webp", "studio.webp",
}
TRAINING_ASSETS = SHOW_ASSETS | {"workroom.js", "workroom.css"}
TRAINING_PATH = settings.BASE.parent / "local-runtime" / "prototype"


def site_file(directory, filename, private=False):
    path = directory / filename
    if filename not in (TRAINING_ASSETS if private else SHOW_ASSETS) or not path.is_file() or path.is_symlink():
        return HttpResponse(status=404)
    if filename == "index.html" and private:
        html = path.read_text("utf-8").replace('<html lang="zh-CN">', '<html lang="zh-CN" data-training>', 1)
        response = HttpResponse(html)
    elif filename == "index.html":
        # On the local service, sign-in is always same-origin (including a trial
        # port or a LAN host). The static build has no URL to a private host.
        html = path.read_text("utf-8").replace('href="#staff" class="employee"', 'href="/" class="employee"', 1)
        response = HttpResponse(html)
    else:
        response = FileResponse(path.open("rb"))
    response["Cache-Control"] = "private, no-store" if private else (
        "public, max-age=86400" if filename.endswith(".webp") else "no-cache"
    )
    scripts = "'self' 'unsafe-inline'" if private else "'self'"
    response["Content-Security-Policy"] = (
        f"default-src 'none'; script-src {scripts}; style-src 'self' 'unsafe-inline'; "
        "img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; "
        "base-uri 'none'; frame-ancestors 'none'; form-action 'none'; connect-src 'none'"
    )
    return response


@require_GET
def showcase(request, filename="index.html"):
    return site_file(settings.BASE.parent / "docs", filename)


@require_GET
def prototype(request, filename="index.html"):
    # Do not send the simulator HTML or even its JS bundle on an anonymous request.
    if not (request.user.is_authenticated and request.user.is_active):
        response = HttpResponseRedirect("/#prototype") if filename == "index.html" else HttpResponse(status=401)
        response["Cache-Control"] = "private, no-store"
        return response
    return site_file(TRAINING_PATH, filename, private=True)


@require_GET
@ensure_csrf_cookie
def shell(request, filename="index.html"):
    public = {
        "studio": "studio.webp",
        "factory": "factory.webp",
        "stage": "stage.webp",
        "rooms": "rooms.webp",
        "model": "model.webp",
    }
    src = (
        settings.BASE / "ui" / filename
        if filename
        in (
            "index.html",
            "app.js",
            "base.css",
            "icons.js",
            "ledger.js",
            "business.js",
            "workbench.js",
            "flow.js",
            "tools.js",
            "operations.js",
            "launch.js",
            "flow.css",
            "bridge.js",
            "bridge.css",
        )
        else None
    )
    if filename in public:
        src = settings.BASE.parent / "docs" / public[filename]
    if not src or not src.is_file():
        return HttpResponse(status=404)
    response = FileResponse(src.open("rb"))
    response["Cache-Control"] = "max-age=86400" if filename in public else "no-cache"
    response["Content-Security-Policy"] = (
        "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; "
        "style-src 'self' 'unsafe-inline'; object-src 'none'; "
        "base-uri 'self'; frame-ancestors 'none'; form-action 'self'"
    )
    return response


@require_GET
@ensure_csrf_cookie
@handle(False)
def who(request):
    return {
        **accounts.setup_state(request),
        "trial": os.environ.get("MNGATA_TRIAL") == "1",
        "practice": os.environ.get("MNGATA_PRACTICE") == "1",
        "exercises": os.environ.get("MNGATA_TRIAL") == "1",
        "prototype": request.user.is_authenticated and (TRAINING_PATH / "index.html").is_file(),
        "showcase": (settings.BASE.parent / "docs" / "index.html").is_file(),
    }


@require_POST
@handle(False)
def sign(request, mode):
    require(mode in ("setup", "login", "logout"), "未知操作。")
    return accounts.auth(request, payload(request), mode)


@require_GET
@handle()
def workspace(request):
    return state.state(request.user, request.GET)


@require_GET
@handle()
def changes(request):
    return state.marker()


@require_GET
@handle()
def queues(request):
    return state.handoffs()


@require_GET
@handle()
def board(request):
    return workflow.board(request.user, request.GET)


@require_GET
@handle()
def release(request, pk):
    return launch.present(pick(launch.Launch, pk), True)


@require_GET
@handle()
def release_index(request):
    page, info = state.ordered(
        launch.Launch.objects.filter(style=pick(Style, request.GET.get("style"))).order_by("-pk"),
        request.GET.get("p", 1),
        page_size=16,
    )
    return {"rows": [launch.present(l) for l in page], "page": info}


@require_GET
@handle()
def ticket(request, pk):
    return workflow.detail(pk)


@require_GET
@handle()
def versions(request, pk):
    s = pick(Style, pk)
    return {
        "current": production.definition(s),
        "archive": list(
            StyleRecord.objects.filter(style=s)
            .order_by("-revision")
            .values("revision", "created", "archived_by__username", "definition")
        ),
    }


@require_GET
@handle()
def shared(request):
    return network.local_access(request)


@require_GET
@handle()
def catalog(request):
    from .analytics import FILTERS, PERIODS, REPORTS

    payload = {"tasks": ai.catalogue(), "reports": REPORTS, "filters": FILTERS, "periods": PERIODS}
    if request.GET.get("exercises") == "1":
        from .trial import exercises

        payload["exercises"] = exercises()
    return payload


@require_GET
@handle()
def exercise_sheet(request, key):
    from .trial import exercise_sheet as sheet

    return sheet(key)


@require_GET
@handle()
def practice_order(request):
    from .trial import practice_order as preview

    return preview(request.GET.get("draft"))


@require_GET
@handle()
def settlement(request):
    return trading.settlement_queue(request.user, pick(Style, request.GET.get("style")))


@require_GET
@handle()
def acknowledgement(request, key):
    record = RequestLog.objects.filter(actor=request.user, nonce=key).values("created", "reply").first()
    return {"found": bool(record), **(record or {})}


@require_GET
@handle()
def assets(request):
    s = pick(Style, request.GET.get("style"))
    return {"style": s.pk, "rows": list(state.materials(s))}


@require_GET
@handle()
def job_index(request):
    from django.db.models import Q

    s = pick(Style, request.GET.get("style"))
    qs = Job.objects.filter(style=s)
    term = txt(request.GET, "query", "关键词", 100, True)
    if term:
        predicate = (
            Q(label__icontains=term) | Q(creator__username__icontains=term) | Q(instruction__icontains=term)
        )
        if term.isdecimal() and len(term) <= 9:
            predicate |= Q(pk=int(term))
        qs = qs.filter(predicate)
    if request.GET.get("status"):
        qs = qs.filter(status=request.GET["status"])
    if request.GET.get("media"):
        qs = qs.filter(task__in=("photo", "poster", "resize", "crop", "story", "video"))
    rows, info = state.ordered(qs.order_by("-pk"), request.GET.get("p", 1), page_size=20)
    return {
        "rows": list(
            rows.values(
                "id", "label", "revision", "created", "creator__username", "status", "task", "work_id"
            )
        ),
        "page": info,
    }


@require_GET
@handle()
def job(request, pk):
    obj = pick(Job, pk)
    out = Job.objects.filter(pk=obj.pk).values().get()
    if obj.work_id:
        out["work_available"] = workflow.available_for_ai(request.user, obj.style, obj.work_id)
    out["materials"] = list(
        state.materials(obj.style).filter(pk__in=[*obj.files, *obj.result.get("assets", [])])
    )
    if obj.task == action_plan.TASK:
        out["dispatches"] = action_plan.dispatched(obj)
    out["queued_before"] = (
        Job.objects.filter(pk__lt=obj.pk, status__in=("queued", "running")).count()
        if obj.status == "queued"
        else 0
    )
    out["next_job"] = (
        Job.objects.filter(redoes=obj)
        .exclude(status__in=("cancelled", "failed"))
        .order_by("-pk")
        .values_list("pk", flat=True)
        .first()
    )
    return out


@require_GET
@handle()
def job_download(request, pk):
    from .common import num
    from .tabular import csv_bytes

    j = pick(Job, pk, status__in=("done", "accepted", "rejected"))
    tables = j.result.get("tables", [])
    if tables:
        idx = num(request.GET.get("table", 0), "表序", 0, len(tables) - 1)
        a = tables[idx]
        return download(
            csv_bytes([a["columns"], *a["rows"]]), "text/csv", f"{j.style.code}-{a['name']}-{pk}.csv"
        )
    parts = [j.result.get("title") or j.label, j.result.get("body", "")]
    for row in j.result.get("actions", []):
        parts.append(
            f"{row['position']}. {row['name']} · {row['title']} · {row['hours']} 小时\n{row['body']}\n验收　{row['evidence']}"
        )
    return download(
        "\n\n".join(parts).encode("utf-8-sig"), "text/plain", f"{j.style.code}-{j.label}-{pk}.txt"
    )


@require_POST
@handle()
def mutate(request, action):
    d = payload(request)
    if action == "password":
        # Account creation and login preserve spaces. Never normalize the original here.
        old = d.get("old")
        require(isinstance(old, str) and len(old) <= 128 and request.user.check_password(old), "原密码不正确。")
        request.user.set_password(accounts.password(d))
        request.user.save(update_fields=["password"])
        update_session_auth_hash(request, request.user)
        return {"message": "密码已修改。"}
    if action == "read_style":
        return ai.read_style(d, request.FILES.get("file"))
    if action == "network":
        return network.local_access(request, d)
    if action == "connect":
        accounts.admin(request.user)
        require(accounts.local(request), "推理配置仅可在本机修改。", 403)
        return ai.connect(d)
    if action == "preview":
        return imports.preview(request.user, txt(d, "kind", "单据类型"), request.FILES.get("file"))
    require(action in ACTIONS or action in ("upload", "platform_check"), "未知操作。", 404)
    nonce = uuid.UUID(request.headers.get("X-Request-Id", ""))
    h = hashlib.sha256((action + json.dumps(d, sort_keys=True)).encode())
    for f in request.FILES.getlist("file"):
        h.update(f.name.encode())
        for part in f.chunks():
            h.update(part)
        f.seek(0)
    digest = h.hexdigest()
    with transaction.atomic():
        user = accounts.User.objects.get(pk=request.user.pk)
        require(user.is_active, "账号已停用。", 403)
        if action == "member":
            return accounts.manage(user, d)
        previous = RequestLog.objects.filter(actor=user, nonce=nonce).first()
        if previous:
            require(previous.digest == digest, "操作编号重复但内容不同，请先刷新核对。", 409)
            return previous.reply
        if action == "platform_check":
            result = bridge.execute(user, d, request.FILES.getlist("file"))
        elif action == "upload":
            result = files.upload(user, d, request.FILES.getlist("file"))
        else:
            if action == "order" and "practice_order" in d:
                from .trial import reserve_practice_order

                d = reserve_practice_order(d["practice_order"])
            workflow.enforce(user, action, d)
            result = ACTIONS[action](user, d)
            workflow.after(user, action, d, result)
            launch.refresh(user, action, d, result)
            if action == "save" and request.FILES.get("file"):
                files.upload(user, {"style": result["style"]}, request.FILES.getlist("file"))
        result = {"ok": True, **result}
        RequestLog.objects.create(actor=user, nonce=nonce, digest=digest, reply=result)
        return result


@require_GET
@handle()
def platform_index(request):
    return bridge.index(request.GET)


@require_POST
@handle()
def platform_preview(request):
    return bridge.preview(request.user, payload(request), request.FILES.getlist("file"))


@require_GET
@handle()
def platform_run(request, pk):
    return bridge.detail(pk)


@require_GET
@handle()
def platform_export(request, kind):
    from .bridge_export import generate

    return download(*generate(kind, request.GET))


def download(blob, mime, name, inline=False):
    res = HttpResponse(blob, content_type=mime)
    res["Content-Disposition"] = content_disposition_header(not inline, files.clean_name(name))
    res["Cache-Control"] = "private, no-store"
    res["X-Content-Type-Options"] = "nosniff"
    return res


@require_GET
@handle()
def asset(request, pk):
    a = pick(Asset, pk)
    if "thumb" in request.GET and a.mime.startswith("image/"):
        im = files.raw_image(bytes(a.data))
        im.thumbnail((400, 420))
        return download(files.image_bytes(im, "WEBP", quality=80), "image/webp", "thumb.webp", True)
    inline = "download" not in request.GET and a.mime.startswith(("image/", "video/"))
    return download(bytes(a.data), a.mime, a.name, inline)


@require_GET
@handle()
def bundle(request, pk):
    blob, name = export.listing_bundle(pk)
    return download(blob, "application/zip", name)


@require_GET
@handle()
def production_order(request, pk):
    from .workorder import workbook

    content, name = workbook(pk)
    return download(content, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", name)


@require_GET
@handle()
def csv_export(request, kind):
    if kind == "picking":
        from .live_orders import dispatch_sheet

        s = pick(Style, request.GET["style"]) if request.GET.get("style") else None
        return download(
            dispatch_sheet(request.user, s),
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            f"{s.code if s else '全店'}-拣货与出库回执.xlsx",
        )
    if kind == "price_template":
        from .analytics import PRICE_FIELDS
        from .tabular import csv_bytes

        return download(csv_bytes([PRICE_FIELDS]), "text/csv", "渠道实测核价模板.csv")
    if kind == "campaign_template":
        from .campaign import FIELDS
        from .tabular import csv_bytes

        return download(csv_bytes([FIELDS]), "text/csv", "单款投放核算模板.csv")
    if kind == "bill_template":
        from .analytics import BILL_FIELDS
        from .tabular import csv_bytes

        return download(csv_bytes([BILL_FIELDS]), "text/csv", "渠道净收核对模板.csv")
    if kind == "work":
        return download(workflow.export(request.user, request.GET), "text/csv", "跨部门协作.csv")
    if kind == "trial":
        from django.utils import timezone

        from .trial import archive

        accounts.admin(request.user)
        require(os.getenv("MNGATA_TRIAL") == "1", "仅试用库提供演练数据。", 403)
        first = Style.objects.order_by("pk").first()
        today = timezone.localdate(first.created) if first else timezone.localdate()
        return download(archive(today), "application/zip", "服装电商-合成试用数据.zip")
    if "template" in request.GET:
        return download(imports.template(kind), "text/csv", f"聚水潭-{kind}.csv")
    q = request.GET
    s = pick(Style, q["style"]) if q.get("style") and q["style"] != "all" else None
    return download(
        export.ledger(kind, s, *state.period(q)), "text/csv", f"{s.code if s else '全店'}-{kind}.csv"
    )
