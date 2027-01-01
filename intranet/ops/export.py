import io
import zipfile

from django.utils import timezone

from .common import pick, require, yuan
from .files import clean_name
from .models import Asset, Listing, Movement, Refund, Sale
from .report import report
from .tabular import csv_bytes


def listing_bundle(pk):
    item = pick(Listing, pk)
    require(item.state in ("approved", "posted"), "只有通过复核的上架包可以下载。", 403)
    s = item.style
    if item.state == "approved":
        from .trading import listing_check

        listing_check(item)
    require(item.revision == s.revision, "款式已经修订，请重新审核后再导出。", 409)
    rows = [["款号", "版本", "SKU", "颜色", "尺码", "标题", "渠道", "吊牌价", "到手价", "导出时可售"]]
    require(item.sku_ids, "此上架包缺少色码清单，请复制到新版重新提交。", 409)
    for sku in s.skus.filter(pk__in=item.sku_ids).order_by("pk"):
        rows.append(
            [
                s.code,
                item.revision,
                sku.code,
                sku.color,
                sku.size,
                item.title,
                item.channel,
                yuan(s.price),
                yuan(item.price),
                sku.stock - sku.reserved,
            ]
        )
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as z:
        z.writestr("上架清单.csv", csv_bytes(rows))
        z.writestr("商品详情.txt", item.title + "\n\n" + item.body)
        if item.video_id:
            z.writestr("商品短片.mp4", item.video.data)
        for i, k in enumerate(item.assets, 1):
            a = pick(Asset, k, style=s)
            z.writestr(f"商品图/{i:02d}-{clean_name(a.name)}", a.data)
    return buf.getvalue(), clean_name(s.code) + f"-V{item.revision}-{item.pk}.zip"


def ledger(kind, s, end, days):
    data = report(s, end, days)
    if kind == "stock":
        rows = [
            ["SKU", "颜色", "尺码", "实存", "已锁", "可售", "库存金额", "在制", "净销覆盖天数", "建议补单"]
        ]
        for x in data["skus"]:
            rows.append(
                [
                    x["code"],
                    x["color"],
                    x["size"],
                    x["stock"],
                    x["reserved"],
                    x["available"],
                    yuan(x["value"]),
                    x["incoming"],
                    x["cover"],
                    x["suggest"],
                ]
            )
    elif kind == "sale":
        rows = [
            [
                "店铺编号",
                "线上订单号",
                "订单明细号",
                "商品编码",
                "下单日期",
                "订单状态",
                "销售数量",
                "分摊后实收",
                "费用",
                "结转成本合计",
                "成本口径",
                "来源",
                "出库凭证",
                "实物批号",
            ]
        ]
        query = Sale.objects.filter(day__range=[data["from"], data["to"]]).select_related("sku", "batch")
        if s:
            query = query.filter(sku__style=s)
        for x in query.order_by("-pk"):
            rows.append(
                [
                    x.channel,
                    x.ref,
                    x.line,
                    x.sku.code,
                    x.day,
                    x.state,
                    x.qty,
                    yuan(x.amount),
                    yuan(x.fees),
                    yuan(x.cost) if x.cost is not None else "",
                    x.cost_basis,
                    x.source,
                    x.fulfillment,
                    x.batch.number if x.batch else "",
                ]
            )
    elif kind == "refund":
        rows = [
            [
                "店铺编号",
                "线上订单号",
                "订单明细号",
                "商品编码",
                "售后单号",
                "售后日期",
                "售后状态",
                "退货数量",
                "实退金额",
                "退回良品",
                "退款原因",
                "凭证",
                "来源",
            ]
        ]
        query = Refund.objects.filter(day__range=[data["from"], data["to"]]).select_related("sale__sku")
        if s:
            query = query.filter(sale__sku__style=s)
        for x in query.order_by("-pk"):
            rows.append(
                [
                    x.sale.channel,
                    x.sale.ref,
                    x.sale.line,
                    x.sale.sku.code,
                    x.ref,
                    x.day,
                    x.state,
                    x.qty,
                    yuan(x.amount),
                    x.reinstate,
                    x.reason,
                    x.receipt,
                    x.source,
                ]
            )
    elif kind == "movement":
        rows = [["时间", "SKU", "类型", "凭证", "数量变化", "金额变化", "结存", "结存金额", "经手人"]]
        query = Movement.objects.select_related("sku", "actor")
        if s:
            query = query.filter(sku__style=s)
        for x in query.order_by("-pk"):
            rows.append(
                [
                    timezone.localtime(x.created).isoformat(),
                    x.sku.code,
                    x.reason,
                    x.ref,
                    x.delta,
                    yuan(x.value),
                    x.balance,
                    yuan(x.balance_value),
                    x.actor.username,
                ]
            )
    elif kind == "daily":
        rows = [
            [
                "日期",
                "单数",
                "件数",
                "实收",
                "实退",
                "净销售",
                "费用",
                "销售成本",
                "退回成本",
                "单据贡献",
                "成本缺失",
                "估算行数",
            ]
        ]
        for r in data["daily"]:
            rows.append(
                [
                    r["day"],
                    r["orders"],
                    r["sold"],
                    *[
                        yuan(r[f]) if r[f] is not None else ""
                        for f in ("amount", "refund", "net", "fees", "cost", "recovered", "contribution")
                    ],
                    r["missing"],
                    r["estimated"],
                ]
            )
    else:
        raise ValueError("不支持的导出类型")
    return csv_bytes(rows)
