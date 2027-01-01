"""Operational reports from posted documents. Never use an LLM to total ledgers."""

from collections import Counter, defaultdict
from datetime import timedelta
from decimal import ROUND_CEILING, Decimal

from django.utils import timezone

from .common import ratio, yuan
from .models import Batch, Refund, Sale, Sku
from .production import cost_of


def blanks():
    return {
        "amount": 0,
        "sold": 0,
        "fees": 0,
        "cost": 0,
        "refund": 0,
        "returned": 0,
        "recovered": 0,
        "missing": 0,
        "estimated": 0,
        "orders": 0,
    }


def complete(record):
    record["net"] = record["amount"] - record["refund"]
    record["contribution"] = (
        record["net"] - record["fees"] - record["cost"] + record["recovered"]
        if not record["missing"]
        else None
    )
    return record


def report(s=None, end=None, days=30):
    end = end or timezone.localdate()
    start = end - timedelta(days=days - 1)
    sales = Sale.objects.filter(state="shipped", day__range=[start, end])
    refunds = Refund.objects.filter(state="settled", day__range=[start, end])
    skus = Sku.objects.all().select_related("style")
    active = Batch.objects.exclude(state__in=["closed", "cancelled"])
    if s:
        sales = sales.filter(sku__style=s)
        refunds = refunds.filter(sale__sku__style=s)
        skus = skus.filter(style=s)
        active = active.filter(sku__style=s)
    groups = defaultdict(blanks)
    overall, channels, dates, items = "all", set(), [], set()
    for i in range(days):
        dates.append(start + timedelta(days=i))
    for r in sales.values("ref", "amount", "qty", "day", "channel", "fees", "cost", "cost_basis", "sku_id"):
        key = (r["channel"], r["ref"])
        channels.add(r["channel"])
        for tag in [overall, ("channel", r["channel"]), r["day"], r["sku_id"]]:
            g = groups[tag]
            g["amount"] += r["amount"]
            g["sold"] += r["qty"]
            g["fees"] += r["fees"]
            g["cost"] += r["cost"] or 0
            g["missing"] += r["cost"] is None
            g["estimated"] += r["cost_basis"] == "estimated"
            if (tag, key) not in items:
                items.add((tag, key))
                g["orders"] += 1
    reasons = Counter()
    for r in refunds.values(
        "amount",
        "qty",
        "value",
        "day",
        "reason",
        "sale__channel",
        "sale__sku_id",
        "sale__cost",
        "sale__cost_basis",
        "reinstate",
    ):
        channels.add(r["sale__channel"])
        reasons[r["reason"]] += 1
        for tag in [overall, ("channel", r["sale__channel"]), r["day"], r["sale__sku_id"]]:
            g = groups[tag]
            g["refund"] += r["amount"]
            g["returned"] += r["qty"]
            g["recovered"] += r["value"]
            # An out-of-period original sale can still affect recovered cost this period.
            if r["reinstate"]:
                g["missing"] += r["sale__cost"] is None
                g["estimated"] += r["sale__cost_basis"] == "estimated"
    pending = Counter()
    for b in active.values("sku_id", "qty", "good", "scrap"):
        pending[b["sku_id"]] += b["qty"] - b["good"] - b["scrap"]
    total = complete(groups[overall])
    total.update(stock=0, reserved=0, available=0, value=0, incoming=0, suggest=0, overdue=0)
    result = []
    for sku in skus:
        item = complete(groups[sku.pk])
        free = sku.stock - sku.reserved
        rate = Decimal(max(0, item["sold"] - item["returned"])) / days
        demand = int(
            (rate * (sku.style.lead_days + sku.style.safety_days)).to_integral_value(rounding=ROUND_CEILING)
        )
        for name, value in {
            "stock": sku.stock,
            "available": free,
            "reserved": sku.reserved,
            "value": sku.value,
            "incoming": pending[sku.pk],
            "suggest": max(0, demand - free - pending[sku.pk]),
        }.items():
            item[name] = value
            total[name] += value
        item.update(
            code=sku.code,
            id=sku.pk,
            style=sku.style_id,
            color=sku.color,
            size=sku.size,
            cover=round(float(free / rate), 1) if rate else None,
            external_hold=sku.external_hold,
            cost=ratio(sku.value, 1, sku.stock) if sku.stock else sku.cost or cost_of(sku.style),
        )
        result.append(item)
    total["overdue"] = active.filter(deadline__lt=timezone.localdate()).count()
    return {
        "from": start.isoformat(),
        "to": end.isoformat(),
        "days": days,
        "total": total,
        "skus": sorted(result, key=lambda x: (-x["suggest"], -x["amount"], x["code"])),
        "daily": [dict(complete(groups[t]), day=t.isoformat()) for t in dates],
        "channels": [dict(complete(groups[("channel", c)]), channel=c) for c in sorted(channels)],
        "reasons": reasons.most_common(12),
    }


def snapshot(s, days=30, end=None):
    data = report(s, end=end, days=days)
    t = data["total"]
    return {
        "款号": s.code,
        "款名": s.name,
        "季节": s.season,
        "版本": s.revision,
        "样衣确认": "已封样" if s.approved else "待核对",
        "规格与依据": s.spec[:3500],
        "吊牌价元": yuan(s.price),
        "最低到手价元": yuan(s.floor),
        "计划成本元": yuan(cost_of(s)),
        "计划销量": s.target,
        "交期天": s.lead_days,
        "安全库存天数": s.safety_days,
        "统计期间": f"{data['from']} 至 {data['to']}，销售按已发货订单的下单日，售后按实退日",
        "发货件数": t["sold"],
        "订单数": t["orders"],
        "货品实收元": yuan(t["amount"]),
        "实退元": yuan(t["refund"]),
        "退货件数": t["returned"],
        "已录费用元": yuan(t["fees"]),
        "净销售额元": yuan(t["net"]),
        "单据贡献元": yuan(t["contribution"]) if t["contribution"] is not None else "成本缺失，不能计算",
        "估算成本行数": t["estimated"],
        "可售": t["available"],
        "生产未交": t["incoming"],
        "逾期批次": t["overdue"],
        "退货原因及次数": data["reasons"],
        "分码前30行": [
            {
                "SKU": i["code"],
                "色": i["color"],
                "码": i["size"],
                "可售": i["available"],
                "在制": i["incoming"],
                "发货": i["sold"],
                "退货": i["returned"],
                "按净销量建议补单": i["suggest"],
            }
            for i in data["skus"][:30]
        ],
        "物料前20行": [
            {
                "名称": m["name"],
                "单耗": m["usage"] + m["unit"],
                "损耗率": str(Decimal(m["waste"]) / 100) + "%",
                "单价元": yuan(m["price"]),
            }
            for m in s.materials[:20]
        ],
    }
