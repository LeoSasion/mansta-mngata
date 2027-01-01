"""One background consumer per local application. No business operation is delegated to the model."""

import logging
import subprocess
import threading

import httpx
from django.db import close_old_connections, transaction
from django.utils import timezone

from . import action_plan, ai, analytics, evidence, media, workflow
from .common import (
    Problem,
    day,
    event,
    fen,
    num,
    optional_list,
    pick,
    public_copy,
    require,
    reviewer,
    stale,
    style_for,
    txt,
    yuan,
)
from .files import save_asset
from .models import Asset, Batch, Job, Refund
from .report import snapshot
from .trading import flags, margin

wake = threading.Event()
log = logging.getLogger(__name__)


def start_job(user, d):
    s = style_for(d, True)
    key = txt(d, "task", "任务", 80)
    label, _ = ai.task(key)
    role = ai.catalogue().get(key) if key.startswith("role-") else None
    origin = key if role else None
    if role and role["mode"] in ("R", "M"):
        key = role["target"]
    if not role and d.get("origin"):
        origin = txt(d, "origin", "岗位任务编号", 80)
        role = ai.catalogue().get(origin)
        require(role and role["mode"] in ("B", "R", "M") and role["target"] == key, "岗位与工具不匹配。")
        label = role["name"]
    work, old = evidence.sources(user, s, d, key)
    instruction = txt(d, "instruction", "任务材料", 6000, True)
    ids = [num(v, "文件", 1, 2147483647) for v in optional_list(d, "files", "附件", 8)]
    files = list(Asset.objects.filter(pk__in=ids, style=s).values("mime", "size"))
    require(
        len(files) == len(ids) and sum(i["size"] for i in files) <= 48 * 1024**2,
        "附件不可用、重复或总大小超过 48 MB。",
    )
    require(not any(i["mime"].startswith("video/") for i in files), "请用图片和文档作为输入。")
    opts = d.get("options", {})
    require(isinstance(opts, dict), "请检查输出参数。")
    require(
        Job.objects.filter(status__in=["queued", "running"]).count() < 16,
        "当前有 16 个任务待处理，请稍后再试。",
    )
    if key == "vision":
        require(ai.can_see(), "请在本机处理设置中连接视觉模型。")
        require(len(ids) <= 4, "一次可对比 1 至 4 张样衣图。")
    if key in ("photo", "story", "video", "vision"):
        require(files and all(i["mime"].startswith("image/") for i in files), "请先选择本款商品图片。")
    if key == action_plan.TASK:
        require(
            instruction or files or work or d.get("basis") or d.get("source"),
            "请提供会议决定或选择一份核准文稿或核算结果。",
        )
    if key in ai.NEEDS_DATA or role and role["input"]:
        require(
            instruction or files or (work and not ai.only_material(key)) or d.get("basis"),
            "请填入业务材料或选择对应文件。",
        )
    days = 1 if key == "daily" else 30
    end = None
    if key in ("replenish", "insight") or key.startswith("role-"):
        days = num(d.get("days", 30), "分析天数", 1, 366)
        end = day(d["end"]) if d.get("end") else None
    offline = "drop_ref" in opts
    if offline:
        from .trial import drop_reference

        ref = drop_reference(opts["drop_ref"], key, s, instruction)
        require(
            not any((work, role, files, d.get("basis"), d.get("source"), "exercise" in opts, "review_case" in opts))
            and (not old or old.options.get("drop_ref") == ref),
            "独立首单只能使用本次复盘输入，请勿混用其他批次的附件、核算或协作单。",
        )
    context = (
        {"款号": s.code, "款名": s.name, "版本": s.revision}
        if offline or key in analytics.REPORTS or ai.only_material(key)
        else snapshot(s, days, end)
    )
    options = {}
    if key in analytics.REPORTS:
        options = analytics.prepare(key, d, opts, files)
        # A human order number may repeat across channels or contain multiple lines.
        # Use the linked record, never a substring of its label, as the default scope.
        if work and not options.get("term"):
            allowed = {
                "sale": ("orders", "late_orders"),
                "refund": ("returns",),
                "batch": ("material", "capacity", "quality_report"),
                "buy": ("material",),
            }
            if key in allowed.get(work.subject, ()):
                options["originRecord"] = {work.subject: work.ref}
    elif key in media.PRODUCT_MODES:
        options = media.product_options(key, opts, files)
        if key == "poster":
            public_copy(options["headline"], options["subtitle"])
    elif key == "photo":
        names, _, scale, x, y = media.settings_for(opts)
        require(len(names) * len(ids) <= 12, "单次最多生成 12 张商品图。")
        options = {"rooms": names, "ratio": opts["ratio"], "scale": scale, "x": x, "y": y}
    elif key == "video":
        public_copy(instruction)
        captions = instruction.splitlines()
        require(
            len(captions) == len(files) and all(0 < len(c.strip()) <= 32 for c in captions),
            "请为每张图片填写一行字幕，每行 1 至 32 字。",
        )
        options = {"seconds": num(opts.get("seconds", 3), "每张停留秒数", 2, 8)}
    elif key == "price":
        price = fen(opts.get("price"), "活动到手价", True)
        fee = int(num(opts.get("fee"), "费率", 0, 100, 2) * 100)
        shipping = fen(opts.get("shipping"), "单件运费")
        left, basis = margin(s, price, fee, shipping)
        context["程序核价"] = {
            "活动价元": yuan(price),
            "成本口径元": yuan(basis),
            "渠道费率": yuan(fee) + "%",
            "运费元": yuan(shipping),
            "单件贡献元": yuan(left),
            "结论": "可提请核价" if s.floor > 0 and s.floor <= price <= s.price and left >= 0 else "阻止提交",
        }
        options = {k: str(opts[k]) for k in ("price", "fee", "shipping")}
    elif key == "claims":
        context["文案待核实词"] = flags(instruction)
    elif key == "quality" or key.startswith("role-17-"):
        context["售后与实物批次"] = list(
            Refund.objects.filter(sale__sku__style=s, state="settled")
            .order_by("-pk")
            .values("sale__batch__number", "reason", "qty")[:15]
        )
        context["近期批次"] = list(
            Batch.objects.filter(sku__style=s)
            .order_by("-pk")
            .values("number", "qty", "first_good", "good", "rework", "scrap", "state", "note")[:6]
        )
    if key in media.PRODUCT_MODES or key in ("photo", "video"):
        context = ai.public_context(context)
    elif offline:
        context = {"款号": s.code, "独立合成首单": ref}
        options["drop_ref"] = ref
    elif key not in analytics.REPORTS:
        if key == "vision":
            context = ai.public_context(context)
        context = evidence.enrich(context, s, key, instruction, work, old, d.get("basis"))
        if d.get("basis"):
            options["basis"] = int(d["basis"])
    if key == action_plan.TASK and not offline:
        context.update(action_plan.prepare(s, d.get("source")))
        if d.get("source"):
            options["source"] = int(d["source"])
    if role:
        options.update(origin=origin, department=role["department"])
    if "review_case" in opts:
        from .trial import review_reference

        require(not role and "exercise" not in opts, "复核来源不应混用岗位样本。")
        options["review_case"] = review_reference(opts["review_case"], key, s)
    if "exercise" in opts:
        from .trial import validate_exercise

        options["exercise"] = validate_exercise(opts["exercise"], origin, s)
    if work:
        options.update(work=work.pk, workTitle=work.title)
    if old:
        options["redoes"] = old.pk
    job = Job.objects.create(
        style=s,
        revision=s.revision,
        task=key,
        work=work,
        redoes=old,
        progress="等待本机处理",
        label=label,
        context=context,
        instruction=instruction,
        options=options,
        creator=user,
        files=ids,
    )
    event(user, s, "创建任务", f"{job.label} · #{job.pk}", job.pk)
    if work:
        workflow.log(user, work, "提交本机任务", job.label, job=job)
        workflow.touch(work)
    transaction.on_commit(wake.set)
    return {"job": job.pk, "message": f"{label}已排队，可切换到其他工作。"}


