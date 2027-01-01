"""Read whitelisted fields from ERP exports or official response envelopes.

Only normalize to a draft here. Never keep the original worksheet, buyer details
or recipient fields in the database and never send the raw import file to AI.
"""

import json
import os
from decimal import Decimal
from pathlib import Path

from . import live_orders
from .common import Problem, day, fen, num, ratio, require, txt
from .tabular import as_text, table

KINDS = {
    "product": "商品资料",
    "stock": "库存快照",
    "sale": "历史销售",
    "refund": "历史售后",
    **live_orders.TYPES,
}
HEADERS = {
    **live_orders.COLUMNS,
    "product": "款式编码 商品编码 商品名称 颜色 尺码 销售价 成本价",
    "stock": "商品编码 实际库存 订单锁定 单位成本 锁定口径",
    "sale": "店铺编号 线上订单号 订单明细号 商品编码 下单日期 订单状态 销售数量 分摊后实收 单位成本 费用",
    "refund": "店铺编号 线上订单号 订单明细号 商品编码 售后单号 售后日期 售后状态 退货数量 实退金额 退回良品 退款原因",
}
ALIASES = {
    **live_orders.EXTRA,
    "style": "i_id|款式编码|款号|款式编号|款式ID|款式id|style_code",
    "sku": "sku_id|商品编码|商品编号|商家编码|SKU|SKU编码|SKU编号|sku_code",
    "name": "name|商品名称|商品名|款名|款式名称|sku_name|品名",
    "spec": "properties_value|颜色及规格|商品属性|规格|规格名称",
    "color": "color|颜色|色号",
    "size": "size|尺码|尺寸",
    "price": "sale_price|销售价|售价|吊牌价|标准售价",
    "cost": "cost_price|单位成本|成本价|成本单价|单位成本价",
    "qty": "qty|数量|销售数量|商品数量|退货数量|退货数|出库数量|实际库存|实物库存|库存数|库存量|主仓库存",
    "hold": "order_lock|订单锁定|订单占用|锁定数量|订单占有数",
    "channel": "shop_id|店铺编号|店铺ID|店铺编码|shop_name|店铺名称|店铺|渠道",
    "ref": "so_id|线上订单号|线上单号|外部订单号|订单号|o_id|内部订单号|内部单号",
    "line": "oi_id|订单明细号|订单明细编号|子单号|线上子订单号|outer_oi_id|line_id",
    "day": "order_date|下单日期|下单时间|订单日期|销售日期|发货日期|发货时间|日期|created",
    "rday": "as_date|售后日期|售后时间|退款日期|退款时间|confirm_date|日期|created",
    "status": "status|订单状态|售后状态|售后单状态|单据状态|状态",
    "amount": "分摊后实收|明细实付金额|商品实收金额|明细净额|实收金额|销售实收|paid_amount|net_amount",
    "gross": "amount|商品金额|成交金额|销售金额|商品总额",
    "fees": "费用|渠道费用|履约费用|fees",
    "rref": "as_id|售后单号|售后编号|退款单号|outer_as_id",
    "refund": "实退金额|实际退款金额|退款金额|net_refund",
    "good": "退回良品|可再售数量|良品入库数|good_qty",
    "reason": "question_type|退款原因|问题类型|售后类型|退货原因",
}
ACCEPT = {
    "sale": {
        "sent",
        "completed",
        "finished",
        "shipped",
        "已发货",
        "已出库",
        "已完成",
        "交易成功",
        "完成",
        "已签收",
    },
    "refund": {
        "confirmed",
        "completed",
        "finished",
        "success",
        "已确认",
        "已完成",
        "退款成功",
        "已退款",
        "已退货退款",
    },
}


def key(s):
    return str(s).lower().replace(" ", "").replace("\u3000", "").strip()


def chosen(row):
    raw = {
        key(k): v for k, v in row.items() if v is not None and v != "" and isinstance(v, (str, int, Decimal))
    }
    return {
        field: next((str(raw[key(k)]).strip() for k in aliases.split("|") if key(k) in raw), "")
        for field, aliases in ALIASES.items()
    }


def allocate(total, weights):
    full = sum(weights)
    require(full > 0 or len(weights) == 1, "多行单据缺少明细金额，请先分摊。")
    if len(weights) == 1:
        return [total]
    out, acc = [], 0
    for w in weights:
        out.append(ratio(total, acc + w, full) - ratio(total, acc, full))
        acc += w
    return out


