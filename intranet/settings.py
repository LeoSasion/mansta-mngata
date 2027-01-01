"""One process, one local database. No public demo configuration is imported."""

import os
import secrets
from pathlib import Path

BASE = Path(__file__).resolve().parent
RUNTIME = Path(
    os.environ.get("MNGATA_HOME") or Path(os.getenv("LOCALAPPDATA", Path.home())) / "MNGATA" / "operations"
).resolve()
if RUNTIME.is_relative_to((BASE.parent / "docs").resolve()):
    raise RuntimeError("不能将内网运行目录放在公开站点内。")
RUNTIME.mkdir(parents=True, exist_ok=True)
keyfile = RUNTIME / "server.key"
if not keyfile.exists():
    try:
        with keyfile.open("x", encoding="ascii") as f:
            f.write(secrets.token_urlsafe(56))
    except FileExistsError:
        pass
SECRET_KEY = keyfile.read_text(encoding="ascii").strip()
DEBUG = False
ALLOWED_HOSTS = ["127.0.0.1", "localhost", "[::1]"]
if os.environ.get("MNGATA_BIND"):
    ALLOWED_HOSTS.append(os.environ["MNGATA_BIND"])
ROOT_URLCONF = "ops.urls"
INSTALLED_APPS = ["django.contrib.contenttypes", "django.contrib.auth", "django.contrib.sessions", "ops"]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": RUNTIME / "business.sqlite3",
        "OPTIONS": {
            "timeout": 20,
            "transaction_mode": "IMMEDIATE",
            "init_command": "PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;",
        },
    }
}
DEFAULT_AUTO_FIELD = "django.db.models.AutoField"
LANGUAGE_CODE = "zh-hans"
TIME_ZONE = "Asia/Shanghai"
USE_TZ = True
SESSION_COOKIE_NAME = "mngata_session"
CSRF_COOKIE_NAME = "mngata_csrf"
if os.getenv("MNGATA_TRIAL") == "1":
    suffix = "_practice" if os.environ.get("MNGATA_PRACTICE") == "1" else "_trial"
    SESSION_COOKIE_NAME += suffix
    CSRF_COOKIE_NAME += suffix
CSRF_FAILURE_VIEW = "ops.views.csrf_error"
SESSION_COOKIE_SAMESITE = CSRF_COOKIE_SAMESITE = "Strict"
SESSION_COOKIE_AGE = 12 * 3600
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = os.getenv("MNGATA_HTTPS") == "1"
DATA_UPLOAD_MAX_MEMORY_SIZE = 3 * 1024 * 1024
FILE_UPLOAD_MAX_MEMORY_SIZE = 1024 * 1024
FILE_UPLOAD_TEMP_DIR = str(RUNTIME)
FILE_UPLOAD_PERMISSIONS = 0o600
SILENCED_SYSTEM_CHECKS = []
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "loggers": {"django.request": {"handlers": ["console"], "level": "ERROR", "propagate": False}},
}
