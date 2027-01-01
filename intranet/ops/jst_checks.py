"""Reconcile an isolated synthetic API trace with a trial garment. No booking or messaging."""

from collections import Counter
from datetime import timedelta
from decimal import Decimal

from .common import Problem, require
from .jst_gateway import METHODS, make_scope, replay
from .jst_sample import FORMAT
from .platform_catalog import JST
from .platform_data import (
    decimal,
    display,
    finding,
    identifier,
    items,
    moment,
    short,
    single,
    unique,
    whole,
)


def stock_and_po(ledger, scope, source, aux):
    code = "11.05"
    stock = unique(source["inventory"], lambda x: identifier(x.get("sku_id")))
    for sku in scope["sku_ids"]:
        local = ledger[sku]
        snap = single(stock, sku)
        qty = whole(snap.get("qty"))
        locks = [whole(snap.get(k)) for k in ("order_lock", "pick_lock", "lock_qty")]
        gap = qty - local.stock if qty is not None else None
        if (
            not snap
            or qty is None
            or scope["wms_co_id"] != 0
            or (snap.get("i_id") and short(snap["i_id"]) != local.style.code)
        ):
            state, title, todo = (
                "unknown",
                "库存口径待查",
                "核准仓库范围、款号和唯一库存行。缺记录不等于零库存。",
            )
        elif gap:
            state, title, todo = (
                "hold",
                f"实物差额 {gap:+} 件",
                "比对盘点时点和出入库单，确认后再走库存调整。",
            )
        elif None in locks or any(locks) or local.reserved or local.external_hold:
            state, title, todo = (
                "watch",
                "实物相符 · 占用另核",
                "订单锁、拣货锁和其他锁定可能重叠，逐单核占用。",
            )
        else:
            state, title, todo = "ok", "实物相符", "保留库存时点，不据此改写可售数。"
        yield finding(
            code,
            sku,
            state,
            title,
            f"本地实物 {local.stock} 件 · 库存快照 {display(qty)} 件 · 订单锁 / 拣货锁 / 其他锁 {' / '.join(display(v) for v in locks)} · 本地占用 {local.reserved} / {local.external_hold}",
            todo,
        )
    pos = unique(source["purchase"], lambda x: identifier(x.get("po_id")))
    orders = unique(items(aux, "purchase_lines"), lambda x: identifier(x.get("po_id")))
    receipts = unique(source["inbound"], lambda x: identifier(x.get("po_id")))
    seen = Counter(
        (identifier(h.get("io_id")), identifier(item.get("ioi_id")))
        for h in source["inbound"]
        for item in items(h)
    )
    for po in scope["po_ids"]:
        head = single(pos, po)
        lines = items(head)
        local = orders.get(po, [])
        remote = {identifier(x.get("sku_id")) for x in lines}
        expected = {identifier(x.get("sku_id")) for x in local}
        deliveries = receipts.get(po, [])
        if (
            not head
            or not local
            or not all(expected)
            or expected != remote
            or len(expected) != len(local)
            or len(remote) != len(lines)
        ):
            yield finding(
                code,
                po,
                "unknown",
                "采购行未配齐",
                "采购头或物料行缺失、重号或不匹配。",
                "核对采购号与物料编码，不能按总量冲抵。",
            )
            continue
        goods = unique(lines, lambda x: identifier(x.get("sku_id")))
        for row in local:
            material = identifier(row.get("sku_id"))
            item = single(goods, material)
            qty = decimal(item.get("qty"))
            desired = decimal(row.get("qty"))
            unit = short(row.get("unit"), 16)
            supplier = short(row.get("supplier"))
            received = Decimal(0)
            valid = bool(
                supplier
                and supplier == short(head.get("seller"))
                and unit
                and qty
                and desired
                and head.get("status") in ("Confirmed", "WaitDeliver", "WaitReceive", "Finished")
                and decimal(item.get("return_qty")) == 0
            )
            ids = set()
            for receipt in deliveries:
                if receipt.get("status") != "Confirmed":
                    continue
                io = identifier(receipt.get("io_id"))
                entries = items(receipt)
                if not io or short(receipt.get("supplier_name")) != supplier or not entries:
                    valid = False
                for inbound in entries:
                    sku = identifier(inbound.get("sku_id"))
                    if sku not in expected:
                        valid = False
                    if sku != material:
                        continue
                    ioi = identifier(inbound.get("ioi_id"))
                    actual = decimal(inbound.get("qty"))
                    if not ioi or seen[io, ioi] != 1 or not actual or short(inbound.get("unit"), 16) != unit:
                        valid = False
                        continue
                    received += actual
                    ids.add(io)
            if not valid or not ids:
                state, title, todo = (
                    "unknown",
                    "入库依据不足",
                    "查已确认入库明细、供应商、单位、退货及重复凭证。缺失不按零入库处理。",
                )
            elif desired != qty:
                state, title, todo = "hold", "采购量不匹配", "回查采购变更单，暂缓收料。"
            elif qty != received:
                state, title, todo = (
                    "hold",
                    ("待到料 " if qty > received else "超收 ") + display(abs(received - qty)) + unit,
                    "核对剩余交期或超收原因，未核实不放行。",
                )
            else:
                state, title, todo = "ok", "计划与实收相符", "仅核对凭证。收料仍需在本地采购单登记。"
            yield finding(
                code,
                f"{po} / {material}",
                state,
                title,
                f"计划 {display(desired)} · 采购 {display(qty)} · 已确认入库 {display(received) if valid and ids else '待核'} {unit} · 入库单 {', '.join(sorted(ids))[:120] or '缺失'}",
                todo,
            )