def review_job(user, d):
    reviewer(user)
    j = pick(Job, d.get("id"))
    stale(j.status == "done" and j.result.get("edit_version", 0) == d.get("edit_version", 0))
    if d.get("approve") is True:
        require(j.style.revision == j.revision, "款式已修订，请按新版重新生成。", 409)
    j.review = txt(d, "note", "复核意见", 1000)
    j.status = "accepted" if d.get("approve") is True else "rejected"
    j.save(update_fields=["review", "status", "updated"])
    event(
        user, j.style, "采纳成果" if j.status == "accepted" else "退回成果", f"{j.label} · {j.review}", j.pk
    )
    return {}


def execute(job):
    mapping = Asset.objects.filter(style=job.style, pk__in=job.files).in_bulk()
    files = [mapping[i] for i in job.files]
    outputs = []

    def progress(msg):
        require(
            Job.objects.filter(pk=job.pk, status="running").update(progress=msg, updated=timezone.now()),
            "任务已停止。",
            409,
        )

    if job.task == action_plan.TASK:
        result = action_plan.generate(job, files, progress)
        engine = ai.model()
    elif job.task in analytics.REPORTS:
        progress("核对原始记录和明细")
        result = analytics.run(job, files)
        engine = "本机核算"
    elif job.task in media.PRODUCT_MODES:
        progress("正在排版和导出")
        outputs = media.product_views(files, job.task, job.options)
        result = {
            "title": f"已导出 {len(outputs)} 张{media.PRODUCT_MODES[job.task]}",
            "body": "请核对构图、清晰度与文字后选入上架包。",
        }
        engine = "Pillow"
    elif job.task == "photo":
        progress("提取主体，合成背景")
        outputs, geometry = media.composites(files, job.options)
        result = {
            "geometry": geometry,
            "title": f"已生成 {len(outputs)} 张商品图",
            "body": "请核对边缘、颜色和构图后选入上架包。",
        }
        engine = "BiRefNet Lite / Pillow"
    elif job.task == "video":
        progress("合成字幕，编码视频")
        outputs = [media.short_video(files, job.instruction.splitlines(), job.style, job.options["seconds"])]
        result = {"title": "已导出静音竖屏短片", "body": job.instruction}
        engine = "FFmpeg / H.264"
    else:
        result = ai.generate(job, files, progress)
        engine = ai.model()
    with transaction.atomic():
        current = Job.objects.get(id=job.pk)
        if current.status != "running":
            return
        result["assets"] = [
            save_asset(
                job.creator, job.style, name, mime, kind, blob, f"任务 #{job.pk}", job.revision, job=job
            ).pk
            for name, mime, kind, blob in outputs
        ]
        current.result = result
        current.engine = engine
        current.status = "done"
        current.progress = "已完成"
        current.save()
        workflow.ai_ready(job.creator, current)
        event(job.creator, job.style, "任务完成", f"{job.label} · #{job.pk} · {engine}", job.pk)


