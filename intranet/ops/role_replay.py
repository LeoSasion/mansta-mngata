"""Single-case views over the generated ERP packets. Only for trial previews."""
from types import SimpleNamespace

from . import jst_checks, jst_sample
from .common import require
from .jst_gateway import METHODS


def replay(style, now, code, episode, supplemented):
    """Keep the original business object fixed when moving from A/B to more evidence.

    This path does not load an outside packet or create an ERP run. A confirmed
    carrier stop and an authorized delisting require local evidence as well.
    """
    resolved = episode.endswith("-A") or supplemented
    if code == "11.06":
        # The exercise is explicitly based on a V3 sample. Do not use the
        # user's active product revision as a proxy or update its database row.
        style = SimpleNamespace(code=style.code, name=style.name, revision=3,
                                skus=style.skus, materials=style.materials)
    closed = resolved if code in ("09.16", "10.06") else code != "10.03"
    doc = jst_sample.sample(style, now, closed)
    aux = doc["supplement"]

    def records(kind):
        return doc["responses"][kind][0]["response"]["data"][METHODS[kind][2]]

    if code == "11.05":
        ref = "81001 / SIM-M01"
        aux["purchase_lines"][0]["qty"] = "600"
        records("purchase")[0]["items"][0]["qty"] = "600"
        records("purchase")[0]["status"] = "Finished" if resolved else "WaitReceive"
        records("inbound")[0]["items"][0]["qty"] = 600 if resolved else 560
    elif code == "11.06":
        ref = aux["versions"][0]["sku_id"]
        aux["versions"][0]["revision"] = 3 if resolved else 2
    elif code == "05.05":
        # Check the M-size listing against its own schedule, not the S-size example.
        product = next((x for x in records("sku") if x["properties_value"] == "M"), None)
        require(product, "缺少 M 码，无法回放本题。")
        link = next(x for x in records("map") if x["link_sku_id"] == product["sku_id"])
        ref = link["sku_id"]
        link["enabled"] = False
    elif code == "09.16":
        ref = "SIM-ORDER-01"
        records("refund")[0].update(buyer_apply_refund="369", refund="369", receive_refund="369" if resolved else None)
    elif code == "10.03":
        ref = "SIM-ORDER-02"
    elif code == "10.05":
        ref = "SIM-ORDER-01"
        if episode.endswith("-B"):
            # Additional paperwork cannot unsend a parcel that already left.
            aux["stops"] = [r for r in aux["stops"] if r["so_id"] != ref]
            records("order")[0].update(status="Sent", l_id="SIM-EXP-01", send_date=doc["at"])
            records("order")[0]["items"][0]["refund_status"] = "waiting"
            records("refund")[0].update(shop_status="SYNC_SUCCESS", status="WaitConfirm", receive_refund=None)
    elif code == "10.06":
        ref = "SIM-ORDER-04 / SIM-EXP-4"
    else:
        raise ValueError("未定义的聚水潭练习")

    rows, *_ = jst_checks.run(style, doc, code, now)
    matches = [r for r in rows if r["ref"] == ref]
    require(len(matches) == 1, "未能唯一匹配练习原单，请回到平台协同查看完整回放。")
    row = matches[0]
    if code == "05.05" and row["title"] == "应售商品标为下架":
        if resolved:
            row.update(state="watch", title="匹配下架计划，待运营复核",
                       next="核准生效时间、剩余库存和投放状态，不自动上架。")
        row["evidence"] += " · 运营排期 " + ("SIM-OFF-M" if resolved else "无对应记录")
    if code == "10.03" and row["title"] == "转承运商核实":
        if resolved:
            row.update(state="watch", title="承运商已确认拦截",
                       next="将物流回执交售后复核，尚未核实退件或退款。")
        row["evidence"] += " · 模拟拦截回执 " + ("SIM-STOP-02" if resolved else "未收到")
    if code == "10.05":
        row["evidence"] += " · 练习订单 SO-036"
        if episode.endswith("-B") and supplemented:
            row["evidence"] += " · 出库扫描 SIM-OUT-01 已核，仍需联系承运商"
    if code == "09.16":
        row["evidence"] += " · 练习售后 RF-063-01" + ("" if resolved else " · 原请求超时")
    return [row]