def materials(s, ledger, scope, source, aux):
    code = "11.06"
    by = lambda rows: unique(rows, lambda x: identifier(x.get("sku_id")))
    skus, boms, versions, mapping = map(
        by, (source["sku"], source["bom"], items(aux, "versions"), items(aux, "materials"))
    )
    local = unique(s.materials, lambda x: x["name"])
    for sku in scope["sku_ids"]:
        item, bom = single(skus, sku), single(boms, sku)
        rev = whole(single(versions, sku).get("revision"))
        color = short(item.get("color"))
        archive = f"款号 {s.code} · 本地 V{s.revision} · PLM {('V' + str(rev)) if rev else '缺失'}"
        if not item or not rev or not color or not item.get("i_id") or not ledger[sku].color:
            yield finding(
                code, sku, "unknown", "档案资料不完整", archive, "核对商品唯一编码、颜色和 PLM 生效版本。"
            )
        elif (
            short(item["i_id"]) != s.code
            or color != ledger[sku].color
            or rev != s.revision
            or item.get("enabled") is False
        ):
            yield finding(
                code,
                sku,
                "hold",
                "档案不一致",
                f"{archive} · 外部 {short(item['i_id'])} / {color} · 本地 {ledger[sku].color}",
                "核对变更单、颜色和启用状态，重新确认样衣。",
            )
        else:
            yield finding(
                code,
                sku,
                "ok",
                "款号、颜色和版本相符",
                archive + " · " + color,
                "规格尺码另核，不从自由文本推断。",
            )
        lines = items(bom, "boms")
        if not lines or not local or short(bom.get("i_id")) != s.code:
            yield finding(
                code,
                sku,
                "unknown",
                "物料表缺失或款号不符",
                "未能匹配唯一有效的商品 BOM。",
                "向设计端补 BOM 和料号映射。空表不代表用量为零。",
            )
            continue
        flat = [(x, "rm_qty") for x in lines] + [
            (v, "qty") for x in [*lines, bom] for v in items(x, "bom_minors")
        ]
        require(len(flat) <= 100, "单 SKU 物料行过多，请拆分。")
        grouped = {}
        for line, k in flat:
            mat = identifier(line.get("outer_sku_id"))
            meta = single(mapping, mat)
            name = short(meta.get("name"))
            unit = short(meta.get("unit"), 16)
            if not mat or not name or name not in local or (line.get("name") and short(line["name"]) != name):
                yield finding(
                    code,
                    f"{sku} / {mat or '缺料号'}",
                    "unknown",
                    "物料映射待核",
                    "缺料号或名称与本地映射不符。",
                    "核验主辅料编码，不能直接按同名合并。",
                )
                continue
            grouped.setdefault(name, []).append((mat, unit, decimal(line.get(k))))
        for name, rows in local.items():
            ours = rows[0]
            values = grouped.get(name, [])
            if len(values) != 1 or len(rows) != 1 or values[0][1] != ours["unit"] or not values[0][2]:
                yield finding(
                    code,
                    f"{sku} / {name}",
                    "unknown",
                    "单耗不可对比",
                    "本地与外部用量缺失、重复或单位不一致。",
                    "按物料编码补齐单位和净用量。",
                )
                continue
            mat, unit, usage = values[0]
            base = decimal(ours["usage"], 6)
            same = usage == base
            yield finding(
                code,
                f"{sku} / {mat}",
                "ok" if same else "hold",
                name + ("单耗相符" if same else "单耗不符"),
                f"每件净用量 · 本地 {display(base)} {unit} · BOM {display(usage)} {unit}",
                "保留净用量口径，损耗另计。" if same else "核对工艺变更和净用量，未核实不覆盖本地物料表。",
            )


