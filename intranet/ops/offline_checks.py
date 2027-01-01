"""Deterministic per-row checks. 'ok' only means this batch passed the local rules."""

from collections import Counter
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, ROUND_UP, Decimal
from pathlib import Path

from .common import Problem, has_internal_copy, require
from .offline_samples import EXERCISE_EXTRA, FIELDS
from .platform_catalog import SCHEDULE
from .platform_data import decimal, display, finding, moment, short, whole
from .tabular import table


def _columns(code, fields):
    expected = set(FIELDS[code])
    return fields == expected or code in EXERCISE_EXTRA and fields == expected | {EXERCISE_EXTRA[code]}


def intake(code, name, blob):
    header, *lines = table(name, blob, limit=300)
    require(
        lines and len(header) == len(set(header)) and _columns(code, set(header)),
        "请按该项模板填写表头，不要增减列。",
    )
    require(all(len(row) == len(header) for row in lines), "数据列不齐，请保留空列。")
    return [dict(zip(header, row, strict=True)) for row in lines]


def date_of(x):
    try:
        return date.fromisoformat(x[:10]) if len(x) == 10 or x.endswith(" 00:00:00") else None
    except (ValueError, TypeError):
        return None


def present(x):
    return x.lower() not in (
        "",
        "0",
        "无",
        "未授权",
        "否",
        "未确认",
        "未知",
        "缺失",
        "待补",
        "未通过",
        "null",
        "none",
        "-",
        "—",
        "待审",
        "无效",
        "未提供",
        "n/a",
        "待核",
        "未核实",
    )


def amount(x, *, negative=False):
    n = decimal(x, 2, negative)
    require(n is not None, "金额或比例无效，请按两位以内小数填写。")
    return n


def count(x, low=0):
    n = whole(x)
    require(n is not None and n >= low, "件数、时长或规格缺失，请填写有效整数。")
    return n


def check(evidence, issues, step):
    errors = [text for bad, text in issues if bad]
    return ("hold", "、".join(errors), evidence, step) if errors else ("ok", "已过本地检查", evidence, step)


