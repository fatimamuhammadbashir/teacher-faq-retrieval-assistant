"""Tests for the browser application server (API aliases + static hosting)."""

from __future__ import annotations

import json
import sys
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parent))
from helpers import make_answerer  # noqa: E402

from src.web_server import create_web_server  # noqa: E402


def request(url: str, headers: dict | None = None):
    try:
        with urlopen(Request(url, headers=headers or {}), timeout=10) as response:
            return response.status, dict(response.headers), response.read()
    except HTTPError as exc:
        return exc.code, dict(exc.headers), exc.read()


def request_json(url: str, headers: dict | None = None):
    status, response_headers, body = request(url, headers=headers)
    return status, response_headers, json.loads(body.decode("utf-8"))


class WebServerTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        root = Path(self.temporary.name)
        self.log_path = root / "unresolved.jsonl"
        self.static_dir = root / "dist"
        self.static_dir.mkdir()
        (self.static_dir / "index.html").write_text(
            "<!doctype html><html><body><div id=\"root\">Policy Desk</div></body></html>",
            encoding="utf-8",
        )
        assets = self.static_dir / "assets"
        assets.mkdir()
        (assets / "app.js").write_text("console.log('policy desk')", encoding="utf-8")
        self.answerer = make_answerer(log_path=self.log_path)
        self.server = create_web_server(
            self.answerer,
            self.answerer.index,
            self.answerer.log,
            self.answerer.config,
            host="127.0.0.1",
            port=0,
            static_dir=self.static_dir,
        )
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.base_url = f"http://127.0.0.1:{self.server.server_address[1]}"

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=5)
        self.temporary.cleanup()

    def get(self, path: str, params: dict | None = None, headers: dict | None = None):
        url = self.base_url + path
        if params:
            url += "?" + urlencode(params)
        return request_json(url, headers=headers)

    def test_api_health(self):
        status, headers, payload = self.get("/api/health")
        self.assertEqual(status, 200)
        self.assertEqual(payload["status"], "ok")
        self.assertEqual(payload["document_count"], 12)
        self.assertEqual(payload["section_count"], 47)
        self.assertEqual(headers.get("X-Content-Type-Options"), "nosniff")

    def test_legacy_health_still_works(self):
        status, _, payload = self.get("/health")
        self.assertEqual(status, 200)
        self.assertEqual(payload["status"], "ok")

    def test_api_search_resolved(self):
        status, _, payload = self.get(
            "/api/search", {"q": "How much homework should Year 7 get?"}
        )
        self.assertEqual(status, 200)
        self.assertTrue(payload["resolved"])
        self.assertEqual(payload["results"][0]["doc_id"], "HW-001")
        self.assertIn("citation", payload["results"][0])

    def test_api_search_fallback_and_log(self):
        status, _, payload = self.get(
            "/api/search", {"q": "What is the cafeteria menu this week?"}
        )
        self.assertEqual(status, 200)
        self.assertFalse(payload["resolved"])
        self.assertEqual(payload["results"], [])
        records = self.answerer.log.read(limit=10)
        self.assertEqual(len(records), 1)

    def test_api_search_validation(self):
        status, _, payload = self.get("/api/search")
        self.assertEqual(status, 400)
        self.assertEqual(payload["error"]["type"], "invalid_request")

        status, _, payload = self.get(
            "/api/search", {"q": "homework", "tag": "not-a-tag"}
        )
        self.assertEqual(status, 400)
        self.assertIn("Unknown tag", payload["error"]["message"])

    def test_api_documents_and_detail(self):
        status, _, payload = self.get("/api/documents")
        self.assertEqual(status, 200)
        self.assertEqual(payload["count"], 12)
        self.assertIn("homework", payload["tags"])

        status, _, payload = self.get("/api/document/HW-001")
        self.assertEqual(status, 200)
        self.assertEqual(payload["title"], "Homework Policy")

        status, _, payload = self.get("/api/document/NOPE-999")
        self.assertEqual(status, 404)
        self.assertEqual(payload["error"]["type"], "not_found")

    def test_api_unresolved(self):
        self.get("/api/search", {"q": "What is the cafeteria menu this week?"})
        status, _, payload = self.get("/api/unresolved", {"limit": "10"})
        self.assertEqual(status, 200)
        self.assertEqual(payload["count"], 1)
        self.assertEqual(
            payload["records"][0]["query"], "What is the cafeteria menu this week?"
        )

        status, _, payload = self.get("/api/unresolved", {"limit": "0"})
        self.assertEqual(status, 400)

    def test_api_meta(self):
        status, _, payload = self.get("/api/meta")
        self.assertEqual(status, 200)
        self.assertEqual(payload["document_count"], 12)
        self.assertEqual(payload["section_count"], 47)
        self.assertEqual(payload["tag_count"], 40)
        self.assertEqual(payload["limits"]["top_k_max"], 5)
        self.assertEqual(payload["thresholds"]["min_score"], 0.35)
        self.assertEqual(payload["thresholds"]["min_keyword_score"], 0.5)
        self.assertAlmostEqual(sum(payload["weights"].values()), 1.0)
        self.assertEqual(len(payload["sample_questions"]["answerable"]), 20)
        self.assertEqual(len(payload["sample_questions"]["tag_filtered"]), 6)
        self.assertEqual(len(payload["sample_questions"]["unanswerable"]), 4)
        self.assertEqual(payload["unresolved_count"], 0)

    def test_unknown_api_endpoint(self):
        status, _, payload = self.get("/api/nope")
        self.assertEqual(status, 404)
        self.assertEqual(payload["error"]["type"], "not_found")

    def test_static_index_and_spa_fallback(self):
        status, headers, body = request(self.base_url + "/")
        self.assertEqual(status, 200)
        self.assertIn("Policy Desk", body.decode("utf-8"))
        self.assertIn("Content-Security-Policy", headers)

        status, headers, body = request(self.base_url + "/library")
        self.assertEqual(status, 200)
        self.assertIn("Policy Desk", body.decode("utf-8"))

    def test_static_asset(self):
        status, headers, body = request(self.base_url + "/assets/app.js")
        self.assertEqual(status, 200)
        self.assertIn("javascript", headers.get("Content-Type", ""))
        self.assertIn("policy desk", body.decode("utf-8"))

    def test_missing_asset_returns_json_404(self):
        status, _, body = request(self.base_url + "/assets/missing.js")
        self.assertEqual(status, 404)
        payload = json.loads(body.decode("utf-8"))
        self.assertEqual(payload["error"]["type"], "not_found")

    def test_path_traversal_cannot_escape_static_dir(self):
        secret = Path(self.temporary.name) / "secret.txt"
        secret.write_text("do not serve", encoding="utf-8")
        status, _, body = request(self.base_url + "/..%2fsecret.txt")
        self.assertEqual(status, 200)
        self.assertNotIn("do not serve", body.decode("utf-8"))

    def test_cors_headers_for_dev_server(self):
        status, headers, _ = request(
            self.base_url + "/api/health",
            headers={"Origin": "http://localhost:5173"},
        )
        self.assertEqual(status, 200)
        self.assertEqual(
            headers.get("Access-Control-Allow-Origin"), "http://localhost:5173"
        )

        _, headers, _ = request(
            self.base_url + "/api/health",
            headers={"Origin": "http://evil.example"},
        )
        self.assertNotIn("Access-Control-Allow-Origin", headers)

    def test_options_preflight(self):
        try:
            with urlopen(
                Request(
                    self.base_url + "/api/search",
                    method="OPTIONS",
                    headers={"Origin": "http://127.0.0.1:5173"},
                ),
                timeout=10,
            ) as response:
                status = response.status
                headers = dict(response.headers)
        except HTTPError as exc:
            status = exc.code
            headers = dict(exc.headers)
        self.assertEqual(status, 204)
        self.assertIn("GET", headers.get("Access-Control-Allow-Methods", ""))
        self.assertEqual(
            headers.get("Access-Control-Allow-Origin"), "http://127.0.0.1:5173"
        )

    def test_frontend_not_built_message(self):
        other = tempfile.TemporaryDirectory()
        try:
            server = create_web_server(
                self.answerer,
                self.answerer.index,
                self.answerer.log,
                self.answerer.config,
                host="127.0.0.1",
                port=0,
                static_dir=Path(other.name) / "missing",
            )
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            base = f"http://127.0.0.1:{server.server_address[1]}"
            status, _, body = request(base + "/")
            self.assertEqual(status, 404)
            payload = json.loads(body.decode("utf-8"))
            self.assertEqual(payload["error"]["type"], "frontend_not_built")
            server.shutdown()
            server.server_close()
            thread.join(timeout=5)
        finally:
            other.cleanup()


if __name__ == "__main__":
    unittest.main()
