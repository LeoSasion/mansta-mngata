"""Shared format for local-only checks, never assertions of an external mutation."""

import re
from collections import Counter
from datetime import datetime
from decimal import Decimal, InvalidOperation

from django.utils import timezone

from .common import Problem, require

STATES = {"hold": "暂缓", "unknown": "待查", "watch": "待复核", "ok": "核对通过"}
ID = re.compile(r"[\w ./#+:@()-]{1,100}\Z")
DATE_FORMAT = "%Y-%m-%d %H:%M"


def moment(x):
    if not isinstance(x, str):
        return None
    for fmt in [DATE_FORMAT, DATE_FORMAT + ":%S"]:
        try:
            return datetime.strptime(x, fmt)
        except ValueError:
            pass
    return None


def clock():
    return timezone.localtime().replace(tzinfo=None, second=0, microsecond=0)


def decimal(x, scale=4, negative=False):
    if isinstance(x, bool) or not isinstance(x, (str, int, float, Decimal)):
        return None
    try:
        if not re.fullmatch(r"-?[0-9]{1,12}(?:\.[0-9]{1,10})?", str(x).strip()):
            return None
        d = Decimal(str(x).strip())
        if (d >= 0 or negative) and d == round(d, scale):
            return d
    except (ValueError, InvalidOperation):
        pass
    return None


def whole(x):
    d = decimal(x, 0)
    return int(d) if d is not None else None


def display(x):
    if x is None or x == "":
        return "缺失"
    if isinstance(x, Decimal):
        return format(x.normalize(), "f")
    return str(x)


def short(x, maxlen=100):
    if isinstance(x, bool) or not isinstance(x, (int, str)):
        return ""
    value = str(x).strip()
    require(len(value) <= maxlen and all(ord(c) >= 32 for c in value), "字段过长或含控制字符，请核对文件。")
    return value


def identifier(x):
    v = short(x)
    require(not v or ID.fullmatch(v), "编号格式有误，请使用文字、数字或常见的单号分隔符。")
    return v


def items(row, field="items"):
    a = row.get(field)
    if a is None:
        return []
    require(
        isinstance(a, list) and len(a) <= 300 and all(isinstance(v, dict) for v in a),
        "明细格式不正确或超过 300 行。",
    )
    return a


def finding(code, ref, status, topic, evidence, todo, **extra):
    require(
        status in STATES
        and len(str(ref)) <= 260
        and 0 < len(topic) <= 150
        and len(evidence) <= 850
        and len(todo) <= 600,
        "核对内容超出范围，请分批处理。",
    )
    return {
        "code": code,
        "ref": str(ref) or "缺少编号",
        "state": status,
        "title": topic,
        "evidence": evidence,
        "next": todo,
        **extra,
    }


def summary(rows):
    counts = Counter(r["state"] for r in rows)
    return {k: counts[k] for k in STATES}


def unique(rows, key):
    by = {}
    for r in rows:
        by.setdefault(key(r), []).append(r)
    return by


def single(obj, key):
    values = obj.get(key, [])
    return values[0] if len(values) == 1 else {}


def preview_document(raw):
    import json

    def no_repeat(pairs):
        d = dict(pairs)
        require(len(d) == len(pairs), "文件中存在重复 JSON 字段。")
        return d

    try:

        def invalid(s):
            raise ValueError()

        value = json.loads(
            raw.decode("utf-8-sig"), object_pairs_hook=no_repeat, parse_constant=invalid, parse_float=Decimal
        )
    except (ValueError, UnicodeError, RecursionError, InvalidOperation):
        raise Problem("无法读取回放文件，请用 UTF-8 JSON，金额不要使用科学记数法。")
    require(isinstance(value, dict), "回放包需要 JSON 对象。")
    return value