def commerce(code, r, s, now):
    if code == "01.01":
        _, _, style, eligible, end, n, minimum, price, floor = r
        time = moment(end)
        require(time, "报名截止时间无效。")
        return check(
            f"报名价 ¥{price} · 可用 {n} 件 / 需 {minimum} 件 · 截止 {end}",
            [
                (style != s.code, "款号不一致"),
                (eligible != "是", "缺资质"),
                (time <= now, "报名截止"),
                (count(n) < count(minimum, 1), "库存不足"),
                (
                    amount(price) < max(amount(floor), Decimal(s.floor) / 100) or amount(price) == 0,
                    "价格待核",
                ),
            ],
            "复核活动条款与实际可报范围，报名结果待查。",
        )
    if code == "01.02":
        _, base, cut, threshold, discount, stack, floor = r
        base, cut, threshold, discount, floor = map(amount, (base, cut, threshold, discount, floor))
        require(
            base > 0 and cut <= base and stack in ("是", "否") and discount > 0,
            "请核对直减、券额和叠加标记。",
        )
        after = base - cut
        eligible = (after if stack == "是" else base) >= threshold
        if stack == "是":
            effective = after - (discount if eligible else 0)
        else:
            effective = min(after, base - discount) if eligible else after
        minimum = max(floor, Decimal(s.floor) / 100)
        return check(
            f"直减后 ¥{after:.2f} · 券额 ¥{discount:.2f} · 最低组合 ¥{effective:.2f} · 底价 ¥{minimum:.2f}",
            [
                (not eligible, "未达用券门槛"),
                (effective < minimum or effective <= 0, "低于底价"),
                (minimum <= 0, "底价待补"),
            ],
            "按单件先直减后用券，不叠加时取更低价。跨店补贴与多件优惠另核。",
        )
    if code == "01.05":
        _, _, _, gross, rate, cap, proof = r
        gross, rate, cap = map(amount, (gross, rate, cap))
        require(gross and 0 <= rate <= 100 and 0 <= cap <= 100, "价格或百分比不合理。")
        commission = (gross * rate / 100).quantize(Decimal(".01"), rounding=ROUND_HALF_UP)
        return check(
            f"佣金 {rate}% / 上限 {cap}% · 每件佣金 ¥{commission:.2f} · 扣佣后 ¥{gross - commission:.2f}",
            [(rate > cap, "佣金超限"), (not present(proof), "缺推广依据")],
            "确认计佣口径和活动协议，按推广位办理。",
        )
    if code == "01.09":
        _, name, w, h, a, b, version, expected, auth = r
        w, h, a, b = (count(v, 1) for v in (w, h, a, b))
        return check(
            f"{name} · {w} × {h} · 目标 {a}:{b} · {version} / {expected}",
            [
                (w * b != h * a, "比例不符合"),
                (not present(version) or version != expected, "版本不一致"),
                (
                    Path(name).suffix.lower() not in {".png", ".jpg", ".jpeg", ".webp"}
                    or any(c in name for c in "/\\:"),
                    "名称或类型待核",
                ),
                (not present(auth), "缺授权"),
            ],
            "本次核对清单标称规格，上传前再验原文件与平台要求。",
        )
    if code == "02.03":
        _, face, voice, expiry, training, person, control, stop = r
        day = date_of(expiry)
        return check(
            f"授权到期 {expiry} · 接管 {control} · 停播 {stop}",
            [
                (not present(face) or not present(voice), "形象或声音缺授权"),
                (not day or day < now.date(), "授权期限不足"),
                (not present(training) or not present(person), "素材或值班人缺失"),
                (control != "通过" or stop != "通过", "接管或停播未通过"),
            ],
            "由值班人实际演练接管与停播，模型训练和开播放在授权平台。",
        )
    if code == "02.04":
        _, _, approved, link, stock, qty, price, limit = r
        return check(
            f"审核 {approved} · 可用 {stock} 件 / 需 {qty} 件 · 讲解价 ¥{price}",
            [
                (approved != "是" or link != "是", "审核或链接待核"),
                (count(stock) < count(qty, 1), "库存不足"),
                (
                    amount(price) < max(amount(limit), Decimal(s.floor) / 100) or not amount(price),
                    "讲解价异常",
                ),
            ],
            "在直播间按商品编号逐项复核，商品审核与直播挂车分别回查。",
        )
    if code == "02.06":
        _, version, base, old, new, proof, limit = r
        return check(
            f"{base} → {version} · {old[:90]} → {new[:90]} · {len(new)} 字",
            [
                (not present(version) or version != base, "编辑基线过期"),
                (not present(old) or not present(new) or old == new, "缺少有效差异"),
                (not present(proof), "缺依据"),
                (len(new) > count(limit, 1), "超过字数"),
                (has_internal_copy(new), "含内部数据"),
            ],
            "保留原卖点和证据，经审核后再更新对应字段。",
        )
    raise Problem("未知业务。")


