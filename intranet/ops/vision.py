"""Optional one-shot multimodal reader using the operator's installed GGUF and projector."""

import json
import os
import re
import secrets
import socket
import subprocess
import time
from functools import lru_cache
from pathlib import Path
from threading import Lock

import httpx

from .common import Problem, require

gate = Lock()
NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)


@lru_cache(maxsize=4)
def local_files(model):
    # Read the installed model location only. No login/token files, downloads or persistent service.
    if os.name != "nt" or os.getenv("MNGATA_VISION", "auto") == "0":
        return None
    base = Path.home() / ".lmstudio"
    runtimes = base / "extensions" / "backends"
    cuda = runtimes / "vendor" / "win-llama-cuda12-vendor-v2"
    paths = sorted(
        runtimes.glob("llama.cpp-win-x86_64-nvidia-cuda12-avx2-*/llama-server.exe"),
        key=lambda p: tuple(map(int, re.findall(r"\d+", p.parent.name))),
        reverse=True,
    )
    if not paths or not cuda.is_dir():
        return None
    try:
        source = base / "settings.json"
        folder = (
            json.loads(source.read_text(encoding="utf-8-sig")).get("downloadsFolder")
            if source.is_file()
            else None
        )
        root = Path(folder or base / "models").resolve()
        output = subprocess.check_output(
            [base / "bin/lms.exe", "ls", "--json"],
            timeout=10,
            stderr=subprocess.DEVNULL,
            creationflags=NO_WINDOW,
        )
        selected = next(
            item
            for item in json.loads(output)
            if item["modelKey"] == model and item["format"] == "gguf" and item.get("vision")
        )
        path = (root / selected["path"]).resolve()
        projectors = list(path.parent.glob("mmproj*.gguf"))
        if not path.is_relative_to(root) or not path.is_file() or len(projectors) != 1:
            return None
        return paths[0], cuda, path, projectors[0]
    except (
        OSError,
        ValueError,
        KeyError,
        AttributeError,
        TypeError,
        StopIteration,
        subprocess.SubprocessError,
    ):
        return None


def completion(model, params):
    assets = local_files(model)
    require(assets, "这台机器缺少匹配的视觉模型及运行环境。请由管理员连接本机视觉 API。")
    tool, cuda, path, projector = assets
    with gate, socket.socket() as free:
        free.bind(("127.0.0.1", 0))
        port = free.getsockname()[1]
        free.close()
        # Isolate this call from other local instances. No customer data in argv, files or process output.
        key = secrets.token_urlsafe(32)
        alias = "mngata-" + secrets.token_hex(12)
        env = {
            "PATH": str(cuda) + os.pathsep + os.environ["PATH"],
            "SystemRoot": os.environ["SystemRoot"],
            "TEMP": os.environ["TEMP"],
            "LLAMA_API_KEY": key,
        }
        cmd = [
            str(tool),
            "-m",
            str(path),
            "--mmproj",
            str(projector),
            "--alias",
            alias,
            "--offline",
            "--host",
            "127.0.0.1",
            "--port",
            str(port),
            "--no-ui",
            "--no-slots",
            "--no-warmup",
            "--parallel",
            "1",
            "--ctx-size",
            "24576",
            "--gpu-layers",
            "all",
            "--reasoning",
            "off",
            "--image-max-tokens",
            "1024",
        ]
        try:
            proc = subprocess.Popen(
                cmd,
                cwd=tool.parent,
                env=env,
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                creationflags=NO_WINDOW,
            )
        except OSError:
            raise Problem("本机看图服务未能启动。请核对模型运行环境。")
        try:
            with httpx.Client(
                base_url=f"http://127.0.0.1:{port}",
                headers={"Authorization": "Bearer " + key},
                trust_env=False,
                follow_redirects=False,
                timeout=httpx.Timeout(210, connect=3),
            ) as client:
                until = time.monotonic() + 110
                while time.monotonic() < until:
                    require(proc.poll() is None, "看图模型未能加载。请检查显存和本机视觉组件。")
                    try:
                        if client.get("/health", timeout=2).status_code == 200:
                            names = client.get("/v1/models", timeout=3).json()["data"]
                            require(any(m["id"] == alias for m in names), "未连接到本次启动的本机看图服务。")
                            break
                    except httpx.HTTPError:
                        pass
                    time.sleep(0.25)
                else:
                    raise Problem("加载看图模型超时，请稍后重试。")
                r = client.post(
                    "/v1/chat/completions",
                    json={**params, "model": alias, "response_format": {"type": "json_object"}},
                )
                require(r.status_code == 200, "图片或任务超出本机模型的处理能力，请减少图片或文字后重试。")
                return r.json()["choices"][0]["message"]["content"]
        except (httpx.HTTPError, ValueError, TypeError, KeyError, IndexError):
            raise Problem("本机视觉推理没有完成，未改动任何单据。")
        finally:
            if proc.poll() is None:
                proc.terminate()
                proc.wait(timeout=15)
