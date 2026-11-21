"""Offline evaluation against the 30 labelled sample questions."""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from helpers import PROJECT_ROOT, make_answerer  # noqa: E402


class EvaluationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = json.loads(
            (PROJECT_ROOT / "data" / "sample_queries.json").read_text(encoding="utf-8")
        )
        cls.data = data
        cls.answerer = make_answerer()
        cls.section_text = {
            section["section_id"]: section["text"]
            for section in cls.answerer.index.sections
        }
        cls.answerable_results = [
            (
                item,
                cls.answerer.answer(item["query"], log_unresolved=False),
            )
            for item in data["answerable"]
        ]
        cls.tag_results = [
            (
                item,
                cls.answerer.answer(
                    item["query"], tag=item["tag"], log_unresolved=False
                ),
            )
            for item in data["tag_filtered"]
        ]
        cls.unanswerable_results = [
            cls.answerer.answer(item["query"], log_unresolved=False)
            for item in data["unanswerable"]
        ]

    def test_answerable_accuracy_is_at_least_90_percent(self):
        correct = sum(
            1
            for item, payload in self.answerable_results
            if payload["resolved"]
            and payload["results"][0]["doc_id"] == item["expected_doc_id"]
        )
        accuracy = correct / len(self.answerable_results)
        self.assertGreaterEqual(
            accuracy,
            0.9,
            f"top-1 accuracy was {accuracy:.0%} ({correct}/{len(self.answerable_results)})",
        )

    def test_tag_filtered_questions_are_answered_from_the_right_policy(self):
        for item, payload in self.tag_results:
            with self.subTest(query=item["query"]):
                self.assertTrue(payload["resolved"])
                self.assertEqual(
                    payload["results"][0]["doc_id"], item["expected_doc_id"]
                )

    def test_unanswerable_questions_all_fall_back(self):
        for payload in self.unanswerable_results:
            with self.subTest(query=payload["query"]):
                self.assertFalse(payload["resolved"])
                self.assertIsNone(payload["answer"])

    def test_every_excerpt_is_verbatim_and_cited(self):
        for _, payload in self.answerable_results + self.tag_results:
            for result in payload["results"]:
                with self.subTest(section=result["section_id"]):
                    self.assertIn(
                        result["excerpt"], self.section_text[result["section_id"]]
                    )
                    self.assertIn(result["doc_id"], result["citation"])
                    self.assertIn(result["source_file"], result["citation"])


if __name__ == "__main__":
    unittest.main()
