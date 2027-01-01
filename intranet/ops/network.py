"""Opt-in listener for one local private address, in the existing service process."""

import ipaddress
import os
import socket
import threading

from django.conf import settings

from . import accounts
from .common import event, require

application = None
port = 8818
listener = None
address = None
gate = threading.Lock()


def private_ipv4(s):
    try:
        ip = ipaddress.IPv4Address(s)
        return any(
            ip in ipaddress.ip_network(net) for net in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")
        )
    except ValueError:
        return False


def available():
    return sorted(
        {
            item[4][0]
            for item in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET)
            if private_ipv4(item[4][0])
        }
    )


def local_access(request, d=None):
    accounts.admin(request.user)
    require(
        accounts.local(request) and os.getenv("MNGATA_TRIAL") != "1" and application,
        "请在正式版服务器本机管理共享。",
        403,
    )
    fixed = os.getenv("MNGATA_BIND", "127.0.0.1")
    choices = available()
    global listener, address
    with gate:
        if d is not None:
            require(fixed == "127.0.0.1", "本次由启动参数指定了共享地址。")
            if d.get("action") == "enable":
                from waitress.server import create_server

                ip = d.get("address")
                require(ip in choices and private_ipv4(ip), "请选择本机的内网 IPv4。")
                require(listener is None, "已经开启共享。", 409)
                try:
                    new = create_server(
                        application,
                        map={},
                        host=ip,
                        port=port,
                        threads=4,
                        max_request_body_size=52 * 1024**2,
                        expose_tracebacks=False,
                        ident="MNGATA",
                        channel_timeout=180,
                    )
                except OSError:
                    from .common import Problem

                    raise Problem("无法监听该地址，请核对网络与端口。")
                listener, address = new, ip
                settings.ALLOWED_HOSTS.append(ip)
                threading.Thread(target=listener.run, daemon=True, name="mngata-lan").start()
                event(request.user, None, "内网共享", f"本次进程开始监听 {ip}:{port}")
            elif d.get("action") == "disable" and listener is not None:
                settings.ALLOWED_HOSTS.remove(address)
                listener.close()
                listener.task_dispatcher.shutdown()
                listener, address = None, None
                event(request.user, None, "内网共享", "已关闭共享。")
        active = address if fixed == "127.0.0.1" else fixed
        return {
            "addresses": choices,
            "url": f"http://{active}:{port}/" if active else "",
            "fixed": fixed != "127.0.0.1",
        }