def finance(code, r, now):
    if code == "12.02":
        _, cash, spent, alert, days, budget = r
        cash, spent, budget = map(amount, (cash, spent, budget))
        alert, days = count(alert, 1), count(days, 1)
        require(alert <= days <= 365 and spent, "缺少七天消耗，或预警天数大于目标天数。")
        duration = cash * 7 / spent
        daily = spent / 7
        gap = max(Decimal(0), (days * spent / 7 - cash).quantize(Decimal(".01"), rounding=ROUND_UP))
        needed = duration <= alert
        evidence = f"日均 ¥{daily:.2f} · 可投 {duration:.2f} 天 · 目标缺口 ¥{gap:.2f} · 预算 ¥{budget:.2f}"
        if not needed:
            return "ok", "余额在阈值以上", evidence, "按七日平均消耗估算，暂不申请。"
        return (
            "hold" if gap > budget else "watch",
            "预算不足" if gap > budget else "余额预警",
            evidence,
            f"申请建议上限 ¥{min(budget, gap):.2f}，由财务复核，不自动充值。",
        )
    if code == "12.03":
        _, shop, payee, applicant, gross, locked, ongoing, request, limit, ref = r
        gross, locked, ongoing, request, limit = map(amount, (gross, locked, ongoing, request, limit))
        free = gross - locked - ongoing
        return check(
            f"{shop} · 可用 ¥{free:.2f} · 本次 ¥{request:.2f} · 限额 ¥{limit:.2f}",
            [
                (not present(payee) or not present(shop) or payee != applicant, "主体或店铺不符"),
                (not request or request > free or request > limit, "额度异常"),
                (not present(ref), "缺审批依据"),
            ],
            "本表假定冻结额与已申请未结互不重叠。按平台可提现额和签批原件再次复核。",
        )
    _, period, _, booked, credit, debit, fee, local = r
    credit, debit, fee = map(amount, (credit, debit, fee))
    local = amount(local, negative=True)
    net = credit - debit - fee
    return check(
        f"账期 {period} · 收支扣费后 ¥{net:.2f} · 内部 ¥{local:.2f} · 差额 ¥{net - local:+.2f}",
        [
            (
                not date_of(period) or date_of(period) != date_of(booked) or date_of(period) > now.date(),
                "账期不匹配",
            ),
            (credit and debit, "收支方向冲突"),
            (net != local, "净额不一致"),
        ],
        "按原流水复核。模板支出和手续费均填正数，已含手续费的支出不可重复扣费。",
    )


def contacts(code, r, now):
    if code == "08.01":
        _, owner, auth, n, cap, mode = r
        return check(
            f"预计 {n} 人 · 容量 {cap} 人 · {mode}",
            [
                (not present(owner) or not present(auth), "群主或授权不足"),
                (count(n, 1) > count(cap, 1), "群容量不足"),
                (mode != "自愿入群", "需自愿入群"),
            ],
            "群主查重后交付自愿入群入口，不自动建群或拉人。",
        )
    _, use, auth, until, optout, last, minimum, *extra = r
    wanted = {"08.02": "好友邀请", "08.06": "签收关怀", "09.05": "营销活动"}[code]
    expiry = moment(until)
    history = moment(last)
    min_hours = count(minimum, 1)
    require(min_hours <= 8760, "请核对触达间隔。")
    issues = [
        (optout != "否", "已退订或不明"),
        (use != wanted or not present(auth), "用途未授权"),
        (not expiry or expiry <= now, "授权过期或缺失"),
        (
            last != "无" and (not history or (now - history).total_seconds() < 3600 * min_hours),
            "触达过密或历史不明",
        ),
    ]
    if code == "08.02":
        issues.append((extra[0] != "是", "无主动意愿"))
    elif code == "08.06":
        signed = moment(extra[0])
        issues.append((not present(extra[1]) or not signed or signed > now, "缺有效签收"))
    else:
        issues.append(
            (not present(extra[0]) or not moment(extra[1]) or moment(extra[1]) <= now, "优惠依据无效")
        )
    return check(
        f"{wanted} · 最近触达 {last} · 间隔要求 {minimum} 小时 · 退订 {optout}",
        issues,
        "只筛本批候选，实际联系前须重新核验跨渠道记录和最新意愿。",
    )


