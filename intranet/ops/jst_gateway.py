"""Jushuitan open API v2 request construction and offline response playback.

Transport intentionally absent. No credential files, HTTP clients, URLs from the user
or external requests. These are only the eight query methods in the access plan.
"""

import hashlib
import json
from urllib.parse import parse_qs, urlencode

from .common import require
from .platform_data import identifier, items, whole

METHODS = {
    "sku": ("商品资料", "/open/sku/query", "datas", 14, 2),
    "bom": ("商品 BOM", "/open/webapi/itemapi/bom/getskubompagelist", "list", 358, 2),
    "map": ("店铺商品映射", "/open/skumap/query", "datas", 10, 2),
    "inventory": ("库存", "/open/inventory/query", "inventorys", 15, 3),
    "purchase": ("采购单", "/open/purchase/query", "datas", 26, 6),
    "inbound": ("采购入库", "/open/webapi/wmsapi/purchasein/purchaseinquery", "datas", 901, 7),
    "order": ("订单", "/open/orders/single/query", "orders", 22, 4),
    "refund": ("售后单", "/open/refund/single/query", "datas", 38, 9),
}
PAGE = 20
MAX_PAGES = 10


def descriptors():
    return {
        k: {
            "label": name,
            "path": path,
            "url": f"https://openweb.jushuitan.com/dev-doc?docType={group}&docId={doc}",
        }
        for k, (name, path, _, doc, group) in METHODS.items()
    }


def make_scope(raw):
    require(isinstance(raw, dict), "请先指定合成查询范围。")
    out = {}
    for field in ("shop_id", "wms_co_id"):
        v = whole(raw.get(field))
        require(v is not None and (field != "shop_id" or v > 0), "请正确填写店铺和仓库范围。")
        out[field] = v
    for field in ("sku_ids", "online_skus", "po_ids", "so_ids"):
        listing = raw.get(field, [])
        require(isinstance(listing, list) and len(listing) <= 20, "每批最多 20 个查询编号。")
        values = [identifier(v) for v in listing]
        require(all(values) and len(set(values)) == len(values), "查询编号不可为空或重复。")
        if field == "po_ids":
            require(all((whole(p) or 0) > 0 and str(int(p)) == p for p in values), "采购单号应为正整数。")
        out[field] = values
    return out


def business(method, scope, index=1):
    require(
        method in METHODS and type(index) is int and 1 <= index <= MAX_PAGES, "查询类型或页码不在范围内。"
    )
    s = make_scope(scope)
    q = {"page_index": index, "page_size": PAGE}
    if method in ("sku", "bom", "inventory"):
        require(s["sku_ids"], "缺少精确 SKU，不允许全库查询。")
        if method == "bom":
            return {"sku_ids": s["sku_ids"], "page": {"current_page": index, "page_size": PAGE}}
        q["sku_ids"] = ",".join(s["sku_ids"])
        if method == "inventory":
            q.update(wms_co_id=s["wms_co_id"], has_lock_qty=True)
    elif method == "map":
        require(s["online_skus"], "缺少店铺线上商家编码。")
        q.update(shop_id=s["shop_id"], sku_ids=",".join(s["online_skus"]))
    elif method in ("purchase", "inbound"):
        require(s["po_ids"], "缺少精确采购单号。")
        if method == "purchase":
            q["po_ids"] = s["po_ids"]
        else:
            q.update(po_ids=[int(x) for x in s["po_ids"]], statuss=["Confirmed"])
    else:
        require(s["so_ids"], "缺少精确原单号。")
        q.update(so_ids=s["so_ids"], shop_id=s["shop_id"])
    return q


def form(method, scope, index, *, app_key, app_secret, access_token, timestamp):
    """Documented v2 form, tested locally with synthetic strings. Do not log the result."""
    require(
        all(isinstance(v, str) and v for v in (app_key, app_secret, access_token))
        and type(timestamp) is int
        and len(str(timestamp)) == 10
        and timestamp > 0,
        "缺少调用参数。",
    )
    params = {
        "app_key": app_key,
        "access_token": access_token,
        "timestamp": str(timestamp),
        "version": "2",
        "charset": "utf-8",
        "biz": json.dumps(business(method, scope, index), ensure_ascii=False, separators=(",", ":")),
    }
    canonical = app_secret + "".join(k + v for k, v in sorted(params.items()))
    params["sign"] = hashlib.md5(canonical.encode("utf-8"), usedforsecurity=False).hexdigest()
    return METHODS[method][1], urlencode(params).encode("ascii")


