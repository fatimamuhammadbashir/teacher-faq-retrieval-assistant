"""Tests for the citation-first prompt contract."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from src.prompt_templates import build_answer_prompt  # noqa: E402

SOURCES = [
    {
        "doc_id": "HW-001",
        "title": "Homework Policy",
        "section": "Time expectations",
        "source_file": "data/documents/homework_policy.md",
        "excerpt": "Year 7 students should expect 45 to 60 minutes of homework per night.",
    },
    {
        "doc_id": "SG-004",
        "title": "Safeguarding Overview",
        "section": "Reporting a concern",
        "source_file": "data/documents/safeguarding_overview.md",
        "excerpt": "Report the concern to the Designated Safeguarding Lead on the same day.",
    },
]


class PromptTemplateTests(unittest.TestCase):
    def test_prompt_includes_rules_and_every_source(self):
        prompt = build_answer_prompt("How much homework should Year 7 get?", SOURCES)
        self.assertIn("Never guess", prompt)
        self.assertIn("Quote the relevant source passage verbatim", prompt)
        for source in SOURCES:
            self.assertIn(source["doc_id"], prompt)
            self.assertIn(source["excerpt"], prompt)
            self.assertIn(source["source_file"], prompt)

    def test_no_sources_produces_refusal_instruction(self):
        prompt = build_answer_prompt("What is the uniform policy?", [])
        self.assertIn("No sources were retrieved", prompt)
        self.assertIn("do not answer from general knowledge", prompt)

    def test_missing_source_field_raises(self):
        with self.assertRaises(ValueError):
            build_answer_prompt("Question?", [{"doc_id": "X"}])

    def test_empty_question_raises(self):
        with self.assertRaises(ValueError):
            build_answer_prompt("   ", SOURCES)


if __name__ == "__main__":
    unittest.main()