def listings(ledger, scope, source, aux):
    code = "05.05"
    expected = unique(items(aux, "expected"), lambda x: identifier(x.get("online")))
    actual = unique(source["map"], lambda x: identifier(x.get("sku_id")))
    for online in scope["online_skus"]:
        planned = single(expected, online)
        local = identifier(planned.get("local"))
        shop_sku = identifier(planned.get("shop_sku_id"))
        mapped = actual.get(online, [])
        row = single(mapped and unique(mapped, lambda x: identifier(x.get("shop_sku_id"))) or {}, shop_sku)
        linked = identifier(row.get("link_sku_id"))
        evidence = (
            f"店铺 {scope['shop_id']} · 线上 {online} · 预期 {local or '缺失'} · 关联 {linked or '缺失'}"
        )
        if (
            not shop_sku
            or not row
            or local not in ledger
            or not linked
            or not identifier(row.get("shop_i_id"))
        ):
            state, title, todo = (
                "unknown",
                "缺少唯一映射",
                "向店铺核实链接和 SKU。在售数据缺失不能推定已下架。",
            )
        elif linked != local:
            state, title, todo = "hold", "SKU 关联错误", "核准映射后再做在售判断。"
        elif row.get("enabled") is False:
            state, title, todo = "hold", "应售商品标为下架", "检查平台商品页、下架原因及库存，交运营复核。"
        elif row.get("enabled") is True:
            state, title, todo = "ok", "在售标记相符", "仅核对映射表，未验证前台可购买。"
        else:
            state, title, todo = "unknown", "在售状态不明", "补在售标记，不使用库存同步字段替代。"
        yield finding(code, online, state, title, evidence, todo)


