"""ichaoxing期末复习 — desktop entry point (portable: all data stays beside the exe)."""
from __future__ import annotations

import ctypes
import os
import sys
from pathlib import Path

import webview

from core.api import Api
from core.service import BankService


def resource_path(rel: str) -> Path:
    base = getattr(sys, "_MEIPASS", None)
    if base:
        return Path(base) / rel
    return Path(__file__).resolve().parent / rel


def _fatal(message: str) -> None:
    try:
        ctypes.windll.user32.MessageBoxW(None, message, "ichaoxing期末复习", 0x10)
    except Exception:
        pass


def main() -> None:
    service = BankService()
    data_dir = service.data_dir
    webview_dir = data_dir / "webview"
    temp_dir = data_dir / "temp"
    # Never fall back to a system-drive folder: refuse to start if the program folder is read-only.
    try:
        for folder in (data_dir, webview_dir, temp_dir):
            folder.mkdir(parents=True, exist_ok=True)
        probe = data_dir / ".write_test"
        probe.write_text("ok", encoding="utf-8")
        probe.unlink()
    except OSError as exc:
        _fatal(
            "无法在程序目录下创建 data 文件夹：\n"
            f"{data_dir}\n\n"
            "请将整个程序文件夹移动到可写的位置（不要放在 Program Files 或只读目录）后重试。\n\n"
            f"详细信息：{exc}"
        )
        return

    # Keep WebView2 caches and temporary files inside <program dir>/data instead of the system drive.
    for var in ("TEMP", "TMP", "TMPDIR", "WEBVIEW2_USER_DATA_FOLDER"):
        os.environ[var] = str(webview_dir if var == "WEBVIEW2_USER_DATA_FOLDER" else temp_dir)

    api = Api(service)
    index = resource_path("web/index.html")
    icon = resource_path("assets/icon.ico")
    window = webview.create_window(
        "ichaoxing期末复习",
        url=index.as_uri(),
        js_api=api,
        width=1340,
        height=880,
        min_size=(1080, 720),
        background_color="#f4f6fb",
        text_select=True,
    )
    api._window = window
    webview.start(
        gui="edgechromium",
        debug="--debug" in sys.argv,
        private_mode=False,
        storage_path=str(webview_dir),
        icon=str(icon) if icon.exists() else None,
    )


if __name__ == "__main__":
    main()
