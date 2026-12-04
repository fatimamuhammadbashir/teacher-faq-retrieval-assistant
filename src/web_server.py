"""Local web server for the Teacher FAQ browser application.

The retrieval engine, matcher, answerer and unresolved log are reused exactly as
they are. This module only adds two things on top of the existing JSON API:

* ``/api`` aliases for the browser client;
* optional static hosting for the built React application.

It intentionally keeps the project's zero-dependency backend.
"""

from __future__ import annotations

import json
import mimetypes
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

from . import __version__

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_STATIC_DIR = PROJECT_ROOT / "frontend" / "dist"
DEFAULT_SAMPLE_QUERIES = PROJECT_ROOT / "data" / "sample_queries.json"
DEFAULT_CORS_ORIGINS = (
    "http://localhost:5173",
    "http://127.0.0.1:5173",
)

SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Frame-Options": "DENY",
}

STATIC_CSP = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data:; "
    "font-src 'self'; "
    "connect-src 'self'; "
    "base-uri 'none'; "
    "form-action 'none'; "
    "frame-ancestors 'none'"
)


def _as_int(value: str, name: str) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        raise ValueError(f"{name} must be a whole number.") from None


def _load_sample_questions(path: str | Path) -> dict:
    """Load the labelled sample questions without exposing expected answers."""
    file_path = Path(path)
    if not file_path.exists():
        return {"answerable": [], "tag_filtered": [], "unanswerable": []}
    try:
        raw = json.loads(file_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {"answerable": [], "tag_filtered": [], "unanswerable": []}
    if not isinstance(raw, dict):
        return {"answerable": [], "tag_filtered": [], "unanswerable": []}

    answerable = [
        item["query"]
        for item in raw.get("answerable", [])
        if isinstance(item, dict) and isinstance(item.get("query"), str)
    ]
    tag_filtered = [
        {"query": item["query"], "tag": item["tag"]}
        for item in raw.get("tag_filtered", [])
        if isinstance(item, dict)
        and isinstance(item.get("query"), str)
        and isinstance(item.get("tag"), str)
    ]
    unanswerable = [
        item["query"]
        for item in raw.get("unanswerable", [])
        if isinstance(item, dict) and isinstance(item.get("query"), str)
    ]
    return {
        "answerable": answerable,
        "tag_filtered": tag_filtered,
        "unanswerable": unanswerable,
    }


class TeacherFAQHTTPServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(
        self,
        address,
        answerer,
        index,
        log,
        config: dict,
        static_dir: str | Path | None = None,
        cors_origins: tuple[str, ...] = DEFAULT_CORS_ORIGINS,
        sample_queries_path: str | Path | None = None,
    ) -> None:
        super().__init__(address, WebHandler)
        self.answerer = answerer
        self.index = index
        self.log = log
        self.config = config
        self.static_dir = Path(static_dir) if static_dir else DEFAULT_STATIC_DIR
        self.cors_origins = set(cors_origins)
        self.sample_queries_path = (
            Path(sample_queries_path)
            if sample_queries_path
            else DEFAULT_SAMPLE_QUERIES
        )


class WebHandler(BaseHTTPRequestHandler):
    server_version = f"TeacherFAQ/{__version__}"

    @property
    def app_server(self) -> TeacherFAQHTTPServer:
        return self.server  # type: ignore[return-value]

    def log_message(self, format, *args):  # noqa: A002 - stdlib signature
        return

    def do_OPTIONS(self) -> None:  # noqa: N802 - stdlib naming
        self.send_response(204)
        self._cors_headers()
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:  # noqa: N802 - stdlib naming
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        params = parse_qs(parsed.query, keep_blank_values=True)
        try:
            api_path = path[4:] if path.startswith("/api/") else path
            if api_path in {
                "/health",
                "/search",
                "/documents",
                "/unresolved",
                "/meta",
            } or api_path.startswith("/document/"):
                self._handle_api(api_path.rstrip("/") or "/", params)
                return
            if path.startswith("/api/"):
                self._error(404, "not_found", "Unknown API endpoint.")
                return
            self._serve_static(path)
        except ValueError as exc:
            self._error(400, "invalid_request", str(exc))
        except Exception as exc:  # pragma: no cover - defensive boundary
            print(f"Unexpected server error: {exc}", file=sys.stderr)
            self._error(500, "internal_error", "Unexpected server error.")

    def _handle_api(self, path: str, params: dict) -> None:
        server = self.app_server
        if path == "/health":
            self._send_json(
                200,
                {
                    "status": "ok",
                    "service": "teacher-faq-retrieval",
                    "version": __version__,
                    "document_count": len(server.index.documents),
                    "section_count": len(server.index.sections),
                },
            )
            return

        if path == "/search":
            query = params.get("q", [""])[0]
            tag = params.get("tag", [None])[0] or None
            top_k = None
            if "top_k" in params:
                top_k = _as_int(params["top_k"][0], "top_k")
            self._send_json(200, server.answerer.search(query, tag=tag, top_k=top_k))
            return

        if path == "/documents":
            documents = [
                {
                    "doc_id": document["doc_id"],
                    "title": document["title"],
                    "owner": document["owner"],
                    "reviewed": document["reviewed"],
                    "tags": document["tags"],
                    "section_count": len(document["sections"]),
                    "source_file": document["source_file"],
                }
                for document in server.index.documents
            ]
            self._send_json(
                200,
                {
                    "count": len(documents),
                    "tags": server.index.tags,
                    "documents": documents,
                },
            )
            return

        if path == "/unresolved":
            limit = 20
            if "limit" in params:
                limit = _as_int(params["limit"][0], "limit")
                if limit < 1 or limit > 100:
                    raise ValueError("limit must be between 1 and 100.")
            records = server.log.read(limit=limit) if server.log is not None else []
            self._send_json(200, {"count": len(records), "records": records})
            return

        if path == "/meta":
            documents = server.index.documents
            last_reviewed = max(
                (document["reviewed"] for document in documents), default=None
            )
            try:
                unresolved_count = server.log.count() if server.log is not None else 0
            except (OSError, ValueError):
                unresolved_count = 0
            self._send_json(
                200,
                {
                    "service": "teacher-faq-retrieval",
                    "version": __version__,
                    "document_count": len(documents),
                    "section_count": len(server.index.sections),
                    "tag_count": len(server.index.tags),
                    "tags": server.index.tags,
                    "last_reviewed": last_reviewed,
                    "unresolved_count": unresolved_count,
                    "limits": {
                        "top_k_default": server.config["top_k_default"],
                        "top_k_max": server.config["top_k_max"],
                        "max_query_length": server.config["max_query_length"],
                    },
                    "thresholds": {
                        "min_score": server.config["min_score"],
                        "min_keyword_score": server.config["min_keyword_score"],
                    },
                    "weights": {
                        name: server.config["weights"][name]
                        for name in ("keyword", "tag", "title", "fuzzy")
                    },
                    "sample_questions": _load_sample_questions(
                        server.sample_queries_path
                    ),
                },
            )
            return

        if path.startswith("/document/"):
            doc_id = path[len("/document/") :]
            document = server.answerer.get_document(doc_id)
            if document is None:
                self._error(404, "not_found", f"Unknown document: {doc_id}")
            else:
                self._send_json(200, document)
            return

        self._error(404, "not_found", "Unknown API endpoint.")

    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for name, value in SECURITY_HEADERS.items():
            self.send_header(name, value)
        self._cors_headers()
        self.end_headers()
        self.wfile.write(body)

    def _error(self, status: int, error_type: str, message: str) -> None:
        self._send_json(status, {"error": {"type": error_type, "message": message}})

    def _cors_headers(self) -> None:
        origin = self.headers.get("Origin")
        if origin and origin in self.app_server.cors_origins:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")

    def _serve_static(self, path: str) -> None:
        static_dir = self.app_server.static_dir
        index = static_dir / "index.html"
        if not index.exists():
            self._error(
                404,
                "frontend_not_built",
                (
                    "Frontend build not found. Run 'npm install' and "
                    "'npm run build' inside frontend/, or use 'npm run dev'."
                ),
            )
            return

        relative = path.lstrip("/")
        candidate = (static_dir / relative).resolve() if relative else index.resolve()
        try:
            candidate.relative_to(static_dir.resolve())
        except ValueError:
            candidate = index.resolve()

        if candidate.is_file():
            self._send_file(candidate)
            return
        if Path(relative).suffix:
            self._error(404, "not_found", "Static file not found.")
            return
        self._send_file(index.resolve())

    def _send_file(self, path: Path) -> None:
        try:
            body = path.read_bytes()
        except OSError as exc:
            self._error(500, "static_error", str(exc))
            return
        content_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        if content_type.startswith("text/") or content_type in {
            "application/javascript",
            "application/json",
            "image/svg+xml",
        }:
            content_type += "; charset=utf-8"
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for name, value in SECURITY_HEADERS.items():
            self.send_header(name, value)
        if content_type.startswith("text/html"):
            self.send_header("Content-Security-Policy", STATIC_CSP)
        self._cors_headers()
        self.end_headers()
        self.wfile.write(body)


def create_web_server(
    answerer,
    index,
    log,
    config: dict,
    *,
    host: str = "127.0.0.1",
    port: int = 8000,
    static_dir: str | Path | None = None,
    cors_origins: tuple[str, ...] = DEFAULT_CORS_ORIGINS,
    sample_queries_path: str | Path | None = None,
) -> TeacherFAQHTTPServer:
    return TeacherFAQHTTPServer(
        (host, port),
        answerer,
        index,
        log,
        config,
        static_dir=static_dir,
        cors_origins=cors_origins,
        sample_queries_path=sample_queries_path,
    )


def run_web_server(
    answerer,
    index,
    log,
    config: dict,
    *,
    host: str = "127.0.0.1",
    port: int = 8000,
    static_dir: str | Path | None = None,
) -> int:
    server = create_web_server(
        answerer,
        index,
        log,
        config,
        host=host,
        port=port,
        static_dir=static_dir,
    )
    actual_host, actual_port = server.server_address[:2]
    print(f"Teacher FAQ browser app: http://{actual_host}:{actual_port}")
    print(f"Frontend build: {server.static_dir}")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
    finally:
        server.server_close()
    return 0
