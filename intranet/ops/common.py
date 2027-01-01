import re
from datetime import date
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation

from django.utils import timezone

from .models import Event, Style


class Problem(Exception):
    def __init__(self, message, status=400):
        self.status = status
        super().__init__(message)


def require(ok, message, status=400):
    if not ok:
        raise Problem(message, status)


def has_internal_copy(*values):
    text = "\n".join(values)
    return bool(
        re.search(
            r"底价|最低到手|成本价|单件成本|单件贡献|内定价|利润率|毛利率|(?:库存|可售|仅剩).{0,7}\d+\s*件",
            text,
        )
    )


def public_copy(*values):
    require(not has_internal_copy(*values), "对客内容含内部经营字段，已阻止带入。请核对文字。")


def reviewer(user):
    require(user.is_staff or user.is_superuser, "请交由复核人或管理员处理。", 403)


def admin(user):
    require(user.is_superuser, "需要管理员权限。", 403)


def txt(data, name, label, length=100, optional=False):
    value = data.get(name, "")
    value = "" if value is None else value
    require(isinstance(value, (str, int, float)) and not isinstance(value, bool), f"{label}格式有误")
    value = str(value).strip()
    require(optional or value, f"请填写{label}")
    require(len(value) <= length and "\x00" not in value, f"{label}请控制在 {length} 字以内，不能含空字符。")
    return value


def num(value, label, low=0, high=1_000_000, digits=0):
    try:
        d = Decimal(str(value).strip().replace("￥", "").replace("¥", ""))
        if not d.is_finite() or not low <= d <= high or d != round(d, digits):
            raise ValueError()
        return int(d) if digits == 0 else d
    except (InvalidOperation, TypeError, ValueError, OverflowError):
        raise Problem(
            f"{label}应在 {low} 到 {high} 之间，" + (f"最多 {digits} 位小数。" if digits else "请填整数。")
        )


def units(d, name="qty", label="件数", low=1, high=100000):
    return num(d.get(name), label, low, high)


def fen(value, label="金额", positive=False):
    return int(num(value, label, Decimal("0.01") if positive else 0, 99999999, 2) * 100)


def yuan(value):
    return f"{Decimal(value) / 100:.2f}"


def rounded(value):
    return int(Decimal(value).to_integral_value(rounding=ROUND_HALF_UP))


def ratio(amount, part, count):
    return rounded(Decimal(amount) * part / count) if count else 0


def day(value, label="日期", future=False):
    try:
        d = date.fromisoformat(str(value).strip()[:10].replace("/", "-"))
    except ValueError:
        raise Problem(f"{label}请按 年-月-日 填写")
    require(
        date(1990, 1, 1) <= d <= (date(2100, 1, 1) if future else timezone.localdate()), f"{label}超出范围"
    )
    return d


def pick(model, pk, **kw):
    obj = model.objects.filter(pk=num(pk, "记录号", 1, 2147483647), **kw).first()
    require(obj, "未找到对应记录，请刷新后重试。", 404)
    return obj


def style_for(data, lock_revision=False):
    s = pick(Style, data.get("style"))
    if lock_revision or "revision" in data:
        require(s.revision == data.get("revision"), "款式版本已变更，请刷新后核对。", 409)
    return s


def event(user, style, action, note, subject=""):
    return Event.objects.create(
        actor=user, style=style, action=action, note=note[:500], subject=str(subject)[:120]
    )


def stale(test):
    require(test, "当前步骤已经处理或状态发生变化，请刷新后确认。", 409)


def optional_list(d, key, label, limit=80):
    a = d.get(key, [])
    require(isinstance(a, list) and len(a) <= limit, f"{label}数量超出范围，最多 {limit} 条。")
    return a