def run_next():
    with transaction.atomic():
        job = Job.objects.filter(status="queued").order_by("pk").first()
        if job is None:
            return False
        job.status = "running"
        job.progress = "正在读取资料"
        job.save(update_fields=["status", "progress", "updated"])
    try:
        execute(job)
    except Exception as e:
        if isinstance(e, Problem):
            message = str(e)
        elif isinstance(e, (subprocess.TimeoutExpired, httpx.TimeoutException)):
            message = "本机处理超时，未生成结果。请精简输入并重试。"
        elif isinstance(e, httpx.HTTPError):
            message = "无法连接本机 LM Studio，检查 1234 端口。"
        else:
            message = "处理失败，请核对文件与本机服务。"
            log.error("Job %s failed (%s)", job.pk, type(e).__name__)
        with transaction.atomic():
            if Job.objects.filter(pk=job.pk, status="running").update(
                status="failed", progress="处理失败", result={"error": message}, updated=timezone.now()
            ):
                event(job.creator, job.style, "任务失败", f"{job.label} · #{job.pk} · {message}", job.pk)
    return True


def worker():
    while True:
        wake.clear()
        close_old_connections()
        try:
            if run_next():
                continue
        except Exception as e:
            log.error("Job queue (%s)", type(e).__name__)
        finally:
            close_old_connections()
        wake.wait(8)


def start_worker():
    Job.objects.filter(status="running").update(
        status="failed", updated=timezone.now(), result={"error": "上次服务中断，请核对后重试。"}
    )
    threading.Thread(name="mngata-local", target=worker, daemon=True).start()


def edit_job(user, d):
    job = pick(Job, d.get("id"))
    stale(job.status == "done" and job.result.get("edit_version", 0) == d.get("edit_version", 0))
    require(job.creator_id == user.pk or user.is_staff, "请由创建人或复核人编辑。", 403)
    require(job.task != action_plan.TASK, "请在确认派单时修改具体任务。")
    require(
        job.task not in ("photo", "video")
        and job.task not in media.PRODUCT_MODES
        and job.task not in analytics.REPORTS,
        "媒体和原始核算请重新生成。",
    )
    title = txt(d, "title", "标题", 120, True)
    body = txt(d, "body", "正文", 12000)
    captions = txt(d, "captions", "字幕", 700, True).splitlines() if job.task == "story" else []
    if captions:
        require(
            len(captions) == len(job.files) and all(0 < len(x.strip()) <= 32 for x in captions),
            "字幕必须与画面一一对应，每行最多 32 个字。",
        )
    if ai.public_task(job.task) and job.task != "claims":
        public_copy(title, body, *captions)
    if job.task in ai.PROMOTION:
        require(
            not ai.ACTIVATION.search(title + body), "本任务是营销草稿，不应宣称活动已开始或可以领取优惠。"
        )
    result = job.result
    result.setdefault("original", {k: result.get(k) for k in ("title", "body", "captions")})
    result.update(
        title=title,
        body=body,
        captions=captions,
        editor=user.username,
        edit_version=result.get("edit_version", 0) + 1,
    )
    job.save(update_fields=["result", "updated"])
    event(
        user, job.style, "修订成果", f"{job.label} · #{job.pk} · 第 {result['edit_version']} 次修订", job.pk
    )
    return {"job": job.pk, "message": "修订已保存，保留 AI 原稿。"}


def cancel(user, d):
    job = pick(Job, d.get("id"))
    require(user.pk == job.creator_id or user.is_staff, "仅创建者或复核人能停止任务。", 403)
    stale(job.status in ("queued", "running"))
    job.status = "cancelled"
    job.progress = "已取消"
    job.result = {"error": "已取消，不再保留处理结果。"}
    job.save(update_fields=["status", "progress", "result", "updated"])
    event(user, job.style, "取消任务", f"#{job.pk} · {job.label}", job.pk)
    if job.work_id:
        workflow.log(user, job.work, "取消本机任务", job.label, job=job)
    return {"message": "任务已取消，正在执行的本机计算将在当前阶段结束后释放。"}
