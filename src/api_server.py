"""Local JSON API for the Teacher FAQ Retrieval Assistant.

Only the Python standard library is used. The server binds to 127.0.0.1 by
default, so it is a local demonstration tool rather than a public service.
"""

from __future__ import annotations

import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

from . import __version__


def _as_int(value: str, name: str) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        raise ValueError(f"{name} must be a whole number.") from None


def create_server(
    answerer,
    index,
    log,
    config: dict,
    host: str = "127.0.0.1",
    port: int = 8000,
) -> ThreadingHTTPServer:
    """Create (but do not start) the HTTP server."""

    class Handler(BaseHTTPRequestHandler):
        server_version = f"TeacherFAQ/{__version__}"

        def log_message(self, format, *args):  # noqa: A002 - stdlib signature
            return

        def _send(self, status: int, payload: dict) -> None:
            body = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def _error(self, status: int, error_type: str, message: str) -> None:
            self._send(
                status,
                {"error": {"type": error_type, "message": message}},
            )

        def do_GET(self):  # noqa: N802 - stdlib naming
            parsed = urlparse(self.path)
            path = parsed.path.rstrip("/") or "/"
            params = parse_qs(parsed.query, keep_blank_values=True)
            try:
                if path == "/health":
                    self._send(
                        200,
                        {
                            "status": "ok",
                            "service": "teacher-faq-retrieval",
                            "version": __version__,
                            "document_count": len(index.documents),
                            "section_count": len(index.sections),
                        },
                    )
                    return

                if path == "/search":
                    query = params.get("q", [""])[0]
                    tag = params.get("tag", [None])[0] or None
                    top_k = None
                    if "top_k" in params:
                        top_k = _as_int(params["top_k"][0], "top_k")
                    payload = answerer.search(query, tag=tag, top_k=top_k)
                    self._send(200, payload)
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
                        for document in index.documents
                    ]
                    self._send(
                        200,
                        {
                            "count": len(documents),
                            "tags": index.tags,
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
                    records = log.read(limit=limit) if log is not None else []
                    self._send(
                        200,
                        {"count": len(records), "records": records},
                    )
                    return

                if path.startswith("/document/"):
                    doc_id = unquote(path[len("/document/") :])
                    document = answerer.get_document(doc_id)
                    if document is None:
                        self._error(404, "not_found", f"Unknown document: {doc_id}")
                    else:
                        self._send(200, document)
                    return

                self._error(404, "not_found", "Unknown endpoint.")
            except ValueError as exc:
                self._error(400, "invalid_request", str(exc))
            except Exception as exc:  # pragma: no cover - defensive boundary
                print(f"Unexpected server error: {exc}", file=sys.stderr)
                self._error(500, "internal_error", "Unexpected server error.")

    server = ThreadingHTTPServer((host, port), Handler)
    server.daemon_threads = True
    return server


def run_server(
    answerer,
    index,
    log,
    config: dict,
    host: str = "127.0.0.1",
    port: int = 8000,
) -> int:
    """Run the API until interrupted."""
    server = create_server(answerer, index, log, config, host=host, port=port)
    actual_host, actual_port = server.server_address[:2]
    print(f"Teacher FAQ search endpoint: http://{actual_host}:{actual_port}")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
    finally:
        server.server_close()
    return 0