def expand(record, kind):
    require(isinstance(record, dict), "应为对象或表格明细。")
    if kind == "product" and isinstance(record.get("skus"), list):
        for sku in record["skus"]:
            require(isinstance(sku, dict), "商品明细格式有误。")
            yield chosen({**record, **sku})
        return
    rows = record.get("items") or record.get("item")
    require(not (rows and kind in live_orders.TYPES), "待办业务请按模板逐明细填写，暂不接收整单嵌套结构。")
    if not rows or kind not in ("sale", "refund"):
        fields = chosen(record)
        if kind == "refund" and not fields["refund"] and record.get("refund") is not None:
            fields["refund"] = str(
                Decimal(str(record["refund"]))
                + Decimal(str(record.get("freight") or 0))
                - Decimal(str(record.get("payment") or 0))
            )
        yield fields
        return
    require(isinstance(rows, list) and all(isinstance(i, dict) for i in rows), "订单 items 格式有误。")
    state = chosen(record)["status"]
    if state.lower() not in ACCEPT[kind]:
        yield {"status": state}
        return
    weights = [
        fen(
            v.get("amount")
            if v.get("amount") is not None
            else Decimal(str(v.get("price") or 0)) * Decimal(str(v.get("qty") or 0)),
            "商品金额",
        )
        for v in rows
    ]
    if kind == "sale":
        payments = record.get("pay") or record.get("pays")
        freight = fen(record.get("freight") or 0, "运费")
        if isinstance(payments, list) and payments:
            total = sum(fen(v["amount"], "实付") for v in payments) - freight
        elif record.get("pay_amount") is not None:
            total = fen(record["pay_amount"], "应付") - freight
        else:
            total = sum(weights) - fen(record.get("free_amount") or 0, "优惠")
        target = "amount"
    else:
        total = (
            fen(record.get("refund"), "退款")
            + fen(record.get("freight") or 0, "退运费")
            - fen(record.get("payment") or 0, "抵扣")
        )
        target = "refund"
    require(total > 0, "单据净额不为正，赠品或换货请单独核算。")
    for item, amount in zip(rows, allocate(total, weights)):
        row = chosen({**record, **item})
        row["status"] = state
        row[target] = str(Decimal(amount) / 100)
        if kind == "refund":
            require(str(item.get("type", "")).lower() not in ("send", "换出", "换货"), "换出行不能当作退货。")
            if item.get("r_qty") is not None:
                row["good"] = str(int(item["r_qty"]) - int(item.get("defective_qty") or 0))
        yield row


def parse(name, blob, kind):
    require(kind in KINDS, "请选择导入内容。")
    if Path(name).suffix.lower() == ".json":
        obj = json.loads(as_text(blob), parse_float=Decimal)
        if isinstance(obj, dict) and obj.get("sample_origin") == "MNGATA_TRIAL":
            require(os.getenv("MNGATA_TRIAL") == "1", "试用样本不能入正式库。")
        for _ in range(4):
            if not isinstance(obj, dict):
                break
            require(obj.get("issuccess") is not False, "来源 API 返回失败状态。")
            nested = next(
                (
                    obj[k]
                    for k in (
                        "data",
                        "datas",
                        "orders",
                        "inventorys",
                        "inventories",
                        "after_sales",
                        "aftersales",
                        "list",
                        "rows",
                        "result",
                    )
                    if isinstance(obj.get(k), (dict, list))
                ),
                None,
            )
            if nested is None:
                break
            obj = nested
        src = obj if isinstance(obj, list) else [obj]
        start = 1
    else:
        headers, *body = table(name, blob)
        names = [key(n) for n in headers if n]
        require(len(names) == len(set(names)), "首行有同名列，请先重命名或移除。")
        src = [dict(zip(headers, row)) for row in body]
        start = 2
    if os.getenv("MNGATA_TRIAL") != "1":
        require(
            not any(isinstance(r, dict) and r.get("sample_origin") == "MNGATA_TRIAL" for r in src),
            "试用样本不能入正式库。",
        )
    for index, rec in enumerate(src, start):
        try:
            for values in expand(rec, kind):
                yield index, normalize(values, kind)
        except Problem as e:
            yield index, {"error": str(e)}
        except (KeyError, ValueError, TypeError, ArithmeticError):
            yield index, {"error": "明细、数量或金额格式有误。"}


def normalize(v, kind):
    if kind in live_orders.TYPES:
        return live_orders.fields(v, kind)
    if kind in ACCEPT and v["status"].lower() not in ACCEPT[kind]:
        require(v["status"], "缺少状态列，不能默认已发货或已退款。")
        return {"skip": "未确认完结，未计入：" + v["status"][:25]}
    row = {"sku": txt(v, "sku", "商品编码")}
    if kind == "product":
        row.update(
            code=txt(v, "style", "款式编码", 60),
            name=txt(v, "name", "商品名称", 120),
            color=txt(v, "color", "颜色", 60, True) or txt(v, "spec", "颜色及规格", 60, True),
            size=txt(v, "size", "尺码", 60, True),
            price=fen(v["price"] or 0, "销售价"),
            cost=fen(v["cost"] or 0, "成本价"),
        )
        return row
    row["qty"] = num(v["qty"], "数量", 1 if kind == "sale" else 0, 10000000)
    if kind in ("sale", "stock"):
        row["cost"] = fen(v["cost"], "单位成本") if v["cost"] else None
    if kind == "stock":
        if v.get("scope"):
            require(v["scope"] in ("全部锁定", "仅外部"), "锁定口径请填 全部锁定 或 仅外部。")
            row["scope"] = v["scope"]
        row["hold"] = num(v["hold"] or 0, "订单锁定", 0, row["qty"])
        return row
    row.update(
        channel=txt(v, "channel", "店铺编号"),
        ref=txt(v, "ref", "线上订单号"),
        line=txt(v, "line", "订单明细号", 120, True) or row["sku"],
        day=day(v["day" if kind == "sale" else "rday"]).isoformat(),
    )
    if kind == "sale":
        row.update(
            amount=fen(v["amount"] or v["gross"], "分摊后实收", True), fees=fen(v["fees"] or 0, "费用")
        )
    else:
        row.update(
            rref=txt(v, "rref", "售后单号", 120),
            amount=fen(v["refund"], "实退金额", True),
            good=num(v["good"] or 0, "退回良品", 0, row["qty"]),
            reason=txt(v, "reason", "退款原因", 220, True) or "来源未分类",
        )
    return row
