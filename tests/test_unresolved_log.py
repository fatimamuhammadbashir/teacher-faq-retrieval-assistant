"""Tests for the unresolved-question JSONL log."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from src.unresolved_log import UnresolvedLog, redact  # noqa: E402


class UnresolvedLogTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.path = Path(self.temporary.name) / "logs" / "unresolved.jsonl"
        self.log = UnresolvedLog(self.path)

    def tearDown(self):
        self.temporary.cleanup()

    def test_append_creates_file_and_record(self):
        record = self.log.append(
            question="What is the bus timetable?",
            normalized_query="what is the bus timetable",
            reason="no_match",
        )
        self.assertTrue(self.path.exists())
        self.assertEqual(record["query"], "What is the bus timetable?")
        self.assertIn("timestamp_utc", record)
        self.assertEqual(record["reason"], "no_match")

    def test_read_returns_jsonl_records(self):
        self.log.append("Question one?", "question one", "below_threshold", 0.2, "HW-001")
        records = self.log.read(limit=10)
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]["best_doc_id"], "HW-001")
        self.assertEqual(records[0]["best_score"], 0.2)

    def test_email_addresses_are_redacted(self):
        self.log.append(
            "Please email jane.doe@example.com about homework",
            "please email jane.doe@example.com about homework",
            "no_match",
        )
        record = self.log.read(limit=1)[0]
        self.assertNotIn("jane.doe", record["query"])
        self.assertIn("[redacted email]", record["query"])

    def test_phone_numbers_are_redacted(self):
        record = self.log.append(
            "Call +44 7700 900123 about attendance",
            "call +44 7700 900123 about attendance",
            "no_match",
        )
        self.assertNotIn("7700", record["query"])
        self.assertIn("[redacted number]", record["query"])

    def test_read_limit_returns_most_recent(self):
        for index in range(5):
            self.log.append(f"Question {index}", f"question {index}", "no_match")
        records = self.log.read(limit=2)
        self.assertEqual([record["query"] for record in records], ["Question 3", "Question 4"])

    def test_missing_file_returns_empty_list(self):
        self.assertEqual(self.log.read(limit=5), [])

    def test_malformed_line_is_skipped(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(
            "{not valid json}\n"
            + json.dumps({"query": "Good record", "reason": "no_match"})
            + "\n",
            encoding="utf-8",
        )
        records = self.log.read(limit=5)
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]["query"], "Good record")

    def test_invalid_limit_raises(self):
        for value in (0, -1, "5"):
            with self.subTest(value=value):
                with self.assertRaises(ValueError):
                    self.log.read(limit=value)

    def test_redact_handles_plain_text(self):
        self.assertEqual(redact("No personal data here"), "No personal data here")


if __name__ == "__main__":
    unittest.main()
