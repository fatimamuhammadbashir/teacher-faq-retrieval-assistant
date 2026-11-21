"""Tests for keyword ranking, tag filtering, thresholds, and typo handling."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from helpers import load_project_config, make_matcher  # noqa: E402


class MatcherTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.matcher = make_matcher()
        cls.config = load_project_config()

    def test_homework_question_returns_homework_policy(self):
        result = self.matcher.search(
            "How much homework should Year 7 students get each night?"
        )
        self.assertTrue(result["resolved"])
        self.assertEqual(result["results"][0]["doc_id"], "HW-001")
        self.assertEqual(result["results"][0]["section"], "Time expectations")

    def test_tag_filter_restricts_results(self):
        result = self.matcher.search(
            "What happens if a student misses an exam?", tag="exams"
        )
        self.assertTrue(result["resolved"])
        self.assertTrue(
            all("exams" in item["tags"] for item in result["results"]),
            [item["tags"] for item in result["results"]],
        )

    def test_unknown_tag_raises(self):
        with self.assertRaises(ValueError) as context:
            self.matcher.search("homework", tag="not-a-real-tag")
        self.assertIn("Unknown tag", str(context.exception))

    def test_blank_query_raises(self):
        with self.assertRaises(ValueError):
            self.matcher.search("   ")

    def test_long_query_raises(self):
        with self.assertRaises(ValueError):
            self.matcher.search("x" * (self.config["max_query_length"] + 1))

    def test_invalid_top_k_raises(self):
        for value in (0, 6, True):
            with self.subTest(value=value):
                with self.assertRaises(ValueError):
                    self.matcher.search("homework", top_k=value)

    def test_typo_is_corrected(self):
        result = self.matcher.search("homewrok year 7")
        self.assertTrue(result["resolved"])
        self.assertEqual(result["results"][0]["doc_id"], "HW-001")
        self.assertEqual(result["corrections"].get("homewrok"), "homework")

    def test_score_breakdown_matches_score(self):
        weights = self.config["weights"]
        result = self.matcher.search("How do I report a safeguarding concern?")
        item = result["results"][0]
        rebuilt = sum(
            weights[name] * item["score_breakdown"][name]
            for name in ("keyword", "tag", "title", "fuzzy")
        )
        self.assertAlmostEqual(rebuilt, item["score"], delta=0.002)

    def test_results_are_deterministic(self):
        first = self.matcher.search("How much homework should Year 7 get?")
        second = self.matcher.search("How much homework should Year 7 get?")
        self.assertEqual(
            [item["section_id"] for item in first["results"]],
            [item["section_id"] for item in second["results"]],
        )

    def test_unanswerable_question_is_not_resolved(self):
        result = self.matcher.search(
            "What is the school's policy on school uniform colours?"
        )
        self.assertFalse(result["resolved"])
        self.assertIn(result["reason"], {"no_match", "below_threshold"})

    def test_weak_keyword_match_is_not_resolved(self):
        # The tag and title provide some signal, but only one of four query
        # terms appears in the section, so the safety rule must refuse.
        result = self.matcher.search(
            "rules policy for behaviour timetables", tag="behaviour"
        )
        self.assertFalse(result["resolved"])
        self.assertEqual(result["reason"], "weak_keyword_match")

    def test_stopword_only_query_has_no_tokens(self):
        result = self.matcher.search("the and of")
        self.assertFalse(result["resolved"])
        self.assertEqual(result["reason"], "no_tokens")

    def test_field_trip_synonym_reaches_visits_policy(self):
        result = self.matcher.search("field trip planning")
        self.assertTrue(result["resolved"])
        self.assertEqual(result["results"][0]["doc_id"], "TR-009")

    def test_top_k_limits_results(self):
        result = self.matcher.search("homework", top_k=2)
        self.assertEqual(len(result["results"]), 2)


if __name__ == "__main__":
    unittest.main()
