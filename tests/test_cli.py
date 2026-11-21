"""Tests for the command-line interface."""

from __future__ import annotations

import io
import json
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from src.cli import main  # noqa: E402


class CliTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.log_path = Path(self.temporary.name) / "unresolved.jsonl"

    def tearDown(self):
        self.temporary.cleanup()

    def run_cli(self, *arguments: str) -> tuple[int, str, str]:
        output = io.StringIO()
        errors = io.StringIO()
        with redirect_stdout(output), redirect_stderr(errors):
            code = main(list(arguments))
        return code, output.getvalue(), errors.getvalue()

    def test_ask_returns_cited_answer(self):
        code, output, errors = self.run_cli(
            "ask",
            "How much homework should Year 7 students get each night?",
            "--log",
            str(self.log_path),
        )
        self.assertEqual(code, 0, errors)
        self.assertIn("Answer:", output)
        self.assertIn("Homework Policy", output)
        self.assertIn("Source:", output)

    def test_ask_returns_fallback(self):
        code, output, errors = self.run_cli(
            "ask",
            "What is the school's policy on school uniform colours?",
            "--log",
            str(self.log_path),
        )
        self.assertEqual(code, 0, errors)
        self.assertIn("No approved answer found.", output)
        self.assertIn("could not find an approved document", output)

    def test_search_prints_results(self):
        code, output, errors = self.run_cli(
            "search", "homework", "--log", str(self.log_path)
        )
        self.assertEqual(code, 0, errors)
        self.assertIn("Search results for:", output)
        self.assertIn("Homework Policy", output)

    def test_validate_checks_the_index(self):
        code, output, errors = self.run_cli("validate")
        self.assertEqual(code, 0, errors)
        self.assertIn("Index OK", output)
        self.assertIn("Documents: 12", output)

    def test_unresolved_is_empty_by_default(self):
        code, output, errors = self.run_cli(
            "unresolved", "--log", str(self.log_path)
        )
        self.assertEqual(code, 0, errors)
        self.assertIn("No unresolved questions logged.", output)

    def test_ask_json_output(self):
        code, output, errors = self.run_cli(
            "ask",
            "How do I report a safeguarding concern?",
            "--json",
            "--log",
            str(self.log_path),
        )
        self.assertEqual(code, 0, errors)
        payload = json.loads(output)
        self.assertTrue(payload["resolved"])
        self.assertEqual(payload["answer"]["doc_id"], "SG-004")
        self.assertIn("citation", payload["answer"])

    def test_demo_runs(self):
        code, output, errors = self.run_cli(
            "demo", "--log", str(self.log_path)
        )
        self.assertEqual(code, 0, errors)
        self.assertIn("Teacher FAQ Retrieval Assistant - demo", output)
        self.assertIn("[tag=exams]", output)
        self.assertIn("No approved answer found.", output)
        self.assertTrue(self.log_path.exists())

    def test_unknown_tag_returns_error(self):
        code, output, errors = self.run_cli(
            "ask", "homework", "--tag", "not-a-tag", "--log", str(self.log_path)
        )
        self.assertEqual(code, 1)
        self.assertIn("Error:", errors)
        self.assertIn("Unknown tag", errors)


if __name__ == "__main__":
    unittest.main()
