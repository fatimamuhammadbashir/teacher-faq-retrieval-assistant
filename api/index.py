"""Vercel serverless entry point for Policy Desk.

Vercel rewrites ``/api/...`` to this function but presents the rewritten
``/api/index`` path to Python. The browser sends the original API path in
``X-Original-Path``; the wrapper restores it before the existing handler runs.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.cli import build_runtime  # noqa: E402
from src.web_server import WebHandler  # noqa: E402

RUNTIME_DIR = Path(os.environ.get("POLICY_DESK_RUNTIME", "/tmp/var"))
RUNTIME_DIR.mkdir(parents=True, exist_ok=True)
RUNTIME = build_runtime(log_path=RUNTIME_DIR / "unresolved_questions.jsonl")

APP_SERVER = SimpleNamespace(
    answerer=RUNTIME.answerer,
    index=RUNTIME.index,
    log=RUNTIME.log,
    config=RUNTIME.config,
    static_dir=ROOT / "frontend" / "dist",
    cors_origins=set(),
    sample_queries_path=ROOT / "data" / "sample_queries.json",
)


class handler(WebHandler):
    """Expose the existing handler with a serverless app context."""

    @property
    def app_server(self) -> SimpleNamespace:
        return APP_SERVER

    def _restore_original_path(self) -> None:
        original = self.headers.get("X-Original-Path", "")
        if (
            original.startswith("/api/")
            and "\r" not in original
            and "\n" not in original
        ):
            self.path = original

    def do_GET(self) -> None:  # noqa: N802 - stdlib naming
        self._restore_original_path()
        super().do_GET()

    def do_OPTIONS(self) -> None:  # noqa: N802 - stdlib naming
        self._restore_original_path()
        super().do_OPTIONS()
