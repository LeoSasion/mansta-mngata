"""Publish the SQLite snapshot only after it passes the integrity check."""

import os
import sqlite3
from contextlib import closing
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory


def snapshot(base, now):
    source = base / "business.sqlite3"
    if not source.is_file() or not source.stat().st_size:
        raise FileNotFoundError("未找到已初始化的业务库。")
    directory = base / "backups"
    directory.mkdir(exist_ok=True)
    target = directory / now.strftime("MNGATA-%Y%m%d-%H%M%S.sqlite3")
    if target.exists():
        raise FileExistsError("同名备份已存在，请稍后再试。")
    with TemporaryDirectory(prefix=".snapshot-", dir=directory) as tmp:
        pending = Path(tmp) / "pending"
        with closing(sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)) as origin:
            with closing(sqlite3.connect(pending)) as copy:
                origin.backup(copy, pages=256)
                copy.execute("PRAGMA journal_mode=DELETE")
                if copy.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                    raise sqlite3.DatabaseError("备份完整性检查失败。")
        # Both operations refuse a destination created by a concurrent backup.
        if os.name == "nt":
            pending.rename(target)
        else:
            target.hardlink_to(pending)
    return target


if __name__ == "__main__":
    import settings

    try:
        print("已验证备份", snapshot(settings.RUNTIME, datetime.now()))
    except (OSError, sqlite3.Error) as exc:
        raise SystemExit(f"备份未完成，未替换已有备份。{exc}") from None
