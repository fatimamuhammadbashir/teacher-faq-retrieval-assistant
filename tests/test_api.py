"""Tests for the local JSON HTTP endpoint."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path
from urllib.parse import urlencode

sys.path.insert(0, str(Path(__file__).resolve().parent))
from helpers import (  # noqa: E402
    get_json,
    make_answerer,
    start_test_server,
    stop_test_server,
)


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        log_path = Path(self.temporary.name) / "unresolved.jsonl"
        self.answerer = make_answerer(log_path=log_path)
        self.server, self.thread, self.base_url = start_test_server(
            self.answerer,
            self.answerer.index,
            self.answerer.log,
            self.answerer.config,
        )

    def tearDown(self):
        stop_test_server(self.server, self.thread)
        self.temporary.cleanup()

    def get(self, path: str, params: dict | None = None):
        url = self.base_url + path
        if params:
            url += "?" + urlencode(params)
        return get_json(url)

    def test_health(self):
        status, payload = self.get("/health")
        self.assertEqual(status, 200)
        self.assertEqual(payload["status"], "ok")
        self.assertEqual(payload["document_count"], 12)
        self.assertEqual(payload["section_count"], 47)

    def test_search_resolved_returns_cited_results(self):
        status, payload = self.get(
            "/search", {"q": "How much homework should Year 7 get?"}
        )
        self.assertEqual(status, 200)
        self.assertTrue(payload["resolved"])
        self.assertGreaterEqual(len(payload["results"]), 1)
        first = payload["results"][0]
        self.assertEqual(first["doc_id"], "HW-001")
        self.assertIn("citation", first)
        self.assertIn("homework_policy.md", first["citation"])
        self.assertIn("score_breakdown", first)

    def test_search_unresolved_returns_fallback(self):
        status, payload = self.get(
            "/search", {"q": "What is the cafeteria menu this week?"}
        )
        self.assertEqual(status, 200)
        self.assertFalse(payload["resolved"])
        self.assertEqual(payload["results"], [])
        self.assertIn("could not find an approved document", payload["fallback_message"])

    def test_search_missing_query_returns_400(self):
        status, payload = self.get("/search")
        self.assertEqual(status, 400)
        self.assertEqual(payload["error"]["type"], "invalid_request")

    def test_search_bad_top_k_returns_400(self):
        status, payload = self.get("/search", {"q": "homework", "top_k": "9"})
        self.assertEqual(status, 400)
        self.assertIn("top_k", payload["error"]["message"])

    def test_search_non_numeric_top_k_returns_400(self):
        status, payload = self.get("/search", {"q": "homework", "top_k": "many"})
        self.assertEqual(status, 400)
        self.assertEqual(payload["error"]["type"], "invalid_request")

    def test_search_unknown_tag_returns_400(self):
        status, payload = self.get(
            "/search", {"q": "homework", "tag": "not-a-tag"}
        )
        self.assertEqual(status, 400)
        self.assertIn("Unknown tag", payload["error"]["message"])

    def test_documents_endpoint(self):
        status, payload = self.get("/documents")
        self.assertEqual(status, 200)
        self.assertEqual(payload["count"], 12)
        self.assertIn("homework", payload["tags"])
        ids = {document["doc_id"] for document in payload["documents"]}
        self.assertIn("HW-001", ids)

    def test_document_detail(self):
        status, payload = self.get("/document/HW-001")
        self.assertEqual(status, 200)
        self.assertEqual(payload["doc_id"], "HW-001")
        self.assertTrue(payload["sections"])

    def test_unknown_document_returns_404(self):
        status, payload = self.get("/document/NOPE-999")
        self.assertEqual(status, 404)
        self.assertEqual(payload["error"]["type"], "not_found")

    def test_unknown_path_returns_404(self):
        status, payload = self.get("/not-a-route")
        self.assertEqual(status, 404)
        self.assertEqual(payload["error"]["type"], "not_found")

    def test_unresolved_endpoint_lists_logged_questions(self):
        self.get("/search", {"q": "What is the cafeteria menu this week?"})
        status, payload = self.get("/unresolved", {"limit": "10"})
        self.assertEqual(status, 200)
        self.assertGreaterEqual(payload["count"], 1)
        self.assertEqual(
            payload["records"][-1]["query"], "What is the cafeteria menu this week?"
        )


if __name__ == "__main__":
    unittest.main()
