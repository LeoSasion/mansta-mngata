"""Single-process intranet service. Use a specific private IPv4 to opt into LAN access."""

import argparse
import ipaddress
import os
import sys
from pathlib import Path


def lock(directory):
    file = (directory / "service.lock").open("a+b")
    file.seek(0)
    try:
        if os.name == "nt":
            import msvcrt

            msvcrt.locking(file.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl

            fcntl.flock(file, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        sys.exit("此运行目录已有服务在工作，请勿重复启动。")
    return file


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--bind", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8818)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--trial", action="store_true")
    mode.add_argument("--practice", action="store_true", help="独立的本机岗位练习库，默认端口 8820")
    parser.add_argument("--open", action="store_true", dest="open_ui")
    parser.add_argument("--showcase", action="store_true", help="启动后打开官网，员工登录仍使用内网工作台")
    args = parser.parse_args()
    address = ipaddress.IPv4Address(args.bind)
    lan = args.bind != "127.0.0.1"
    if lan and not any(
        address in ipaddress.ip_network(block) for block in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")
    ):
        parser.error("只支持 127.0.0.1 或指定的内网 IPv4 地址。")
    os.environ["MNGATA_PRACTICE"] = "1" if args.practice else "0"
    args.trial = args.trial or args.practice
    if args.trial and lan:
        parser.error("试用库仅供本机使用。")
    root = Path(os.getenv("LOCALAPPDATA", Path.home())) / "MNGATA"
    trial_home = root / "trial"
    practice_home = root / "practice" / "trial"
    if args.trial:
        os.environ["MNGATA_HOME"] = str(practice_home if args.practice else trial_home)
        os.environ["MNGATA_TRIAL"] = "1"
        if args.port == 8818:
            args.port = 8820 if args.practice else 8819
    else:
        os.environ["MNGATA_TRIAL"] = "0"
        if os.getenv("MNGATA_HOME") and Path(os.environ["MNGATA_HOME"]).resolve() in {
            trial_home.resolve(), practice_home.resolve()
        }:
            parser.error("正式版不能连接试用库目录。")
    os.environ["MNGATA_BIND"] = args.bind
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "settings")
    import django

    django.setup()
    from django.conf import settings
    from django.core.management import call_command
    from django.core.wsgi import get_wsgi_application
    from ops import accounts, jobs, network
    from waitress import serve

    local_url = f"http://127.0.0.1:{args.port}/"
    landing = local_url + "showcase/" if args.showcase else local_url
    args.open_ui = args.open_ui or args.showcase
    if args.open_ui:
        import webbrowser

        import httpx

        try:
            existing = httpx.get(local_url + "api/session", timeout=2, trust_env=False).json()
            if (isinstance(existing, dict) and existing.get("trial") is args.trial
                    and existing.get("practice", False) is args.practice and "setup" in existing):
                if args.showcase and not existing.get("showcase"):
                    sys.exit("此端口的服务尚未加载官网，请关闭旧服务后重新启动。")
                webbrowser.open(landing)
                return
        except (httpx.HTTPError, ValueError):
            pass
    with lock(settings.RUNTIME):
        call_command("migrate", interactive=False, verbosity=0)
        if lan and not accounts.User.objects.filter(is_active=True, is_superuser=True).exists():
            sys.exit("请先在 127.0.0.1 完成本机管理员设置。")
        from django.db import transaction
        from ops import workflow

        with transaction.atomic():
            workflow.initialize(accounts.User.objects.filter(is_superuser=True, is_active=True).first())
        jobs.start_worker()
        targets = [f"127.0.0.1:{args.port}"]
        if lan:
            targets.append(f"{args.bind}:{args.port}")
        print(
            "曼斯塔 x MNGATA",
            "岗位练习库" if args.practice else "试用库" if args.trial else "内网版",
            *[f"http://{a}/" for a in targets],
            flush=True,
        )
        network.port = args.port
        network.application = get_wsgi_application()
        if args.open_ui:
            import threading

            threading.Timer(1, webbrowser.open, args=[landing]).start()
        serve(
            network.application,
            listen=" ".join(targets),
            threads=6,
            channel_timeout=180,
            max_request_body_size=52 * 1024**2,
            expose_tracebacks=False,
            ident="MNGATA",
        )


if __name__ == "__main__":
    main()
