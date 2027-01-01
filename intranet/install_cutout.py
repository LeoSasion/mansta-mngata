"""Optional local matte extraction. Download the official rembg ONNX asset once."""

import hashlib
import os
import tempfile
from pathlib import Path

import httpx

NAME = "BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx"
URL = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/" + NAME
TARGET = (
    Path(
        os.environ.get("MNGATA_MODELS") or Path(os.getenv("LOCALAPPDATA", Path.home())) / "MNGATA" / "models"
    )
    / NAME
)


def install():
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    if TARGET.is_file():
        print(f"已安装 {TARGET.name}")
        return
    with tempfile.TemporaryDirectory(dir=TARGET.parent) as folder:
        tmp = Path(folder) / NAME
        digest = hashlib.sha256()
        with httpx.stream("GET", URL, follow_redirects=True, timeout=90) as r, tmp.open("wb") as f:
            r.raise_for_status()
            for b in r.iter_bytes(1048576):
                f.write(b)
                digest.update(b)
        if digest.hexdigest() != "5600024376f572a557870a5eb0afb1e5961636bef4e1e22132025467d0f03333":
            raise RuntimeError("安装包校验失败。")
        print(tmp.stat().st_size, digest.hexdigest())
        tmp.replace(TARGET)


if __name__ == "__main__":
    install()
