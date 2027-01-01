"""Calculate advertising metrics from one comparable, non-overlapping platform export."""

from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal

from .common import day, fen, num, require, rounded, txt, yuan

DIMENSIONS = {"role-1-4": "投放计划", "role-1-8": "搜索词", "role-4-6": "人群"}
FIELDS = [
    "日期",
    "款号",
    "渠道",
    "投放计划",
    "搜索词",
    "人群",
    "曝光量",
    "点击量",
    "订单量",
    "花费",
    "成交金额",
]


def settings(opts, origin):
    dimension = DIMENSIONS.get(origin) or opts.get("dimension", "投放计划")
    require(dimension in DIMENSIONS.values(), "请按投放计划、搜索词或人群分析。")
    target = num(opts.get("roas") or 0, "目标投产比", 0, 10000, 2)
    window = txt(opts, "window", "归因口径", 80, True) or "沿用源表，归因窗口待核对"
    return {"dimension": dimension, "roas": str(target), "window": window}


def calculate(style, rows, col, opts):
    from .analytics import data_table, output, pct

    dimension = opts["dimension"]
    target = Decimal(opts["roas"])
    end = date.fromisoformat(opts["end"])
    start = end - timedelta(days=opts["days"] - 1)
    prev = start - timedelta(days=opts["days"])
    indexes = [col(f) for f in FIELDS]
    seen = set()
    totals = defaultdict(lambda: [0, 0, 0, 0, 0])
    groups = defaultdict(lambda: defaultdict(lambda: [0, 0, 0, 0, 0]))
    used = 0
    for n, row in enumerate(rows, 2):
        values = [row[i].strip() if i < len(row) else "" for i in indexes]
        raw, code, channel, *rest = values
        require(code == style.code, f"第 {n} 行不是 {style.code}，请按款号分表核算。")
        d = day(raw, f"第 {n} 行日期")
        if d < prev or d > end:
            continue
        name = values[FIELDS.index(dimension)]
        require(
            channel and name and max(len(name), len(channel)) <= 160, f"请核对第 {n} 行渠道及{dimension}。"
        )
        require(
            not any(v in ("合计", "总计", "汇总", "小计") for v in values[2:6]), f"请移除第 {n} 行汇总项。"
        )
        key = (d, channel, *rest[:3])
        require(key not in seen, f"第 {n} 行与前面有重复维度，请合并同日、同渠道、同计划、同词、同人群明细。")
        seen.add(key)
        numbers = [num(values[i], f"第 {n} 行{FIELDS[i]}", 0, 10**10) for i in (6, 7, 8)]
        numbers.extend(fen(values[i], f"第 {n} 行{FIELDS[i]}") for i in (9, 10))
        period = "本期" if d >= start else "上期"
        for agg in (totals[period], groups[(channel, name)][period]):
            for i, v in enumerate(numbers):
                agg[i] += v
        used += 1
    require("本期" in totals, "本期没有投放明细，请核对统计截止日和天数。")

    def metrics(vals):
        show, click, count, cost, gross = vals
        return [
            show,
            click,
            count,
            yuan(cost),
            yuan(gross),
            pct(click, show),
            pct(count, click),
            yuan(rounded(Decimal(cost) / click)) if click else "—",
            f"{Decimal(gross) / cost:.2f}" if cost else "—",
        ]

    def decision(vals):
        show, click, count, cost, gross = vals
        if not click or not show or click > show or (not count and gross) or (gross and not cost):
            return ["核对口径", "—"]
        if not cost:
            return ["无花费", "—"]
        if not count:
            return ["有消耗未成交", "—"]
        if not target:
            return ["未设目标", "—"]
        # Floor to cents to stay below the target cost ceiling.
        ceiling = int(Decimal(gross) / (target * click))
        return ["达到目标" if gross >= target * cost else "低于目标", yuan(ceiling)]

    labels = ["曝光", "点击", "订单", "花费元", "成交元", "点击率", "订单/点击", "均价元/点击", "投产比"]
    summary = [(None, [key, *metrics(totals[key])]) for key in ("本期", "上期") if key in totals]
    detail = []
    for (channel, name), periods in sorted(groups.items(), key=lambda x: -x[1].get("本期", [0] * 5)[3]):
        current = periods.get("本期")
        before = periods.get("上期")
        if current:
            desc = decision(current)
            values = metrics(current)
        else:
            desc = ["仅上期有记录", "—"]
            values = ["—"] * len(labels)
        prior = metrics(before) if before else ["—"] * len(labels)
        detail.append((None, [channel, name, *desc, *values, prior[-1], prior[6], prior[2]]))
    basis = f"{start} 至 {end}，对比 {prev} 至 {start - timedelta(days=1)}。依据 {used} 行明细，{opts['window']}。"
    basis += f"本期花费 {yuan(totals['本期'][3])} 元，归因成交 {yuan(totals['本期'][4])} 元，投产比 {metrics(totals['本期'])[-1]}。"
    if target:
        basis += f"目标 {target}。点击成本上限按历史成交额除以点击量和目标投产比估算，向下取整到分。"
    basis += "以源表归因口径计算，未扣货品成本及退款。空分母显示横线。未调整出价。"
    return output(
        "campaign",
        basis,
        data_table("期间对照", ["期间", *labels], summary),
        data_table(
            dimension + "明细",
            [
                "渠道",
                dimension,
                "核对结果",
                "点击成本上限元",
                *labels,
                "上期投产比",
                "上期订单/点击",
                "上期订单",
            ],
            detail,
        ),
    )