def logistics(so, order, tracking, when):
    code = "10.06"
    waybill = identifier(order.get("l_id"))
    trace = single(tracking, (so, waybill))
    ref = f"{so} / {waybill or '无运单'}"
    if (
        order.get("status")
        in ("WaitPay", "WaitConfirm", "Cancelled", "Delivering", "WaitFConfirm", "WaitOuterSent")
        and not waybill
    ):
        return finding(code, so, "ok", "未进入配送", "当前未发货或已取消。", "不生成催派候选。")
    sent = moment(order.get("send_date"))
    last = moment(trace.get("last"))
    hours = whole(trace.get("limit_hours"))
    ticket = identifier(trace.get("open_ticket"))
    stage = trace.get("state")
    if (
        not waybill
        or order.get("status") != "Sent"
        or not sent
        or not last
        or not sent <= last <= when
        or not hours
        or stage not in ("运输中", "派送中", "已签收", "异常")
    ):
        return finding(
            code,
            ref,
            "unknown",
            "轨迹待查",
            "缺同单轨迹、发货时间、服务时限或状态冲突。",
            "向承运商核实最新运单事件。",
        )
    elapsed = int((when - last).total_seconds() // 3600)
    evidence = f"{stage} · 距更新 {elapsed} 小时 · 时限 {hours} 小时"
    if ticket:
        return finding(
            code,
            ref,
            "watch",
            "已有催派工单",
            evidence + f" · {ticket}",
            "按原工单跟踪结果，签收后核实结单，不重复催派。",
        )
    if stage == "已签收":
        return finding(code, ref, "ok", "运单已签收", evidence, "保留签收凭据。")
    if stage == "异常" or elapsed >= hours:
        return finding(
            code, ref, "hold", "待核催派", evidence, "核对轨迹和未结工单后交物流处理。尚未向承运商催派。"
        )
    return finding(code, ref, "ok", "时限内", evidence, "持续跟踪下一条轨迹。")


def line_scope(records):
    """Map external order lines exactly. A partial quantity needs separate WMS evidence."""
    result = {}
    for row in records:
        key = identifier(row.get("outer_oi_id"))
        sku = identifier(row.get("sku_id"))
        qty = whole(row.get("qty"))
        if not key or not sku or not qty or key in result:
            return {}
        result[key] = (sku, qty)
    return result


def after_sale(code, so, order, refunds, stops, own_shop, dispatch):
    lines = items(order)
    package = identifier(order.get("package_no"))
    waybill = identifier(order.get("l_id"))
    status = short(order.get("status"))
    evidence = f"原单 {so} · {status} · 包裹 {package or '缺失'}"
    unknown = lambda reason: finding(code, so, "unknown", "原单与售后待查", evidence, reason)
    if (
        not lines
        or len(refunds) > 1
        or status
        not in ("WaitPay", "WaitConfirm", "Delivering", "WaitOuterSent", "WaitFConfirm", "Sent", "Cancelled")
    ):
        return unknown("多次售后、拆合单或异常状态要逐单核实。")
    originals = line_scope(lines)
    if not originals:
        return unknown("原单行缺明细编号、数量或有重号，请按平台原行核实。")
    if not refunds:
        if all(row.get("refund_status") == "none" for row in lines) and not stops.get(so):
            return finding(code, so, "ok", "无售后信号", evidence, "没有触发条件，不执行外部动作。")
        return unknown("原单存在售后信号但缺售后详情，按原号回查。")
    refund = refunds[0]
    as_id = identifier(refund.get("as_id"))
    selected = line_scope(items(refund))
    if (
        not as_id
        or not identifier(order.get("o_id"))
        or identifier(refund.get("o_id")) != identifier(order.get("o_id"))
        or not selected
        or not selected.items() <= originals.items()
    ):
        return unknown("内部单、外部明细行、SKU 或数量不能一一对应。行内部分数量先核拆分，禁止整单取消。")
    targets = {
        short(row.get("refund_status")) for row in lines if identifier(row.get("outer_oi_id")) in selected
    }
    if len(targets) != 1 or any(
        row.get("refund_status") != "none"
        for row in lines
        if identifier(row.get("outer_oi_id")) not in selected
    ):
        return unknown("退款行状态不同，或其他商品也有售后信号，不能合并办理。")
    partial = len(selected) != len(originals)
    detail = "、".join(sorted(selected))[:140]
    scope = f"指定 {len(selected)} / {len(originals)} 行" if partial else "整单"
    evidence += f" · 售后 {as_id} · {scope}"
    erp = short(refund.get("status"))
    platform = short(refund.get("shop_status"))
    if platform == "CLOSED" and targets == {"closed"} and erp == "Cancelled":
        if stops.get(so) or short(refund.get("intercept_status")):
            return finding(
                code,
                so,
                "watch",
                "售后已撤销，拦截待核",
                evidence,
                "核对仓方是否已停发。禁止直接放行或重新提交。",
            )
        return finding(code, so, "ok", "售后已撤销", evidence, "核对已有拦截是否需撤回，不另行提交。")
    paid = platform == "SUCCESS" and erp == "Confirmed" and targets == {"success"}
    waiting = (
        platform
        in ("WAIT_SELLER_AGREE", "WAIT_BUYER_RETURN_GOODS", "WAIT_SELLER_CONFIRM_GOODS", "SYNC_SUCCESS")
        and erp in ("WaitConfirm", "Confirmed")
        and targets == {"waiting"}
    )
    if not (paid or waiting):
        return unknown("售后、原单和平台状态未知或冲突。不得自动通知、放行或重提。")
    if code == "09.16":
        asked = decimal(refund.get("buyer_apply_refund"), 2)
        expected = decimal(refund.get("refund"), 2)
        actual = decimal(refund.get("receive_refund"), 2)
        evidence = f"售后 {as_id} · {platform} · 申请 ¥{display(asked)} · 应退 ¥{display(expected)} · 实退 {('¥' + display(actual)) if actual is not None else '缺失'}"
        if waiting and not actual:
            return finding(
                code, so, "hold", "暂不通知", evidence, "同步或受理不能替代实退。等待平台支付结果。"
            )
        if not paid or not actual or expected != actual:
            return finding(
                code,
                so,
                "unknown",
                "实退金额待核",
                evidence,
                "补足平台成功终态和实退款凭证。申请额与商家承担额不能代替实退。",
            )
        return finding(
            code,
            so,
            "watch",
            "可复核通知草稿",
            evidence,
            f"草稿 · 平台显示本次退款 ¥{actual:.2f} 已处理，实际到账时间以支付渠道为准。发送前核对联系权限及历史消息。",
        )
    if status == "Sent" and not waybill or status != "Sent" and waybill:
        return unknown("发货状态与运单不符，先查原始出库凭证。")
    requested = short(refund.get("intercept_status"))
    if requested:
        evidence += f" · 拦截字段 {requested}"
    acknowledgements = stops.get(so, [])
    if acknowledgements:
        ack = acknowledgements[0]
        proof = identifier(ack.get("receipt"))
        if (
            len(acknowledgements) != 1
            or not proof
            or not identifier(ack.get("warehouse"))
            or identifier(ack.get("warehouse")) != identifier(dispatch.get("warehouse"))
            or identifier(dispatch.get("package")) != package
            or not package
            or package != identifier(ack.get("package"))
        ):
            return unknown("停发凭证与包裹不一致或不唯一，冻结重提，按原单核实。")
        evidence += f" · 仓库 {identifier(ack.get('warehouse'))} · 仓单 {proof}"
        if partial:
            if (
                ack.get("state") == "已停指定行"
                and status in ("Delivering", "WaitOuterSent", "WaitConfirm", "WaitFConfirm")
                and line_scope(items(ack, "stopped_lines")) == selected
            ):
                return finding(
                    code,
                    so,
                    "ok",
                    "指定停发行相符",
                    evidence,
                    f"仓单只覆盖 {detail}。其余行按原单复核，不整单取消。",
                )
            return unknown("部分退款与仓单停发明细不相符，核准剩余行，禁止整单取消。")
        if ack.get("state") == "已停发" and status == "Cancelled" and not items(ack, "stopped_lines"):
            return finding(code, so, "ok", "停发凭证与取消单相符", evidence, "核对仓库记录并保留凭据。")
        return finding(
            code, so, "unknown", "原停发申请待查", evidence, "仓单和原单未形成一致终态，只按原号查询。"
        )
    if requested:
        return finding(
            code,
            so,
            "unknown",
            "存在拦截记录",
            evidence,
            "核实原申请及最终处置，不将拦截字段当作仓库停发凭证。",
        )
    if status == "Sent":
        if paid:
            return finding(
                code,
                so,
                "watch",
                "已发货且退款已处理",
                evidence + " · " + waybill,
                "核对退件或免退协议，不发起仓内停发。",
            )
        return finding(
            code,
            so,
            "hold",
            "转承运商核实" if code == "10.03" else "已出库，仓内无法停发",
            evidence + " · " + waybill,
            "先查在途状态与已有申请，再决定是否联系承运商。",
        )
    if status == "Cancelled" and partial:
        return unknown("仅部分行退款，但整单已取消，请优先复核其他商品。")
    if status == "Cancelled":
        return unknown("订单已取消但缺停发回执，不能认定拦截成功。")
    if not package or status == "WaitPay":
        return unknown("核实付款状态、出库任务和包裹编号。")
    if partial:
        detail_note = (
            "自有商城可在确认退款成功后按原行核验发货拦截。"
            if own_shop and paid
            else "先查平台处理权限及退款状态。"
        )
        return finding(
            code,
            so,
            "hold",
            "仅核指定行，禁止整单取消",
            evidence,
            f"目标明细 {detail}。{detail_note}其余商品不纳入停发。",
        )
    if own_shop and code == "10.03" and paid:
        return finding(
            code,
            so,
            "hold",
            "整单退款，核对取消条件",
            evidence,
            "先查原单和仓库出库状态，自有商城整单取消需另行审批和授权。",
        )
    return finding(
        code,
        so,
        "hold",
        "待复核拦截申请" if code == "10.03" else "待仓库确认停发",
        evidence,
        "先查同包裹既有申请，转仓库确认，未向外部提交。"
        if code == "10.03"
        else "按包裹核实拣货与出库记录，等待仓方停发回执。",
    )


def orders(code, ledger, scope, source, aux, when):
    by_so = lambda r: identifier(r.get("so_id"))
    heads = unique(source["order"], by_so)
    refunds = unique(source.get("refund", []), by_so)
    tracking = unique(items(aux, "tracking"), lambda r: (by_so(r), identifier(r.get("l_id"))))
    stops = unique(items(aux, "stops"), by_so)
    dispatches = unique(items(aux, "dispatches"), by_so)
    bills = Counter(identifier(r.get("l_id")) for r in source["order"])
    pkg = Counter(identifier(r.get("package_no")) for r in source["order"])
    proofs = Counter(identifier(r.get("receipt")) for r in items(aux, "stops"))
    after_ids = Counter(identifier(r.get("as_id")) for r in source.get("refund", []))
    for so in scope["so_ids"]:
        order = single(heads, so)
        lines = items(order)
        bill = identifier(order.get("l_id"))
        pack = identifier(order.get("package_no"))
        if (
            not lines
            or any(
                identifier(x.get("sku_id")) not in ledger
                or (x.get("i_id") and short(x.get("i_id")) != ledger[identifier(x["sku_id"])].style.code)
                for x in lines
            )
            or (bill and bills[bill] != 1)
            or (pack and pkg[pack] != 1)
        ):
            yield finding(
                code,
                so,
                "unknown",
                "订单范围待核",
                "缺少唯一原单，或存在跨款、拆合包裹。",
                "按店铺、原单与 SKU 明细重新核实。",
            )
        elif code == "10.06":
            yield logistics(so, order, tracking, when)
        elif any(after_ids[identifier(r.get("as_id"))] != 1 for r in refunds.get(so, [])) or any(
            proofs[identifier(r.get("receipt"))] != 1 for r in stops.get(so, [])
        ):
            yield finding(
                code,
                so,
                "unknown",
                "回执归属冲突",
                "存在重复售后号或停发凭证。",
                "按原号复核，禁止重复处理。",
            )
        else:
            yield after_sale(
                code,
                so,
                order,
                refunds.get(so, []),
                stops,
                aux.get("shop_kind") == "自有商城",
                single(dispatches, so),
            )


def run(s, doc, code, now):
    require(
        doc.get("format") == FORMAT
        and doc.get("style") == s.code
        and type(doc.get("revision")) is int
        and doc["revision"] == s.revision,
        "仅支持本款当前版本的合成回放包。",
    )
    when = moment(doc.get("at"))
    require(when and when <= now + timedelta(minutes=1), "回放时间缺失或晚于当前时间。")
    scope = make_scope(doc.get("scope"))
    ledger = {x.code: x for x in s.skus.select_related("style").filter(code__in=scope["sku_ids"])}
    require(ledger and set(ledger) == set(scope["sku_ids"]), "回放包包含本款以外的 SKU。")
    aux = doc.get("supplement")
    packets = doc.get("responses")
    require(isinstance(aux, dict) and isinstance(packets, dict), "缺少补充凭证或合成响应。")
    codes = list(JST) if code == "jst" else [code]
    if any(c in ("05.05", "10.03", "10.05", "10.06", "09.16") for c in codes):
        require(whole(aux.get("shop_id")) == scope["shop_id"], "补充凭证与查询店铺不符，请先核对店铺范围。")
    needed = list(dict.fromkeys(k for c in codes for k in JST[c]))
    source, errors, counts = {}, {}, []
    for k in needed:
        try:
            source[k] = replay(k, scope, packets.get(k))
        except Problem as e:
            errors[k] = str(e)
        counts.append(
            {
                "key": k,
                "pages": len(packets[k]) if k in source else None,
                "name": METHODS[k][0],
                "n": len(source[k]) if k in source else None,
                "error": errors.get(k, ""),
            }
        )
    rows = []
    for c in codes:
        issues = [errors[k] for k in JST[c] if k in errors]
        if issues:
            rows.append(
                finding(
                    c,
                    "查询范围",
                    "unknown",
                    "回放不完整",
                    " ".join(issues),
                    "补齐同一查询的完整响应，不对缺页做业务判断。",
                    **(
                        {"shop": scope["shop_id"]}
                        if c not in ("11.05", "11.06")
                        else {"warehouse": scope["wms_co_id"]}
                        if c == "11.05"
                        else {}
                    ),
                )
            )
            continue
        if c == "11.05":
            results = stock_and_po(ledger, scope, source, aux)
        elif c == "11.06":
            results = materials(s, ledger, scope, source, aux)
        elif c == "05.05":
            results = listings(ledger, scope, source, aux)
        else:
            results = orders(c, ledger, scope, source, aux, when)
        for result in results:
            if now - when > timedelta(hours=24):
                result.update(state="unknown", title="快照已过期", next="先补同一时点的新数据再判断。")
            if c in ("05.05", "10.03", "10.05", "10.06", "09.16"):
                result["shop"] = scope["shop_id"]
            if c == "11.05":
                result["warehouse"] = scope["wms_co_id"]
            rows.append(result)
            require(len(rows) <= 550, "超过 550 条核对结果，请拆分。")
    return rows, counts, doc["at"]