def schedules(code, rows, now):
    slots = []
    for r in rows:
        start = moment(r["开始时间"])
        end = moment(r["结束时间"])
        resources = {("日程资源", r["日程资源"])}
        if code == "13.02":
            resources.add(("候选人", r["候选人代号"]))
        slots.append((start, end, resources))
    result = []
    ids = Counter(r["事项编号"] for r in rows)
    for i, r in enumerate(rows):
        start, end, resources = slots[i]
        ref = r["事项编号"]
        if (
            not start
            or not end
            or start >= end
            or not all(present(x[1]) for x in resources)
            or not present(ref)
            or ids[ref] != 1
        ):
            result.append(
                finding(
                    code,
                    ref,
                    "unknown",
                    "日程要素不完整",
                    "重复编号、时间或资源异常。",
                    "核对起止时间、编号和资源。",
                )
            )
            continue
        overlap = any(
            j != i and res & resources and a and b and a < b and a < end and b > start
            for j, (a, b, res) in enumerate(slots)
        )
        issues = [(start <= now, "已过开始时间"), (overlap, "同批资源冲突")]
        if code == "01.10":
            due = moment(r["预计交付"])
            inspection = whole(r.get("验收天数", "0"))
            if inspection is None or not 0 <= inspection <= 365 or (inspection and due and due.year >= 9999):
                issues.append((True, "请核实验收天数"))
            elif inspection and due:
                due += timedelta(days=inspection)
            stock = whole(r["可用件数"])
            goal = whole(r["目标件数"])
            issues.extend(
                [
                    (not due or due > start, "交期不符"),
                    (not goal or stock is None or stock < goal, "库存不符"),
                    (r["可改档"] != "是", "锁期或不明"),
                ]
            )
        elif code == "13.02":
            issues.append((r["同意邀约"] != "是" or not present(r["岗位"]), "岗位或意愿待核"))
        else:
            issues.extend(
                [(r["人工审核"] != "通过", "审核未通过"), (not present(r["授权凭证"]), "缺使用授权")]
            )
            if code == "07.01":
                issues.append((not present(r["成片编号"]), "缺成片编号"))
            else:
                issues.append(
                    (
                        r["渠道"] not in ("企微朋友圈", "视频号")
                        or not present(r["可见范围"])
                        or not present(r["素材编号"]),
                        "渠道或范围待核",
                    )
                )
        status, title, evidence, todo = check(
            f"{r['日程资源']} · {r['开始时间']} 至 {r['结束时间']}"
            + (f" · 预计交付 {r['预计交付']} · 验收 {r['验收天数']} 天" if "验收天数" in r else ""),
            issues,
            "仅通过当前表内冲突检查，外部日历和渠道状态另查。",
        )
        extra = {}
        if status == "ok":
            label = {
                "01.10": "活动复核",
                "13.02": "面试 · " + r.get("岗位", ""),
                "07.01": "短片发布复核",
                "08.04": r.get("渠道", "") + "排期复核",
            }[code]
            extra = {
                "event": {
                    "start": start.isoformat(),
                    "end": end.isoformat(),
                    "label": label + " · " + r["日程资源"],
                }
            }
        result.append(finding(code, ref, status, title, evidence, todo, **extra))
    return result


def weather(rows, now):
    regions = {r["地区"] for r in rows}
    stamps = {r["发布时间"] for r in rows}
    require(
        len(regions) == 1 and present(rows[0]["地区"]) and len(stamps) == 1,
        "请分地区、同一发布时间上传一份预报。",
    )
    stamp = moment(rows[0]["发布时间"])
    require(stamp and 0 <= (now - stamp).total_seconds() <= 86400, "预报签发时间缺失、过期或晚于当前时间。")
    days = [now.date() + timedelta(days=i) for i in range(15)]
    actual = [date_of(r["日期"]) for r in rows]
    require(all(d in days for d in actual), "日期需在今天起连续 15 天内。")
    out = []
    for day in days:
        ref = f"{rows[0]['地区']} / {day}"
        if actual.count(day) != 1:
            out.append(
                finding(
                    "03.08",
                    ref,
                    "unknown",
                    "日期重复或缺失",
                    "无法取得当天的唯一预报。",
                    "请补齐当日数据，不做插值。",
                )
            )
            continue
        r = rows[actual.index(day)]
        lo = decimal(r["最低温"], 1, negative=True)
        hi = decimal(r["最高温"], 1, negative=True)
        weather = r["天气"]
        if lo is None or hi is None or not -95 <= lo <= hi <= 65 or not present(weather):
            out.append(
                finding("03.08", ref, "unknown", "预报值异常", "温度或天气字段不完整。", "核实预报原表。")
            )
            continue
        hints = []
        if lo <= 8:
            hints.append("低温，复核保暖款陈列")
        if "雨" in weather or "雪" in weather:
            hints.append("有降水，核对防潮包装")
        out.append(
            finding(
                "03.08",
                ref,
                "watch" if hints else "ok",
                f"{weather[:30]} · {display(lo)} 至 {display(hi)} ℃",
                f"签发 {r['发布时间']} · 仅检查所给表格",
                "，".join(hints) or "天气资料齐备。",
            )
        )
    return out