def scoped(method, row, scope):
    """Do not silently combine accounts, shops, goods, warehouses or order filters."""
    if method in ("sku", "bom", "inventory"):
        return identifier(row.get("sku_id")) in scope["sku_ids"] and (
            method != "inventory"
            or row.get("wms_co_id") is None
            or whole(row.get("wms_co_id")) == scope["wms_co_id"]
        )
    if method in ("purchase", "inbound"):
        return identifier(row.get("po_id")) in scope["po_ids"]
    if whole(row.get("shop_id")) != scope["shop_id"]:
        return False
    return (
        identifier(row.get("sku_id" if method == "map" else "so_id"))
        in scope["online_skus" if method == "map" else "so_ids"]
    )


def decode(method, scope, index, payload):
    name, _, key, _, _ = METHODS[method]
    require(
        isinstance(payload, dict) and type(payload.get("code")) is int and payload["code"] == 0,
        f"{name}响应失败，按原请求查询，未采用错误页。",
    )
    data = payload.get("data")
    require(
        isinstance(data, dict) and isinstance(data.get(key), list), f"{name}缺少 {key} 列表，不能视为空结果。"
    )
    rows = items(data, key)
    require(
        len(rows) <= PAGE and all(scoped(method, row, scope) for row in rows),
        f"{name}含范围外记录或页长不符。",
    )
    page = data.get("page", {}) if method == "bom" else data
    require(isinstance(page, dict), f"{name}分页结构不符。")
    number = page.get("current_page", page.get("page_index", index))
    require(whole(number) == index, f"{name}页号中断或重复。")
    nxt = data.get("has_next", page.get("has_next"))
    count = page.get("page_count", data.get("page_count"))
    if count is not None:
        count = whole(count)
        require(
            count is not None
            and (count >= index or (count == 0 and not rows and index == 1))
            and (nxt is None or nxt is (index < count)),
            f"{name}页数信息冲突。",
        )
        nxt = index < count
    if nxt is None:
        nxt = len(rows) == PAGE
    require(type(nxt) is bool and (not nxt or rows), f"{name}分页标记异常。")
    return rows, nxt


def query(method, scope, exchange, **settings):
    """Bounded page walk. The only application transport is in-memory playback."""
    name = METHODS[method][0]
    rows = []
    previous = []
    for i in range(1, MAX_PAGES + 1):
        path, data = form(method, scope, i, **settings)
        payload = exchange(path, data)
        batch, more = decode(method, scope, i, payload)
        require(batch not in previous, f"{name}存在重复响应页，禁止累计。")
        previous.append(batch)
        rows.extend(batch)
        if not more:
            return rows
    require(False, f"{name}回放超出页数限制，请缩小范围。")


def replay(method, scope, pages):
    name = METHODS[method][0]
    require(
        isinstance(pages, list) and 1 <= len(pages) <= MAX_PAGES, f"{name}需要 1 至 {MAX_PAGES} 页完整响应。"
    )
    position = 0

    def exchange(path, body):
        nonlocal position
        require(path == METHODS[method][1] and position < len(pages), f"{name}回放缺页，请按原号补齐。")
        packet = pages[position]
        position += 1
        # Match the exact business parameters obtained from the encoded form.
        # Never send the form anywhere or save its contents.
        biz = json.loads(parse_qs(body.decode("ascii"), strict_parsing=True)["biz"][0])
        require(
            isinstance(packet, dict) and packet.get("biz") == biz,
            f"{name}第 {position} 页与查询范围或参数不一致。",
        )
        return packet.get("response")

    # Deliberately fictitious values, unrelated to any public or merchant credentials.
    rows = query(
        method,
        scope,
        exchange,
        app_key="simulation",
        app_secret="simulation",
        access_token="simulation",
        timestamp=1700000000,
    )
    require(position == len(pages), f"{name}存在多余页面。")
    return rows
