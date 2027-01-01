"""Business data tools. Keep every number inspectable and linked to the source record."""

import math
from collections import Counter, defaultdict
from datetime import date, timedelta
from decimal import Decimal

from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from . import tabular
from .common import Problem, day, fen, num, require, txt, yuan
from .models import Asset, Batch, Event, Job, Listing, Refund, Sale, StyleRecord, Work
from .production import definition
from .report import report
from .trading import margin

REPORTS = {
    "orders": "订单查询",
    "late_orders": "待发货超时",
    "stock_review": "分码库存预警",
    "material": "物料与采购核对",
    "capacity": "工厂负荷",
    "schedule": "插单与外协试算",
    "price_watch": "渠道价格巡查",
    "channel": "经营贡献",
    "target": "目标偏差",
    "quality_report": "质检记录追溯",
    "returns": "售后核验",
    "versions": "版本影响",
    "backlog": "交接异常",
    "journal": "操作回查",
    "assets": "素材用量",
    "reconcile": "账单对账",
    "campaign": "投放效果核算",
    "duplicates": "表格查重",
    "color_check": "图像取色比对",
    "visual_check": "素材规格检查",
}
SHEETS = ("reconcile", "duplicates", "campaign")
PICTURES = ("color_check", "visual_check")
PERIODS = ("campaign", "stock_review", "channel", "target", "journal", "reconcile")
FILTERS = (
    "orders",
    "late_orders",
    "returns",
    "quality_report",
    "material",
    "capacity",
    "price_watch",
    "backlog",
    "journal",
)
REPORT_TASKS = {k: (v, "按原始单据核算。") for k, v in REPORTS.items()}
NAMES = {
    "shipped": "已发货",
    "cancelled": "已取消",
    "reserved": "待发货",
    "settled": "已实退",
    "rejected": "已退回",
    "approved": "待发布",
    "pending": "待复核",
    "received": "已收料",
    "ordered": "在途",
    "purchase": "备料",
    "ready": "待首件",
    "making": "生产中",
    "inspection": "送检",
    "rework": "返修",
    "closed": "已完工",
    "short": "余量已终止",
    "expired": "已失效",
    "posted": "已发布",
    "open": "待认领",
    "working": "处理中",
    "returned": "退回",
    "review": "待验收",
    "hold": "已挂起",
    "done": "完成",
    "void": "取消",
}
LIMIT = 5000


def prepare(key, d, opts, files):
    options = {}
    if key in PERIODS:
        options["days"] = num(d.get("days", 30), "统计天数", 1, 366)
        options["end"] = (day(d["end"]) if d.get("end") else timezone.localdate()).isoformat()
    if key in FILTERS:
        options["term"] = txt(opts, "term", "查询条件", 100, True)
    if key in SHEETS or (key == "price_watch" and files):
        require(
            len(files) == 1
            and files[0]["mime"]
            in (
                "text/csv",
                "application/vnd.ms-excel",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            ),
            "请选择一份 CSV 或 Excel 表。",
        )
        if key == "campaign":
            from .campaign import settings

            options.update(settings(opts, d.get("task") if d.get("task") != "campaign" else d.get("origin")))
        if key == "duplicates":
            options["field"] = txt(opts, "field", "用于查重的列名", 120)
    elif key in PICTURES:
        require(files and all(f["mime"].startswith("image/") for f in files), "请选取本款图片。")
        if key == "color_check":
            require(len(files) == 2, "按顺序选择标准图和待检图。")
            for k in ("x1", "y1", "x2", "y2"):
                options[k] = num(opts.get(k, 50), "取样点百分比", 0, 100)
    else:
        require(not files, "此工具直接读取本款账本，请移除无关附件。")
    if key == "target":
        options["target"] = fen(opts.get("target"), "目标净销额", True)
        options["plan"] = num(opts.get("plan", 0) or 0, "目标件数", 0, 9999999)
    if key == "schedule":
        options["vendor"] = txt(opts, "vendor", "工厂", 100)
        options["capacity"] = num(opts.get("capacity"), "可用日产能", 1, 1000000)
        options["add"] = num(opts.get("add"), "新增急单数量", 1, 1000000)
        options["outsource"] = num(opts.get("outsource", 0) or 0, "急单外协数量", 0, options["add"])
        today = timezone.localdate()
        if options["outsource"]:
            delivery = day(opts.get("delivery"), "外协到货日", future=True)
            require(delivery >= today, "外协到货日不能早于今天。")
            options["delivery"] = delivery.isoformat()
    return options