def receipt(r, links):
    vendor, key, obj, echo, target, ack, status = r
    evidence = (
        f"业务对象 {obj} · 回执对象 {target or '缺失'} · 状态 {status or '缺失'} · 凭证 {ack or '缺失'}"
    )
    if not present(obj) or echo != key or obj != target or (ack and links[vendor, ack] > 1):
        return "unknown", "原号或对象不一致", evidence, "按原系统原请求号回查并冻结重发，不能借用其他回执。"
    if status == "成功" and present(ack):
        return "ok", "模拟终态匹配", evidence, "仅与导入记录相符，外部结果须查权威来源。"
    if status == "失败" and present(ack):
        return "hold", "模拟失败回执", evidence, "核实失败原因及是否有副作用，禁止自动重发。"
    return "unknown", "缺少唯一终态", evidence, "保持待查，只按原号回查，不新建请求。"


KEYS = {"01.01": 3, "01.05": 3, "01.09": 2, "02.04": 2, "12.04": 3, "14.15": 2}


def run(code, rows, s, now):
    fields = FIELDS[code]
    require(
        isinstance(rows, list)
        and 1 <= len(rows) <= 300
        and all(isinstance(r, dict) and set(r) == set(rows[0]) for r in rows)
        and _columns(code, set(rows[0])),
        "请提交 1 至 300 行完整合成表。",
    )
    extra = EXERCISE_EXTRA.get(code)
    if extra and extra in rows[0]:
        fields = [*fields, extra]
    values = [[short(r[k], 120) for k in fields] for r in rows]
    clean = [dict(zip(fields, r, strict=True)) for r in values]
    if code in SCHEDULE:
        return schedules(code, clean, now)
    if code == "03.08":
        return weather(clean, now)
    if extra and extra in rows[0]:
        values = [r[:-1] for r in values]
    depth = KEYS.get(code, 1)
    keys = Counter(tuple(r[:depth]) for r in values)
    links = Counter((r[0], r[5]) for r in values) if code == "14.15" else {}
    applications = Counter((r[1], r[2]) for r in values) if code == "12.03" else {}
    output = []
    for i, r in enumerate(values, 2):
        ref = " / ".join(r[:depth])
        try:
            require(all(present(x) and len(x) <= 75 for x in r[:depth]), "缺少业务主键或主键过长。")
            require(keys[tuple(r[:depth])] == 1, "同一业务编号重复，禁止按多条处理。")
            if code == "14.15":
                decision = receipt(r, links)
            elif code.startswith("12."):
                if code == "12.03":
                    require(applications[r[1], r[2]] == 1, "同店、同主体多笔申请，请先核计累计可用额。")
                decision = finance(code, r, now)
            elif code.startswith(("08.", "09.")):
                decision = contacts(code, r, now)
            else:
                decision = commerce(code, r, s, now)
            row = clean[i - 2]
            if extra and extra in row:
                state, title, evidence, todo = decision
                value = row[extra]
                gates = {
                    "02.03": ("是", "口播未审，转人工接管"),
                    "02.04": ("是", "旧活动未结束或待确认"),
                    "02.06": (row.get("商品编号"), "商品编号不一致"),
                    "08.06": ("否", "争议未排除，暂停关怀"),
                    "12.04": (row.get("账期"), "缺少指定账期"),
                }
                expected, reason = gates[code]
                if not value or value != expected:
                    title = reason if state == "ok" else title + "、" + reason
                    state = "hold"
                decision = (state, title, f"{evidence} · {extra} {value or '缺失'}", todo)
            output.append(finding(code, ref, *decision))
        except Problem as e:
            output.append(
                finding(
                    code,
                    f"第 {i} 行 · {ref[:165]}",
                    "unknown",
                    "需核对数据",
                    str(e),
                    "按原始资料更正后再核对，不重复提交。",
                )
            )
    return output
