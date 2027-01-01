"""Synthetic multi-system case. No source other than the selected trial style and a clock."""

from datetime import timedelta

from .common import require
from .jst_gateway import METHODS, business
from .platform_data import DATE_FORMAT

FORMAT = "MNGATA-JST-SIM-1"


def sample(s, now, closed=False):
    skus = list(s.skus.order_by("pk")[:21])
    require(len(skus) <= 20, "内置样本每次最多 20 个色码，请另选试用款，或按每批 20 个色码导入合成回放包。")
    require(skus, "请先给试用款添加色码。")
    stamp = lambda hours: (now - timedelta(hours=hours)).strftime(DATE_FORMAT)
    shop = 900001
    scope = {
        "shop_id": shop,
        "wms_co_id": 0,
        "sku_ids": [x.code for x in skus],
        "online_skus": [f"SIM-SKU-{i + 1}" for i in range(len(skus))],
        "po_ids": ["81001"],
        "so_ids": [f"SIM-ORDER-{i:02}" for i in range(1, 7)],
    }
    rows = {k: [] for k in METHODS}
    supplement = {
        "shop_kind": "自有商城",
        "shop_id": shop,
        "dispatches": [],
        "expected": [],
        "versions": [],
        "materials": [],
        "stops": [],
        "tracking": [],
        "purchase_lines": [
            {"po_id": "81001", "sku_id": "SIM-M01", "unit": "米", "qty": "60", "supplier": "合成纺织厂"}
        ],
    }
    require(len(s.materials) <= 100, "内置回放每个色码最多 100 行物料，请缩小范围。")
    for j, m in enumerate(s.materials, 1):
        supplement["materials"].append({"sku_id": f"SIM-M{j:02}", "name": m["name"], "unit": m["unit"]})
    for i, x in enumerate(skus):
        online = scope["online_skus"][i]
        supplement["expected"].append(
            {"online": online, "local": x.code, "shop_sku_id": f"SIM-STORE-{i + 1}"}
        )
        supplement["versions"].append(
            {"sku_id": x.code, "revision": s.revision + (1 if i == 1 and not closed else 0)}
        )
        rows["sku"].append(
            {
                "i_id": s.code,
                "sku_id": x.code,
                "name": s.name,
                "color": x.color,
                "properties_value": x.size,
                "enabled": True,
            }
        )
        rows["inventory"].append(
            {
                "sku_id": x.code,
                "i_id": s.code,
                "qty": x.stock + (0 if closed or i else 3),
                "order_lock": x.reserved,
                "pick_lock": x.reserved,
                "lock_qty": x.external_hold,
                "virtual_qty": 0,
                "purchase_qty": 5,
            }
        )
        boms = []
        for idx, mat in enumerate(s.materials):
            meta = supplement["materials"][idx]
            boms.append(
                {
                    "outer_sku_id": meta["sku_id"],
                    "name": meta["name"],
                    "rm_qty": "2.35" if i == idx == 0 and not closed else str(mat["usage"]),
                    "bom_minors": [],
                }
            )
        rows["bom"].append({"i_id": s.code, "sku_id": x.code, "boms": boms})
        if i != 2 or closed:
            rows["map"].append(
                {
                    "shop_id": shop,
                    "sku_id": online,
                    "shop_i_id": "SIM-LINK-1",
                    "shop_sku_id": f"SIM-STORE-{i + 1}",
                    "link_sku_id": x.code,
                    "enabled": bool(i or closed),
                }
            )
    rows["purchase"] = [
        {
            "po_id": 81001,
            "seller": "合成纺织厂",
            "status": "Finished" if closed else "WaitReceive",
            "items": [{"poi_id": 801, "sku_id": "SIM-M01", "qty": "60", "return_qty": 0}],
        }
    ]
    rows["inbound"] = [
        {
            "po_id": 81001,
            "io_id": 71111,
            "status": "Confirmed",
            "supplier_name": "合成纺织厂",
            "items": [{"ioi_id": 71112, "sku_id": "SIM-M01", "unit": "米", "qty": 60 if closed else 42}],
        }
    ]
    for i, so in enumerate(scope["so_ids"], 1):
        sent = 2 <= i <= 5
        refunded = i in (1, 2, 3, 6)
        done = i in (3, 6) or (closed and refunded)
        sku = skus[(i - 1) % len(skus)].code
        package = f"SIM-PK-{i}"
        supplement["dispatches"].append({"so_id": so, "package": package, "warehouse": "WH-01"})
        waybill = f"SIM-EXP-{i}" if sent else ""
        base = {"shop_id": shop, "so_id": so, "o_id": 39000 + i}
        line = {"outer_oi_id": so + "-A", "sku_id": sku, "i_id": s.code, "qty": 1}
        rows["order"].append(
            {
                **base,
                "status": "Sent" if sent else "Cancelled" if closed and i == 1 else "Delivering",
                "package_no": package,
                "l_id": waybill,
                "send_date": stamp(60) if sent else "",
                "items": [
                    {
                        **line,
                        "oi_id": 6500 + i,
                        "refund_status": "success" if done else "waiting" if refunded else "none",
                    }
                ],
            }
        )
        if i == 6:
            rows["order"][-1]["items"].append(
                {
                    "outer_oi_id": so + "-B",
                    "sku_id": skus[0].code,
                    "i_id": s.code,
                    "qty": 1,
                    "refund_status": "none",
                    "oi_id": 6606,
                }
            )
            if closed:
                supplement["stops"].append(
                    {
                        "so_id": so,
                        "package": package,
                        "warehouse": "WH-01",
                        "state": "已停指定行",
                        "receipt": "SIM-WMS-06",
                        "stopped_lines": [line],
                    }
                )
        if refunded:
            rows["refund"].append(
                {
                    **base,
                    "as_id": 8700 + i,
                    "status": "Confirmed" if done else "WaitConfirm",
                    "shop_status": "SUCCESS" if done else "SYNC_SUCCESS" if sent else "WAIT_SELLER_AGREE",
                    "buyer_apply_refund": "429",
                    "refund": "419",
                    "receive_refund": "419" if done else None,
                    "intercept_status": None,
                    "items": [line],
                }
            )
        if i == 1 and closed:
            supplement["stops"].append(
                {
                    "so_id": so,
                    "package": package,
                    "warehouse": "WH-01",
                    "state": "已停发",
                    "receipt": "SIM-WMS-01",
                }
            )
        if sent:
            supplement["tracking"].append(
                {
                    "so_id": so,
                    "l_id": waybill,
                    "last": stamp(39 if i in (4, 5) else 6),
                    "state": "已签收" if i == 3 or (closed and i >= 4) else "运输中",
                    "limit_hours": 24,
                    "open_ticket": "SIM-TK-5" if i == 5 and not closed else "",
                }
            )
    packets = {}
    for key, values in rows.items():
        packet = {
            "biz": business(key, scope),
            "response": {
                "code": 0,
                "request_id": "SIM-" + key.upper(),
                "data": {METHODS[key][2]: values, "has_next": False},
            },
        }
        packets[key] = [packet]
    return {
        "format": FORMAT,
        "style": s.code,
        "revision": s.revision,
        "at": stamp(0),
        "scope": scope,
        "responses": packets,
        "supplement": supplement,
    }