def at(v):
    return timezone.localtime(v).strftime("%Y-%m-%d %H:%M") if v else "—"


def fmt(n):
    return yuan(n) if n is not None else "成本未齐"


def pct(n, d):
    return f"{n * 100 / d:.1f}%" if d else "—"


def data_table(title, labels, raw):
    rows, refs = [], []
    for ref, row in raw:
        require(len(rows) < LIMIT, f"匹配记录超过 {LIMIT} 行，请缩短期间或按单号筛选。")
        require(len(labels) == len(row), "结果列与内容不匹配。")
        refs.append(ref)
        rows.append(
            [x if isinstance(x, (str, int, float)) else str(x) if x is not None else "—" for x in row]
        )
    return {"name": title, "columns": labels, "rows": rows, "refs": refs}


def output(key, brief, *tables):
    return {
        "title": REPORTS[key],
        "body": brief,
        "tables": tables,
        "basis": "本机核算 · " + at(timezone.now()),
    }


def match(term, *vals):
    return not term or any(term.casefold() in str(v).casefold() for v in vals if v is not None)


def order_list(s, key, term, sale_id=None):
    now = timezone.now()
    records = Sale.objects.filter(sku__style=s).select_related("sku", "batch").order_by("-day", "-pk")
    if sale_id:
        records = records.filter(pk=sale_id)
    if key == "late_orders":
        records = records.filter(state="reserved", created__lt=now - timedelta(hours=24))
    if term:
        records = records.filter(
            Q(ref__icontains=term)
            | Q(channel__icontains=term)
            | Q(sku__code__icontains=term)
            | Q(line__icontains=term)
            | Q(fulfillment__icontains=term)
        )
    rows = []
    for o in records[: LIMIT + 1]:
        age = int((now - o.created).total_seconds() // 3600) if o.state == "reserved" else "—"
        rows.append(
            (
                ["sale", o.pk],
                [
                    o.ref,
                    o.line,
                    o.channel,
                    o.sku.code,
                    o.day,
                    o.qty,
                    NAMES.get(o.state, o.state),
                    age,
                    yuan(o.amount),
                    fmt(o.cost),
                    o.fulfillment or "—",
                    o.batch.number if o.batch else "—",
                ],
            )
        )
    return output(
        key,
        f"匹配 {len(rows)} 行。待发时长按本机建单时间计算，历史导入单不进入待发队列。所有金额单位为元。",
        data_table(
            "销售明细",
            [
                "订单号",
                "明细",
                "渠道",
                "SKU",
                "下单日",
                "件数",
                "状态",
                "待发时长（时）",
                "实收",
                "销售成本",
                "发货凭证",
                "批次",
            ],
            rows,
        ),
    )


def return_list(s, key, term, refund_id=None):
    counts = Counter()
    rows = []
    qs = Refund.objects.filter(sale__sku__style=s).select_related("sale__sku", "sale__batch").order_by("-pk")
    if refund_id:
        qs = qs.filter(pk=refund_id)
    for r in qs.iterator():
        o = r.sale
        proof = r.inspection.get("proof", "")
        if not match(
            term, r.ref, o.ref, o.sku.code, proof, r.reason, r.receipt, o.batch.number if o.batch else ""
        ):
            continue
        if r.state == "settled":
            counts[r.reason] += 1
        status = NAMES.get(r.state, r.state)
        if r.state == "pending":
            status = "待验货" if r.qty and not proof else "待财务复核"
        rows.append(
            (
                ["refund", r.pk],
                [
                    r.ref,
                    o.ref,
                    o.sku.code,
                    o.batch.number if o.batch else "—",
                    status,
                    r.qty,
                    r.inspection.get("good", "—"),
                    r.reinstate,
                    yuan(r.amount),
                    proof or "—",
                    r.reason,
                    r.receipt or "—",
                ],
            )
        )
        require(len(rows) <= LIMIT, "售后明细过多，请输入关键字。")
    return output(
        key,
        f"匹配 {len(rows)} 笔，已实退 {sum(counts.values())} 笔。仅核验本机登记的收货凭证与实退状态，未向支付平台发起退款。",
        data_table(
            "逐笔核验",
            [
                "售后单",
                "订单",
                "SKU",
                "批次",
                "状态",
                "申请件数",
                "验货良品",
                "已回库",
                "金额（元）",
                "仓库凭证",
                "原因",
                "处理记录",
            ],
            rows,
        ),
        data_table("实退原因", ["原因原文", "笔数"], [(None, list(r)) for r in counts.most_common()]),
    )


def by_sku_or_channel(s, key, opt):
    r = report(s, date.fromisoformat(opt["end"]), opt["days"])
    t = r["total"]
    period = r["from"] + " 至 " + r["to"]
    if key == "stock_review":
        return output(
            key,
            f"{period}。按净销量测算补单 {t['suggest']} 件。可售及在制为查询时点的实时数，按交期 {s.lead_days} 天和安全期 {s.safety_days} 天扣减。",
            data_table(
                "补单依据",
                [
                    "SKU",
                    "颜色",
                    "尺码",
                    "发货",
                    "退货",
                    "实物",
                    "锁定",
                    "可售",
                    "在制",
                    "可售天数",
                    "建议补单",
                ],
                [
                    (
                        None,
                        [
                            r["code"],
                            r["color"],
                            r["size"],
                            r["sold"],
                            r["returned"],
                            r["stock"],
                            r["reserved"],
                            r["available"],
                            r["incoming"],
                            r["cover"],
                            r["suggest"],
                        ],
                    )
                    for r in r["skus"]
                ],
            ),
        )
    details = data_table(
        "渠道贡献",
        [
            "渠道",
            "订单数",
            "已发",
            "退件",
            "销售额",
            "实退",
            "净销售额",
            "费用",
            "贡献",
            "估算行",
            "缺成本行",
        ],
        [
            (
                None,
                [
                    x.get("channel", "合计"),
                    x["orders"],
                    x["sold"],
                    x["returned"],
                    yuan(x["amount"]),
                    yuan(x["refund"]),
                    yuan(x["net"]),
                    yuan(x["fees"]),
                    fmt(x["contribution"]),
                    x["estimated"],
                    x["missing"],
                ],
            )
            for x in [t] + r["channels"]
        ],
    )
    note = f"{period}。按已发货订单的下单日和售后的实退日统计。金额单位为元。仅含本机已登记费用，单据贡献不代表会计利润。"
    if key == "target":
        goals = [("净销售额（元）", opt["target"], t["net"], yuan)]
        if opt["plan"]:
            goals.append(("净销量（件）", opt["plan"], t["sold"] - t["returned"], int))
        targets = data_table(
            "所选区间",
            ["指标", "目标", "实际", "差额", "达成率"],
            [
                (None, [label, fn(plan), fn(real), fn(real - plan), pct(real, plan)])
                for label, plan, real, fn in goals
            ],
        )
        return output(key, note + " 请确认起止日期和目标覆盖相同期间。", targets, details)
    return output(key, note, details)


def production_tables(s, key, term, opt):
    qs = (
        Batch.objects.filter(sku__style=s)
        .select_related("sku")
        .exclude(state="cancelled")
        .order_by("deadline", "pk")
    )
    origin = opt.get("originRecord", {})
    if batch_id := origin.get("batch"):
        qs = qs.filter(pk=batch_id)
    if purchase_id := origin.get("buy"):
        qs = qs.filter(purchases__pk=purchase_id)
    if key == "schedule":
        return schedule(s, key, opt)
    today = timezone.localdate()
    rows = []
    extra = []
    if key == "material":
        for b in qs.prefetch_related("purchases"):
            orders = list(b.purchases.all().order_by("-pk"))
            for i, m in enumerate(b.materials):
                ps = [p for p in orders if p.position == i]
                if purchase_id and not any(p.pk == purchase_id for p in ps):
                    continue
                if not match(
                    term,
                    b.number,
                    b.sku.code,
                    b.vendor,
                    m["name"],
                    *(p.supplier + " " + p.number for p in ps),
                ):
                    continue
                need = Decimal(m["need"])
                have = Decimal(m["received"])
                cur = next((p for p in ps if p.state in ("pending", "approved", "ordered")), None)
                due = cur.deadline if cur else b.deadline
                status = (
                    "齐套" if need == have else "逾期" if due < today else NAMES[cur.state] if cur else "缺料"
                )
                rows.append(
                    (
                        ["batch", b.pk],
                        [
                            b.number,
                            m["name"],
                            m["unit"],
                            need,
                            have,
                            need - have,
                            due,
                            status,
                            yuan(m["spent"]),
                            yuan(m["spent"] / have) if have else "—",
                        ],
                    )
                )
                for p in ps:
                    if purchase_id and p.pk != purchase_id:
                        continue
                    extra.append(
                        (
                            ["buy", p.pk],
                            [
                                p.number,
                                b.number,
                                p.supplier,
                                m["name"],
                                p.quantity,
                                yuan(p.amount),
                                yuan(p.amount / p.quantity),
                                p.deadline,
                                NAMES.get(p.state, p.state),
                                p.evidence or "—",
                                p.closure.get("proof", "—"),
                            ],
                        )
                    )
        return output(
            key,
            "材料按下达生产时的单耗和损耗计算，已签收成本按实际登记。金额单位为元。",
            data_table(
                "批次需求",
                ["批次", "物料", "单位", "需用", "已收", "缺口", "期限", "状态", "已收成本", "实收均价"],
                rows,
            ),
            data_table(
                "采购凭据",
                [
                    "单号",
                    "批次",
                    "供应商",
                    "物料",
                    "数量",
                    "金额",
                    "单价",
                    "交期",
                    "状态",
                    "回执",
                    "余量终止凭证",
                ],
                extra,
            ),
        )
    if key == "capacity":
        loads = defaultdict(lambda: [0, 0, 0, 0])
        for b in qs.exclude(state="closed"):
            if not match(term, b.number, b.vendor, b.sku.code):
                continue
            left = b.qty - b.good - b.scrap
            state = "巡检暂停" if b.quality_hold else NAMES.get(b.state, b.state)
            x = loads[b.vendor]
            x[0] += 1
            x[1] += left
            x[2] += left if b.deadline < today else 0
            x[3] += b.rework
            rows.append(
                (
                    ["batch", b.pk],
                    [b.number, b.sku.code, b.vendor, b.qty, b.reported, left, b.deadline, state],
                )
            )
        return output(
            key,
            "仅统计本款未关闭批次。未交件数包括待检及返修，未把报工当成入库。",
            data_table(
                "工厂负荷",
                ["工厂", "批次", "未交", "逾期未交", "返修"],
                [(None, [k, *v]) for k, v in loads.items()],
            ),
            data_table("在制批次", ["批次", "SKU", "工厂", "投产", "报工", "未交", "交期", "环节"], rows),
        )
    for b in qs.prefetch_related("checks"):
        if not match(term, b.number, b.sku.code, b.vendor, b.note):
            continue
        pats = [p for p in b.checks.all() if p.kind in ("patrol", "stop")]
        rows.append(
            (
                ["batch", b.pk],
                [
                    b.number,
                    b.sku.code,
                    b.qty,
                    sum(c.count for c in pats),
                    sum(c.defects for c in pats),
                    pct(b.first_good, b.qty) if b.state in ("rework", "closed") else "未终检",
                    b.good,
                    b.rework,
                    b.scrap,
                    "暂停" if b.quality_hold else NAMES.get(b.state, b.state),
                    b.note,
                ],
            )
        )
    for r in Refund.objects.filter(sale__batch__sku__style=s).select_related("sale__batch", "sale__sku"):
        if batch_id and r.sale.batch_id != batch_id:
            continue
        if match(term, r.sale.batch.number, r.sale.sku.code, r.sale.batch.vendor, r.reason):
            extra.append(
                (["refund", r.pk], [r.sale.batch.number, r.ref, NAMES.get(r.state, r.state), r.qty, r.reason])
            )
    return output(
        key,
        "抽查数为历次抽查之和，可能重复抽到同一件。首检合格率仅取首轮终检。只有发货时明确关联的批次才纳入售后追溯。",
        data_table(
            "批次质检",
            [
                "批次",
                "SKU",
                "投产",
                "巡检",
                "发现缺陷",
                "首检合格率",
                "合格",
                "返修",
                "报废",
                "状态",
                "处理记录",
            ],
            rows,
        ),
        data_table("已关联售后", ["批次", "售后单", "状态", "件数", "原因"], extra),
    )


def schedule(s, key, opt):
    # Shared capacity for a factory includes other styles. Current queue is sorted by promise date.
    qs = (
        Batch.objects.filter(vendor=opt["vendor"])
        .exclude(state__in=("cancelled", "closed"))
        .select_related("sku")
        .order_by("deadline", "pk")
    )
    today = timezone.localdate()
    capacity = opt["capacity"]
    add = opt["add"] - opt["outsource"]

    def finish(n):
        return today + timedelta(days=max(0, math.ceil(n / capacity) - 1))

    before = 0
    earliest = finish(add)
    if opt["outsource"]:
        earliest = max(earliest, date.fromisoformat(opt["delivery"]))
    rows = []
    for b in qs:
        count = b.qty - b.good - b.scrap
        before += count
        require(before + add <= capacity * 3650, "排程超过十年，请核对产能、投产数量和在制批次。")
        date0 = finish(before)
        date1 = finish(before + add)
        rows.append(
            (
                ["batch", b.pk] if b.sku.style_id == s.pk else None,
                [
                    b.number,
                    b.sku.code,
                    count,
                    b.deadline,
                    date0,
                    date1,
                    (date1 - date0).days,
                    max((date1 - b.deadline).days, 0),
                    "暂停" if b.quality_hold else NAMES.get(b.state, b.state),
                ],
            )
        )
    return output(
        key,
        f"急单 {opt['add']} 件，本厂 {add} 件，外协 {opt['outsource']} 件，估计最早齐套日 {earliest}。未修改生产计划。按同厂所有款式未交量、日产 {capacity} 件、今天起连续生产和急单优先估算。未计入停工、缺料、换线及节假日。",
        data_table(
            "同厂在制影响",
            ["批次", "SKU", "未交", "原承诺", "原预计", "插单后", "推迟天数", "预计逾期天数", "当前阶段"],
            rows,
        ),
    )


def control_tables(s, key, term, opt):
    rows = []
    if key == "price_watch":
        for q in Listing.objects.filter(style=s).order_by("-pk"):
            if not match(term, q.channel, q.title, q.reference):
                continue
            left, cost = margin(s, q.price, q.fee_bp, q.shipping)
            flag = []
            if q.revision != s.revision:
                flag.append("旧版")
            if q.price < s.floor:
                flag.append("低于底价")
            if q.price > s.price:
                flag.append("高于吊牌")
            if left < 0:
                flag.append("负贡献")
            if q.state not in ("approved", "posted"):
                flag.append("非有效发布稿")
            rows.append(
                (
                    ["listing", q.pk],
                    [
                        q.channel,
                        q.revision,
                        NAMES.get(q.state, q.state),
                        yuan(q.price),
                        yuan(s.floor),
                        yuan(cost),
                        yuan(q.shipping),
                        yuan(q.fee_bp) + "%",
                        yuan(left),
                        "、".join(flag) or "未见价格异常",
                    ],
                )
            )
        return output(
            key,
            "重算本机已登记渠道价格与当前成本。金额单位为元。实时店铺价格仍需平台回查。",
            data_table(
                "上架包",
                ["渠道", "版本", "状态", "活动价", "底价", "成本", "运费", "费率", "单件贡献", "提示"],
                rows,
            ),
        )
    if key == "versions":
        for x in [definition(s)] + list(
            StyleRecord.objects.filter(style=s).order_by("-revision").values_list("definition", flat=True)
        ):
            rows.append(
                (
                    None,
                    [
                        x["revision"],
                        x["name"],
                        len(x["variants"]),
                        len(x["materials"]),
                        yuan(x["cost"]),
                        yuan(x["floor"]),
                        x["spec"][:350],
                    ],
                )
            )
        history = [
            (["listing", l.pk], [l.channel, l.revision, NAMES.get(l.state, l.state), l.title, l.reference])
            for l in Listing.objects.filter(style=s).exclude(revision=s.revision)
        ]
        old = [
            (["batch", b.pk], [b.number, b.revision, b.sku.code, b.qty, b.good, NAMES.get(b.state, b.state)])
            for b in Batch.objects.filter(sku__style=s).exclude(revision=s.revision).select_related("sku")
        ]
        return output(
            key,
            "核对历史版本与旧渠道资料。旧版外部页面需人工核实更新。",
            data_table("样衣版本", ["版本", "款名", "色码数", "物料数", "计划成本", "底价", "规格"], rows),
            data_table("旧版渠道", ["店铺", "版本", "状态", "标题", "回执"], history),
            data_table("历史批次", ["批次", "版本", "SKU", "投产", "合格", "状态"], old),
        )
    if key == "assets":
        groups = defaultdict(lambda: [0, 0])
        for a in Asset.objects.filter(style=s).values("kind", "size"):
            groups[a["kind"]][0] += 1
            groups[a["kind"]][1] += a["size"]
        used = sum(x[1] for x in groups.values())
        tasks = Job.objects.filter(style=s).exclude(status__in=("queued", "running")).order_by("-pk")[:100]
        return output(
            key,
            f"本款素材共 {used / 1024**2:.2f} MB。时长为从创建至最后更新，含等待与人工复核，不能作为 GPU 耗时。",
            data_table("文件占用", ["种类", "文件数", "字节"], [(None, [t, *v]) for t, v in groups.items()]),
            data_table(
                "近期任务",
                ["编号", "任务", "引擎", "交付文件", "记录跨度（秒）"],
                [
                    (
                        ["job", j.pk],
                        [
                            j.pk,
                            j.label,
                            j.engine,
                            len(j.result.get("assets", [])),
                            round((j.updated - j.created).total_seconds(), 1),
                        ],
                    )
                    for j in tasks
                ],
            ),
        )
    if key == "backlog":
        from .workflow import CLOSED, DEPARTMENTS

        now = timezone.now()
        for w in Work.objects.filter(style=s).select_related("owner").order_by("-pk"):
            person = w.owner.username if w.owner_id else "待认领"
            if not match(term, person, w.title, w.body, w.pk, w.outcome):
                continue
            rows.append(
                (
                    ["work", w.pk],
                    [
                        w.pk,
                        DEPARTMENTS[w.department],
                        w.title,
                        person,
                        NAMES[w.state],
                        at(w.due),
                        "逾期" if w.state not in CLOSED and w.due < now else "—",
                        w.outcome,
                    ],
                )
            )
        return output(
            key,
            "按本款协作单核对在办与归档记录，逾期按未完成任务的截止时间计算。",
            data_table(
                "流转核对", ["协作号", "部门", "任务", "负责人", "状态", "截止", "异常", "处理结果"], rows
            ),
        )
    end = date.fromisoformat(opt["end"])
    qs = (
        Event.objects.filter(style=s, created__date__range=[end - timedelta(days=opt["days"] - 1), end])
        .select_related("actor")
        .order_by("-pk")
    )
    if term:
        qs = qs.filter(
            Q(actor__username__icontains=term)
            | Q(action__icontains=term)
            | Q(subject__icontains=term)
            | Q(note__icontains=term)
        )
    return output(
        key,
        "按本款实际写入记录回查。没有平台回执时不可据此推断外部办理成功。",
        data_table(
            "本机记录",
            ["时间", "操作人", "动作", "单据", "说明"],
            [(None, [at(x.created), x.actor.username, x.action, x.subject, x.note]) for x in qs[: LIMIT + 1]],
        ),
    )


PRICE_FIELDS = [
    "核价日期",
    "款号",
    "渠道",
    "链接或编号",
    "买家到手价",
    "商家单件应收",
    "单件渠道费用",
    "单件运费",
]


def observed_prices(s, source, col, term):
    """Keep customer price separate from merchant revenue, especially on subsidised orders."""
    _, basis = margin(s, 0, 0, 0)
    latest = {}
    for item in Listing.objects.filter(style=s, state="posted", revision=s.revision).order_by("-pk"):
        latest.setdefault(item.channel, item)
    pos = [col(k) for k in PRICE_FIELDS]
    raw = []
    seen = set()
    for i, values in enumerate(source, 2):
        date_text, code, channel, reference, *nums = [
            values[k].strip() if k < len(values) else "" for k in pos
        ]
        require(code == s.code, f"第 {i} 行款号不一致，请仅保留本款数据。")
        when = day(date_text, f"第 {i} 行日期").isoformat()
        require(
            channel and reference and len(reference) <= 300 and len(channel) <= 100,
            f"请核对第 {i} 行渠道和链接或编号。",
        )
        stamp = (when, channel, reference)
        require(stamp not in seen, f"第 {i} 行同日同渠道编号重复。请用活动编号区分。")
        seen.add(stamp)
        price, gross, fees, shipping = [
            fen(v, f"第 {i} 行{PRICE_FIELDS[n + 4]}", n == 0) for n, v in enumerate(nums)
        ]
        if not match(term, channel, reference):
            continue
        left = gross - fees - shipping - basis
        current = latest.get(channel)
        flags = []
        if not s.approved or not s.floor:
            flags.append("待核底价")
        elif price < s.floor:
            flags.append("低于底价")
        if price > s.price:
            flags.append("高于吊牌")
        if left < 0:
            flags.append("负贡献")
        if not current:
            flags.append("无本版发布记录")
        elif price != current.price:
            flags.append("与发布价不同")
        raw.append(
            (
                ["listing", current.pk] if current else None,
                [
                    ("、".join(flags) or "未见价格异常"),
                    channel,
                    reference,
                    when,
                    yuan(price),
                    yuan(s.floor) if s.floor else "—",
                    yuan(current.price) if current else "—",
                    yuan(gross),
                    yuan(fees),
                    yuan(shipping),
                    yuan(basis),
                    yuan(left),
                ],
            )
        )
    raw.sort(key=lambda a: a[1][0] == "未见价格异常")
    warnings = sum(row[0] != "未见价格异常" for ref, row in raw)
    return output(
        "price_watch",
        f"实测 {len(raw)} 条，待核对 {warnings} 条。买家到手价对照现行底价和同渠道本版最近登记的发布价。单件贡献按商家应收扣渠道费用、运费及当前成本试算，单位元。仅核查上传的记录，未修改店铺价格。",
        data_table(
            "渠道实测价",
            [
                "核对结果",
                "渠道",
                "链接或编号",
                "日期",
                "到手价",
                "底价",
                "最近发布价",
                "应收",
                "渠道费",
                "运费",
                "成本",
                "贡献",
            ],
            raw,
        ),
    )


BILL_FIELDS = ["渠道", "订单号", "明细号", "净收金额"]


def sheet_tool(s, key, f, opt):
    contents = tabular.table(f.name, bytes(f.data), limit=LIMIT)
    header, *rows = contents
    header = [h.strip() for h in header]
    require(rows, "表内没有数据行。")

    def col(name):
        require(name in header, f"缺少列 {name}。")
        require(header.count(name) == 1, f"表头 {name} 重复。")
        return header.index(name)

    if key == "price_watch":
        return observed_prices(s, rows, col, opt["term"])
    if key == "campaign":
        from .campaign import calculate

        return calculate(s, rows, col, opt)
    if key == "duplicates":
        field = opt["field"]
        pos = col(field)
        seen = defaultdict(list)
        for n, row in enumerate(rows, 2):
            v = row[pos].strip() if pos < len(row) else ""
            if v:
                seen[v].append(n)
        matches = [
            (None, [v, len(positions), "、".join(map(str, positions))])
            for v, positions in seen.items()
            if len(positions) > 1
        ]
        return output(
            key,
            f"检查 {len(rows)} 行，找出 {len(matches)} 组重复键。按去除首尾空白后的精确文本比对，忽略空值。行号按首行表头及非空行计算，不改源表。",
            data_table("重复记录", [field, "次数", "数据行号"], matches),
        )
    idx = [col(k) for k in BILL_FIELDS]
    end = date.fromisoformat(opt["end"])
    start = end - timedelta(days=opt["days"] - 1)
    external = defaultdict(list)
    for n, row in enumerate(rows, 2):
        require(len(row) > max(idx), f"第 {n} 行缺少对账字段。")
        channel, ref, line, amt = [row[x].strip() for x in idx]
        require(channel and ref, f"第 {n} 行没有渠道或订单号。")
        amount = num(amt, "净收金额", -99999999, 99999999, 2)
        external[channel, ref, line].append(int(amount * 100))
    system = defaultdict(int)
    link = {}
    for o in Sale.objects.filter(sku__style=s, state="shipped", day__range=[start, end]):
        idx = (o.channel, o.ref, o.line)
        link[idx] = ["sale", o.pk]
        system[idx] += o.amount - o.fees
    for r in Refund.objects.filter(
        sale__sku__style=s, state="settled", day__range=[start, end]
    ).select_related("sale"):
        idx = (r.sale.channel, r.sale.ref, r.sale.line)
        link[idx] = ["sale", r.sale_id]
        system[idx] -= r.amount
    rows = []
    problems = 0
    for k in sorted(set(external) | set(system)):
        ext = external.get(k, [])
        theirs = ext[0] if len(ext) == 1 else None
        ours = system.get(k)
        diff = theirs - ours if theirs is not None and ours is not None else None
        state = (
            "账单重复"
            if len(ext) > 1
            else "账单缺行"
            if not ext
            else "本机缺行"
            if ours is None
            else "金额不符"
            if diff
            else "一致"
        )
        problems += state != "一致"
        rows.append(
            (
                link.get(k),
                [
                    state,
                    *k,
                    fmt(ours) if ours is not None else "—",
                    yuan(theirs) if theirs is not None else "—",
                    yuan(diff) if diff is not None else "—",
                ],
            )
        )
    rows.sort(key=lambda x: x[1][0] == "一致")
    return output(
        key,
        f"{start} 至 {end}，发现 {problems} 组差异。按渠道、订单号、明细号精确匹配，金额单位为元。本机净收为同期已发订单实收减费用及同期实退，差额为外部减本机。仅核对，未入账。",
        data_table("差异清单", ["结果", "渠道", "订单号", "明细号", "本机净收", "账单净收", "差额"], rows),
    )


def pixels(key, files, options):
    from PIL import ImageStat

    from .files import raw_image, rgb

    rows = []
    colors = []
    for n, f in enumerate(files, 1):
        im = raw_image(bytes(f.data))
        w, h = im.size
        if key == "color_check":
            cx = round((w - 1) * options[f"x{n}"] / 100)
            cy = round((h - 1) * options[f"y{n}"] / 100)
            r = max(1, min(w, h) // 50)
            crop = im.crop((max(0, cx - r), max(0, cy - r), min(w, cx + r + 1), min(h, cy + r + 1)))
            mean = ImageStat.Stat(crop).mean
            require(mean[3] > 240, "取样区包含透明背景，请改选衣服内部。")
            color = [round(x) for x in mean[:3]]
            colors.append(color)
            rows.append((None, [f.name, cx, cy, *color, "#%02X%02X%02X" % tuple(color)]))
        else:
            im.thumbnail((500, 500))
            luma = round(ImageStat.Stat(rgb(im).convert("L")).mean[0])
            divisor = math.gcd(w, h)
            rows.append(
                (
                    None,
                    [
                        f.name,
                        w,
                        h,
                        f"{w // divisor}∶{h // divisor}",
                        "含透明" if im.getchannel("A").getextrema()[0] < 255 else "实底",
                        luma,
                        "短边不足 1080" if min(w, h) < 1080 else "短边达到 1080",
                    ],
                )
            )
    if key == "visual_check":
        return output(
            key,
            "按文件实际像素和缩略图平均亮度检查，亮度范围 0 至 255。短边 1080 像素是本机参考值。",
            data_table("图像明细", ["文件", "宽", "高", "比例", "背景", "平均亮度", "提示"], rows),
        )
    delta = [b - a for a, b in zip(*colors)]
    return output(
        key,
        "第二张相对第一张，RGB 通道差值为 "
        + str(delta)
        + "。采样半径约为短边的 2%。光线和白平衡会影响数值，本结果不代替实物色卡。",
        data_table("取样均值", ["文件", "横坐标", "纵坐标", "R", "G", "B", "色值"], rows),
    )


def run(job, files):
    key = job.task
    opts = job.options
    term = opts.get("term", "")
    s = job.style
    if key in PICTURES:
        return pixels(key, files, opts)
    if key in SHEETS:
        return sheet_tool(s, key, files[0], opts)
    with transaction.atomic():
        s.refresh_from_db()
        require(s.revision == job.revision, "款式资料已变动，请按最新版本重新核对。", 409)
        if key == "price_watch" and files:
            return sheet_tool(s, key, files[0], opts)
        if key in ("orders", "late_orders"):
            return order_list(s, key, term, opts.get("originRecord", {}).get("sale"))
        if key == "returns":
            return return_list(s, key, term, opts.get("originRecord", {}).get("refund"))
        if key in ("channel", "stock_review", "target"):
            return by_sku_or_channel(s, key, opts)
        if key in ("material", "capacity", "schedule", "quality_report"):
            return production_tables(s, key, term, opts)
        if key in ("price_watch", "backlog", "versions", "assets", "journal"):
            return control_tables(s, key, term, opts)
    raise Problem("未知核算类型。")
