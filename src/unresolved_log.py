"""Append-only log of questions the index could not answer."""

from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path

_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_PHONE_RE = re.compile(r"(?<!\d)(?:\+?\d[\d\s().-]{6,}\d)(?!\d)")


def redact(text: str) -> str:
    """Remove email addresses and phone-like numbers before logging."""
    if not isinstance(text, str):
        raise TypeError("text must be a string")
    redacted = _EMAIL_RE.sub("[redacted email]", text)
    redacted = _PHONE_RE.sub("[redacted number]", redacted)
    return redacted


class UnresolvedLog:
    """Small JSONL log. One record per line, appended, never rewritten."""

    def __init__(self, path: str | Path):
        self.path = Path(path)

    def append(
        self,
        question: str,
        normalized_query: str,
        reason: str,
        best_score: float = 0.0,
        best_doc_id: str | None = None,
        tag_filter: str | None = None,
    ) -> dict:
        record = {
            "timestamp_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "query": redact(question),
            "normalized_query": redact(normalized_query),
            "reason": reason,
            "best_score": round(float(best_score), 4),
            "best_doc_id": best_doc_id,
            "tag_filter": tag_filter,
        }
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.path.open("a", encoding="utf-8") as handle:
            handle.write(json.dumps(record, ensure_ascii=False) + "\n")
        return record

    def read(self, limit: int = 20) -> list[dict]:
        if isinstance(limit, bool) or not isinstance(limit, int) or limit < 1:
            raise ValueError("limit must be a positive whole number.")
        if not self.path.exists():
            return []
        records: list[dict] = []
        for line in self.path.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            try:
                record = json.loads(line)
            except json.JSONDecodeError:
                continue
            if isinstance(record, dict):
                records.append(record)
        return records[-limit:]

    def count(self) -> int:
        return len(self.read(limit=1_000_000))
