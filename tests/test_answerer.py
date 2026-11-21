"""Tests for cited answers, fallback behaviour, and unresolved logging."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from helpers import make_answerer  # noqa: E402


class AnswererTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.log_path = Path(self.temporary.name) / "unresolved.jsonl"
        self.answerer = make_answerer(log_path=self.log_path)

    def tearDown(self):
        self.temporary.cleanup()

    def test_cited_answer_has_source_fields(self):
        payload = self.answerer.answer(
            "How much homework should Year 7 students get each night?",
            log_unresolved=False,
        )
        self.assertTrue(payload["resolved"])
        self.assertIsNotNone(payload["answer"])
        answer = payload["answer"]
        self.assertEqual(answer["doc_id"], "HW-001")
        self.assertEqual(answer["title"], "Homework Policy")
        self.assertIn("HW-001", answer["citation"])
        self.assertIn("homework_policy.md", answer["citation"])
        self.assertTrue(answer["excerpt"])

    def test_excerpt_is_verbatim_from_source_section(self):
        payload = self.answerer.answer(
            "How do I report a safeguarding concern?", log_unresolved=False
        )
        answer = payload["answer"]
        section = next(
            item
            for item in self.answerer.index.sections
            if item["section_id"] == answer["section_id"]
        )
        self.assertIn(answer["excerpt"], section["text"])

    def test_unanswerable_question_returns_fallback(self):
        payload = self.answerer.answer(
            "What is the school's policy on school uniform colours?"
        )
        self.assertFalse(payload["resolved"])
        self.assertIsNone(payload["answer"])
        self.assertEqual(payload["results"], [])
        self.assertIn("could not find an approved document", payload["fallback_message"])

    def test_fallback_is_logged(self):
        self.answerer.answer("What is the cafeteria menu this week?")
        records = self.answerer.log.read(limit=10)
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]["query"], "What is the cafeteria menu this week?")
        self.assertIn("reason", records[0])
        self.assertIn("timestamp_utc", records[0])

    def test_log_can_be_disabled(self):
        self.answerer.answer(
            "What is the cafeteria menu this week?", log_unresolved=False
        )
        self.assertFalse(self.log_path.exists())

    def test_unresolved_payload_has_suggestions_but_no_answer(self):
        payload = self.answerer.answer(
            "What are the rules?", tag="behaviour", log_unresolved=False
        )
        self.assertFalse(payload["resolved"])
        self.assertIsNone(payload["answer"])
        self.assertTrue(payload["suggestions"])
        self.assertEqual(payload["suggestions"][0]["doc_id"], "BH-003")
        self.assertNotIn("excerpt", payload["suggestions"][0])

    def test_top_k_returns_multiple_cited_results(self):
        payload = self.answerer.answer(
            "How much homework should Year 7 get?", top_k=2, log_unresolved=False
        )
        self.assertEqual(len(payload["results"]), 2)
        self.assertEqual(payload["answer"], payload["results"][0])
        for result in payload["results"]:
            self.assertIn("citation", result)
            self.assertIn("score_breakdown", result)

    def test_get_document(self):
        document = self.answerer.get_document("HW-001")
        self.assertEqual(document["title"], "Homework Policy")
        self.assertIsNone(self.answerer.get_document("NOPE-999"))


if __name__ == "__main__":
    unittest.main()
