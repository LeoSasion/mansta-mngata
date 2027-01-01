"""Three built-in Django account levels, no additional permission tables."""

import os
import re

from django.contrib.auth import authenticate, get_user_model, login, logout
from django.core.cache import cache
from django.db import transaction

from .common import Problem, admin, event, pick, require, txt

User = get_user_model()


def role(user):
    return "admin" if user.is_superuser else "review" if user.is_staff else "member"


def account(u):
    return {
        "id": u.pk,
        "username": u.username,
        "name": u.first_name or u.username,
        "role": role(u),
        "active": u.is_active,
    }


def local(request):
    return request.META.get("REMOTE_ADDR") in {"127.0.0.1", "::1"} and not request.META.get(
        "HTTP_X_FORWARDED_FOR"
    )


def setup_state(request):
    return {
        "user": account(request.user) if request.user.is_authenticated else None,
        "setup": not User.objects.exists(),
        "local": local(request),
    }


def username(d):
    value = txt(d, "username", "账号", 40)
    require(re.fullmatch(r"[\w.@+-]{2,40}", value), "账号请用 2 到 40 个中文、字母、数字或 ._@+-")
    return value


def password(d):
    p = d.get("password")
    require(isinstance(p, str) and 8 <= len(p) <= 128 and p.strip(), "请使用 8 至 128 位密码。")
    return p


def auth(request, d, mode):
    if mode == "logout":
        logout(request)
        return {}
    if mode == "setup":
        require(local(request), "请先在服务器本机完成首次设置。", 403)
        with transaction.atomic():
            require(not User.objects.exists(), "管理员已经初始化。", 409)
            user = User.objects.create_user(
                username=username(d),
                password=password(d),
                is_staff=True,
                is_superuser=True,
                first_name=txt(d, "name", "姓名", 40, True),
            )
            event(user, None, "初始化", "建立内网管理员。")
            if os.getenv("MNGATA_TRIAL") == "1":
                from .trial import seed

                seed(user)
        login(request, user)
        return setup_state(request)
    addr = request.META.get("REMOTE_ADDR", "")
    key = "mngata-login-" + addr
    require(cache.get(key, 0) < 12, "尝试过多，请两分钟后再试。", 429)
    user = authenticate(request, username=username(d), password=password(d))
    if user is None:
        cache.set(key, cache.get(key, 0) + 1, 120)
        raise Problem("账号或密码有误，或账号已停用。", 401)
    cache.delete(key)
    login(request, user)
    return setup_state(request)


def manage(actor, d):
    admin(actor)
    group = d.get("role")
    require(group in ("member", "review", "admin"), "请指定有效权限。")
    if d.get("id"):
        user = pick(User, d.get("id"))
        require(user.pk != actor.pk, "不能从成员页变更自己的权限或状态。")
        if d.get("password"):
            user.set_password(password(d))
        user.is_active = d.get("active") is True
    else:
        name = username(d)
        require(not User.objects.filter(username__iexact=name).exists(), "该账号已存在。", 409)
        user = User(username=name, is_active=d.get("active", True) is True)
        user.set_password(password(d))
    user.is_staff = group in ("admin", "review")
    user.is_superuser = group == "admin"
    user.first_name = txt(d, "name", "显示名", 40, True)
    user.save()
    from .workflow import unassign_ineligible

    unassign_ineligible(actor, user)
    event(actor, None, "成员管理", f"{user.username} · {group} · {'启用' if user.is_active else '停用'}")
    return {"message": "账号已保存。"}
