"""Local downloads only. Calendar files contain neither addressees nor an invitation action."""

import copy
import hashlib
import io
import json
import zipfile
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from . import bridge, jst_sample, rehearsal
from .common import pick, require, txt
from .models import Style
from .offline_samples import FIELDS
from .platform_catalog import JST, PLANS
from .platform_data import STATES, clock
from .tabular import csv_bytes


def event_text(value):
    return (
        value.replace("\\", "\\\\")
        .replace(",", "\\,")
        .replace(";", "\\;")
        .replace("\n", "\\n")
        .replace("\r", "")
    )


def fold(line):
    parts = []
    segment = b""
    for char in line:
        encoded = char.encode("utf-8")
        if len(segment) + len(encoded) > 75:
            parts.append(segment)
            segment = b" "
        segment += encoded
    return b"\r\n".join([*parts, segment])


def ical(run):
    local = timezone(timedelta(hours=8))

    def utc(text):
        return (
            datetime.fromisoformat(text)
            .replace(tzinfo=local)
            .astimezone(timezone.utc)
            .strftime("%Y%m%dT%H%M%SZ")
        )

    stamp = run["created"].astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//MNGATA//Offline rehearsal//ZH",
        "CALSCALE:GREGORIAN",
    ]
    for r in run["rows"]:
        if r["state"] != "ok" or not r.get("event") or not r["current"]:
            continue
        e = r["event"]
        if datetime.fromisoformat(e["start"]) <= clock():
            continue
        uid = hashlib.sha256(f"{run['style']}-{run['revision']}-{r['code']}-{r['ref']}".encode()).hexdigest()[
            :32
        ]
        lines.extend(
            [
                "BEGIN:VEVENT",
                f"UID:{uid}@trial.mngata.invalid",
                f"SEQUENCE:{run['id']}",
                f"DTSTAMP:{stamp}",
                f"DTSTART:{utc(e['start'])}",
                f"DTEND:{utc(e['end'])}",
                "STATUS:TENTATIVE",
                "TRANSP:TRANSPARENT",
                f"SUMMARY:{event_text('【合成演练】' + e['label'])}",
                "DESCRIPTION:仅为本地排期核对。未联系任何人或发布内容。",
                "END:VEVENT",
            ]
        )
    require("BEGIN:VEVENT" in lines, "没有通过检查且仍有效的未来日程。")
    return b"\r\n".join(fold(x) for x in [*lines, "END:VCALENDAR", ""])


def catalog_csv():
    labels = [
        "编号",
        "业务",
        "分类",
        "建议路径",
        "平台举例",
        "本机合成检查",
        "API 实施范围",
        "有人值守的 RPA 与人工边界",
        "需提供的权限及资料",
        "验收依据",
    ]
    return csv_bytes(
        [
            labels,
            *[
                [
                    row[k]
                    for k in (
                        "code",
                        "name",
                        "group",
                        "approach",
                        "channel",
                        "local",
                        "api",
                        "rpa",
                        "needs",
                        "proof",
                    )
                ]
                for row in bridge.entries()
            ],
        ]
    )


def sample_csv(code, data):
    # The synthetic net amount can be negative. Serialize it as a number, not untrusted formula text.
    return csv_bytes(
        [
            FIELDS[code],
            *[[Decimal(row[f]) if f == "内部净额" else row[f] for f in FIELDS[code]] for row in data],
        ]
    )


def exercise_pack(style):
    """Regenerate dated exercises for the selected trial style. No uploads or past reports."""
    now = clock()
    before = jst_sample.sample(style, now)
    after = jst_sample.sample(style, now, True)
    gap = copy.deepcopy(before)
    gap["responses"]["order"][0]["response"]["data"]["has_next"] = True
    other = copy.deepcopy(before)
    other["responses"]["map"][0]["response"]["data"]["datas"][0]["shop_id"] += 1
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(
            "说明.txt",
            (
                f"本机演练　{style.code}　V{style.revision}　{before['at']}（北京时间）\r\n"
                "全为合成数据，禁止作为正式单据。请用平台协同的导入入口，勿导入账本。\r\n"
                "解压，选择生成时的款式。点「导入回放包」逐个导入聚水潭 JSON，勿上传整个 ZIP。\r\n"
                "01 为初检，02 为同一款补齐凭证。03 故意遗漏订单下一页，04 混入其他店铺的商品映射。"
                "两种异常都应显示待查。\r\n"
                "其余 20 项按编号打开「接入条件」，使用「导入合成表」读取对应 CSV。不要改动表头。\r\n"
                "时间敏感数据请当天重新生成。聚水潭快照超过 24 小时后只作历史核对。"
            ).encode("utf-8-sig"),
        )
        for name, data in [
            ("01-初检", before),
            ("02-补证", after),
            ("03-订单缺页", gap),
            ("04-映射跨店", other),
        ]:
            archive.writestr(f"聚水潭/{name}.json", json.dumps(data, ensure_ascii=False, indent=2).encode())
        for code in FIELDS:
            archive.writestr(f"合成表/{code}.csv", sample_csv(code, bridge.sample_data(style, code, now)))
    return buf.getvalue()


def generate(kind, q):
    if kind == "catalog":
        return catalog_csv(), "text/csv", "27项业务接入清单.csv"
    bridge.trial_only()
    if kind == "exercises":
        s = pick(Style, q.get("style"))
        return exercise_pack(s), "application/zip", f"本机演练-27项-{s.code}.zip"
    if kind == "sample":
        s = pick(Style, q.get("style"))
        code = txt(q, "code", "业务", 12)
        require(code in PLANS or code == "jst", "没有对应的合成模板。")
        data = bridge.sample_data(s, code, clock())
        if code in JST or code == "jst":
            return (
                json.dumps(data, ensure_ascii=False, indent=2).encode(),
                "application/json",
                f"聚水潭合成回放-{s.code}.json",
            )
        return sample_csv(code, data), "text/csv", f"合成模板-{code}-{s.code}.csv"
    require(kind in ("results", "schedule", "prefill"), "没有对应下载。", 404)
    run = bridge.detail(q.get("run"))
    if kind == "prefill":
        return rehearsal.packet(run), "application/zip", f"本机合成预填-{run['id']}.zip"
    if kind == "schedule":
        return ical(run), "text/calendar; charset=utf-8", f"合成排期-{run['id']}.ics"
    labels = [
        "合成核对批次",
        "快照时间",
        "业务编号",
        "业务",
        "对象",
        "店铺 ID",
        "仓库 ID",
        "前次状态",
        "本次核对",
        "结论",
        "依据",
        "下一步",
        "复核任务",
        "任务状态",
        "有效性",
        "模拟请求号",
        "回查进度",
    ]
    info = bridge.role_map()
    rows = [
        [
            run["id"],
            run["observed"],
            row["code"],
            info[row["code"]]["name"],
            row["ref"],
            row.get("shop", ""),
            row.get("warehouse", ""),
            STATES.get(row["was"], ""),
            STATES[row["state"]],
            row["title"],
            row["evidence"],
            row["next"],
            row["ticket"],
            row["ticket_status"],
            "当前" if row["current"] else "历史",
            row.get("tracking") or row.get("request", ""),
            row.get("track_state", "") if row.get("response_run") or row.get("can_prepare") else "",
        ]
        for row in run["rows"]
    ]
    return csv_bytes([labels, *rows]), "text/csv", f"合成核对-{run['id']}.csv"
