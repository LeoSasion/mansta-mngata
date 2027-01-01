"""Portable prefill packets and synthetic receipt matching. No platform interaction."""

import hashlib
import io
import json
import uuid
import zipfile
from collections import Counter

from .common import require
from .models import PlatformCase, RehearsalRequest
from .offline_samples import FIELDS
from .platform_data import clock, identifier, moment
from .tabular import csv_bytes

FIELDS_TO_COPY = {
    "01.01": ("店铺", "活动", "款号", "报名价"),
    "01.05": ("渠道", "推广位", "线上商品", "佣金率百分比"),
    "01.10": ("事项编号", "日程资源", "开始时间", "结束时间"),
}
STATUS = {
    "ready": "可预填",
    "unknown": "仅回查",
    "hold": "回执失败",
    "ok": "回执相符",
    "conflict": "回执冲突",
}
PREFIX = "SIM-LOCAL-"


def digest(values):
    return hashlib.sha256(json.dumps(values, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def attach(code, records, rows, s):
    if code in FIELDS_TO_COPY:
        previous = dict(
            RehearsalRequest.objects.filter(
                case__style=s,
                case__revision=s.revision,
                source="预填-" + code,
                object_ref__in={r["ref"] for r in rows},
            ).values_list("object_ref", "field_digest")
        )
        for source, row in zip(records, rows, strict=True):
            if row["state"] != "ok":
                continue
            values = {k: source[k] for k in FIELDS_TO_COPY[code]}
            if len(row["ref"]) > 120 or any(
                str(x).lstrip().startswith(("=", "-", "+", "@")) for x in values.values()
            ):
                row.update(state="unknown", title="预填字段待核", next="请用短编号和不含公式的文本。")
                row.pop("event", None)
                continue
            earlier = previous.get(row["ref"])
            if earlier and earlier != digest(values):
                row.update(
                    state="unknown",
                    title="预填内容已变化",
                    next="同一对象已有不同的价格、佣金或档期。先核对原号与原回执，暂停新预填。",
                )
                row.pop("event", None)
                continue
            row["prefill"] = values
            row["until"] = source.get("报名截止") or source.get("开始时间")
    if code != "14.15":
        return
    ids = {r["请求号"] for r in records if r["请求号"].startswith(PREFIX)}
    if not ids and not any(x["来源"].startswith("预填-") for x in records):
        return
    cases = {
        x.number: x
        for x in RehearsalRequest.objects.filter(case__style=s, case__revision=s.revision, number__in=ids)
    }
    observed = {
        x.receipt: x.number
        for x in RehearsalRequest.objects.filter(receipt__in={r["回执号"] for r in records if r["回执号"]})
    }
    local = [r for r in records if r["请求号"] in ids or r["来源"].startswith("预填-")]
    ack_counts = Counter(r["回执号"] for r in local if r["回执号"])
    number_counts = Counter(r["请求号"] for r in local)
    for src, row in zip(records, rows, strict=True):
        number = src["请求号"]
        if number not in ids and not src["来源"].startswith("预填-"):
            continue
        item = cases.get(number)
        if item and (number_counts[number] > 1 or ack_counts[src["回执号"]] > 1):
            row.update(
                request=number,
                state="unknown",
                title="同批回执冲突",
                next="同一请求号或回执号重复出现。请核对整批对象，暂停预填。",
                conflict=True,
            )
            continue
        if not item or item.source != src["来源"] or item.object_ref != src["业务对象"]:
            row.update(
                state="unknown",
                title="找不到相符的本地预填记录",
                next="核对原批次、款式、来源、原编号和对象，暂停重发。",
            )
            if item:
                row["request"] = number
            continue
        row["request"] = number
        ack = src["回执号"]
        owner = observed.get(ack)
        if (
            item.state == "conflict"
            or (item.state in ("ok", "hold") and (item.state != row["state"] or item.receipt != ack))
            or (ack and owner and owner != number)
        ):
            row.update(
                state="unknown",
                title="回执与历史冲突",
                next="保留原核对记录，人工核准来源。暂停重新预填。",
                conflict=True,
            )
            continue
        if row["state"] in ("ok", "hold"):
            row["ack"] = ack
            observed[ack] = number
            row["title"] = "本地预填回执匹配" if row["state"] == "ok" else "模拟失败回执"
            row["next"] = (
                "合成回执已关联原预填项，保持原号，不再预填。"
                if row["state"] == "ok"
                else "按原请求核查失败原因，不再预填。"
            )


def record(run, identity):
    records = {identity(x): x for x in run.rows if "prefill" in x}
    if records:
        cases = PlatformCase.objects.filter(
            latest=run, fingerprint__in=set(records), rehearsalrequest__isnull=True
        )
        new = [
            RehearsalRequest(
                case=c,
                source="预填-" + records[c.fingerprint]["code"],
                number=PREFIX + uuid.uuid4().hex[:20].upper(),
                object_ref=records[c.fingerprint]["ref"],
                field_digest=digest(records[c.fingerprint]["prefill"]),
            )
            for c in cases
        ]
        RehearsalRequest.objects.bulk_create(new)
    keyed = [x for x in run.rows if "request" in x]
    if not keyed:
        return
    linked = {
        x.number: x
        for x in RehearsalRequest.objects.filter(
            case__style_id=run.style_id, case__revision=run.revision, number__in={x["request"] for x in keyed}
        )
    }
    for row in keyed:
        req = linked[row["request"]]
        req.checked_by = run
        if row.get("conflict") or (req.state in ("ok", "hold", "conflict") and req.state != row["state"]):
            req.state = "conflict"
        else:
            req.state = row["state"]
            if row.get("ack"):
                req.receipt = row["ack"]
    RehearsalRequest.objects.bulk_update(linked.values(), ["checked_by", "state", "receipt"])


def status(case, run, current):
    item = getattr(case, "rehearsalrequest", None)
    if not item or not current:
        return {}
    return {
        "tracking": item.number,
        "route": item.source,
        "track_state": STATUS[item.state],
        "response_run": item.checked_by_id,
        "available": item.state == "ready",
    }


def allowed(row):
    return (
        row.get("prefill")
        and row.get("available")
        and row.get("current")
        and row["state"] == "ok"
        and (not row.get("until") or moment(row["until"]) > clock())
    )


def waiting(run):
    if run.code != "14.15" or run.style.revision != run.revision:
        return {}
    return {
        item.number: {"source": item.source, "object": item.object_ref}
        for item in RehearsalRequest.objects.filter(
            checked_by=run, state="unknown", case__style_id=run.style_id, case__revision=run.revision
        )
    }


def simulated_response(row, d):
    if row.get("followup"):
        original = row["followup"]
        number = row["request"]
        require(
            number == d.get("request") and original["object"] == d.get("object"),
            "与原请求号或业务对象不符。",
            409,
        )
        ack = identifier(d.get("ack"))
        result = d.get("outcome")
        require(
            ack.startswith("SIM-") and len(ack) > 4 and result in ("成功", "失败"),
            "需要 SIM- 开头的合成回执号和最终状态。",
        )
        return dict(
            zip(
                FIELDS["14.15"],
                [original["source"], number, original["object"], number, original["object"], ack, result],
                strict=True,
            )
        )

    require(
        allowed(row) and row.get("tracking") == d.get("request"),
        "这次预填已过期、已回查或原请求不符，请刷新核对。",
        409,
    )
    require(d.get("values") == row["prefill"], "回读字段与核对表不一致，已中止。")
    result = d.get("outcome")
    require(result in ("成功", "失败", "待查"), "请选择模拟结果。")
    number = row["tracking"]
    ack = "SIM-ACK-" + number[len(PREFIX) :] if result != "待查" else ""
    return dict(
        zip(FIELDS["14.15"], [row["route"], number, row["ref"], number, row["ref"], ack, result], strict=True)
    )


def packet(report):
    rows = [x for x in report["rows"] if allowed(x)]
    require(rows, "没有可预填的当前记录。已回查、已失效或待查的行不重复预填。")
    data = io.BytesIO()
    with zipfile.ZipFile(data, "w", zipfile.ZIP_DEFLATED) as z:
        for code, fields in FIELDS_TO_COPY.items():
            table = [[r["tracking"], *[r["prefill"][k] for k in fields]] for r in rows if r["code"] == code]
            if table:
                z.writestr(f"{code}-合成预填.csv", csv_bytes([["本地请求号", *fields], *table]))
        receipt_data = [[r["route"], r["tracking"], r["ref"], "", "", "", "待查"] for r in rows]
        z.writestr("14.15-回查模板.csv", csv_bytes([FIELDS["14.15"], *receipt_data]))
        z.writestr(
            "演练说明.txt",
            (
                "此包仅供本机演练，未向任何平台提交。字段为内部模板，未与商家后台控件绑定。\r\n"
                "逐行复核价格、佣金、档期与权限。可再次下载同一份文件，不生成新的请求号。\r\n"
                "模拟回查时，保留前三列，填写回执请求号、回执对象、回执号和终态（成功、失败、处理中或待查）。\r\n"
                "通过平台协同的 14.15 导入回查表。已有回查记录的对象不重新预填，待查按原号补充新证据。"
            ).encode("utf-8-sig"),
        )
    return data.getvalue()
