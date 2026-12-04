"""Command-line interface for the Teacher FAQ Retrieval Assistant."""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass
from pathlib import Path

from .answerer import Answerer
from .api_server import run_server
from .config import load_config
from .index_loader import (
    IndexValidationError,
    load_index,
    validate_index,
)
from .matcher import Matcher
from .text_utils import load_synonyms
from .unresolved_log import UnresolvedLog

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CONFIG = PROJECT_ROOT / "config.json"
DEFAULT_INDEX = PROJECT_ROOT / "data" / "index.json"
DEFAULT_DOCS = PROJECT_ROOT / "data" / "documents"
DEFAULT_SYNONYMS = PROJECT_ROOT / "data" / "synonyms.json"


@dataclass
class Runtime:
    project_root: Path
    config: dict
    index: object
    synonyms: dict
    matcher: Matcher
    log: UnresolvedLog
    answerer: Answerer


def _resolve(path: str | Path | None, default: Path) -> Path:
    if path is None:
        return default
    candidate = Path(path)
    return candidate if candidate.is_absolute() else PROJECT_ROOT / candidate


def build_runtime(
    config_path: str | Path | None = None,
    index_path: str | Path | None = None,
    synonyms_path: str | Path | None = None,
    log_path: str | Path | None = None,
) -> Runtime:
    """Load the index, synonyms, config, and answerer."""
    config = load_config(_resolve(config_path, DEFAULT_CONFIG))
    index_file = _resolve(index_path, DEFAULT_INDEX)
    if not index_file.exists():
        raise FileNotFoundError(
            f"Index not found: {index_file}. Run: python scripts/build_index.py"
        )
    index = load_index(index_file)
    synonyms = load_synonyms(_resolve(synonyms_path, DEFAULT_SYNONYMS))
    matcher = Matcher(index, config, synonyms)
    log_file = _resolve(log_path, PROJECT_ROOT / config["log_path"])
    log = UnresolvedLog(log_file)
    answerer = Answerer(index, matcher, log=log, config=config)
    return Runtime(
        project_root=PROJECT_ROOT,
        config=config,
        index=index,
        synonyms=synonyms,
        matcher=matcher,
        log=log,
        answerer=answerer,
    )


def format_ask(payload: dict) -> str:
    if not payload["resolved"]:
        lines = ["No approved answer found.", payload["fallback_message"]]
        if payload["suggestions"]:
            lines.append("")
            lines.append("Possible starting points (not answers):")
            for suggestion in payload["suggestions"]:
                lines.append(
                    f"  - {suggestion['title']} ({suggestion['doc_id']}), "
                    f"section '{suggestion['section']}', "
                    f"score {suggestion['score']:.2f}"
                )
        return "\n".join(lines)

    answer = payload["answer"]
    lines = [
        "Answer:",
        f'  "{answer["excerpt"]}"',
        "",
        "Source:",
        f"  Document: {answer['title']} ({answer['doc_id']})",
        f"  Section:  {answer['section']}",
        f"  File:     {answer['source_file']}",
        f"  Owner:    {answer['owner']}",
        f"  Reviewed: {answer['reviewed']}",
        f"  Score:    {answer['score']:.2f}",
        f"  Matched:  {', '.join(answer['matched_terms'])}",
    ]
    if payload.get("corrections"):
        corrections = ", ".join(
            f"{original} -> {corrected}"
            for original, corrected in payload["corrections"].items()
        )
        lines.append(f"  Corrected: {corrections}")
    others = payload["results"][1:]
    if others:
        lines.append("")
        lines.append("Other possible sources:")
        for result in others:
            lines.append(
                f"  - {result['title']} ({result['doc_id']}), "
                f"section '{result['section']}', score {result['score']:.2f}"
            )
    return "\n".join(lines)


def format_search(payload: dict) -> str:
    if not payload["resolved"]:
        return format_ask(payload)

    lines = [f'Search results for: "{payload["query"]}"']
    for position, result in enumerate(payload["results"], start=1):
        lines.append("")
        lines.append(
            f"[{position}] {result['title']} ({result['doc_id']}) - "
            f"section: {result['section']} - score {result['score']:.2f}"
        )
        lines.append(f'    "{result["excerpt"]}"')
        lines.append(f"    Source: {result['source_file']}")
    return "\n".join(lines)


def format_unresolved(records: list[dict]) -> str:
    if not records:
        return "No unresolved questions logged."
    lines = ["Recent unresolved questions:"]
    for record in records:
        lines.append(
            f"- {record.get('timestamp_utc', '?')} | "
            f"{record.get('reason', '?')} | {record.get('query', '?')}"
        )
    return "\n".join(lines)


DEMO_QUESTIONS = [
    ("How much homework should Year 7 students get each night?", None),
    ("Who do I tell if I am worried about a student's safety?", None),
    ("What are the rewards for good behaviour?", None),
    ("What happens if a student misses an exam?", "exams"),
    ("How much notice is needed to plan an educational visit?", None),
    ("What is the school's policy on school uniform colours?", None),
    ("How do I apply for a teaching job at the school?", None),
]


def run_demo(runtime: Runtime) -> int:
    print("Teacher FAQ Retrieval Assistant - demo")
    print("=" * 48)
    for position, (question, tag) in enumerate(DEMO_QUESTIONS, start=1):
        suffix = f" [tag={tag}]" if tag else ""
        print("")
        print(f"[{position}] {question}{suffix}")
        print("-" * 48)
        payload = runtime.answerer.answer(question, tag=tag)
        print(format_ask(payload))
    print("")
    print(f"Unresolved questions were appended to: {runtime.log.path}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="app.py",
        description="Search approved school policy documents and get cited answers.",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    ask = subparsers.add_parser("ask", help="Ask one question and get a cited answer.")
    ask.add_argument("question", help="The question to ask.")
    ask.add_argument("--tag", default=None, help="Restrict the search to one tag.")
    ask.add_argument("--top-k", type=int, default=None, help="Number of results (1-5).")
    ask.add_argument("--json", action="store_true", help="Print the full JSON payload.")
    ask.add_argument("--log", default=None, help="Override the unresolved-question log path.")

    search = subparsers.add_parser("search", help="Show ranked sections and sources.")
    search.add_argument("question", help="The search query.")
    search.add_argument("--tag", default=None, help="Restrict the search to one tag.")
    search.add_argument("--top-k", type=int, default=None, help="Number of results (1-5).")
    search.add_argument("--json", action="store_true", help="Print the full JSON payload.")
    search.add_argument("--log", default=None, help="Override the unresolved-question log path.")

    validate = subparsers.add_parser("validate", help="Check the curated index.")
    validate.add_argument("--json", action="store_true", help="Print the result as JSON.")

    unresolved = subparsers.add_parser(
        "unresolved", help="Show recently unanswered questions."
    )
    unresolved.add_argument("--limit", type=int, default=20, help="How many records to show.")
    unresolved.add_argument("--json", action="store_true", help="Print the full JSON payload.")
    unresolved.add_argument("--log", default=None, help="Override the log path.")

    serve = subparsers.add_parser("serve", help="Run the local JSON search endpoint.")
    serve.add_argument("--host", default="127.0.0.1", help="Host to bind (default: 127.0.0.1).")
    serve.add_argument("--port", type=int, default=8000, help="Port to bind (default: 8000).")
    serve.add_argument("--log", default=None, help="Override the unresolved-question log path.")

    serve_ui = subparsers.add_parser(
        "serve-ui",
        help="Serve the built React application and its JSON API from one local port.",
    )
    serve_ui.add_argument("--host", default="127.0.0.1", help="Host to bind (default: 127.0.0.1).")
    serve_ui.add_argument("--port", type=int, default=8000, help="Port to bind (default: 8000).")
    serve_ui.add_argument("--log", default=None, help="Override the unresolved-question log path.")
    serve_ui.add_argument(
        "--static-dir",
        default=None,
        help="Override the frontend build directory (default: frontend/dist).",
    )

    demo = subparsers.add_parser("demo", help="Run a short scripted demonstration.")
    demo.add_argument("--log", default=None, help="Override the unresolved-question log path.")

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        if args.command == "validate":
            runtime = build_runtime()
            validate_index(runtime.index, runtime.project_root / "data" / "documents")
            payload = {
                "status": "ok",
                "documents": len(runtime.index.documents),
                "sections": len(runtime.index.sections),
                "tags": runtime.index.tags,
            }
            if args.json:
                print(json.dumps(payload, indent=2, ensure_ascii=False))
            else:
                print("Index OK")
                print(f"Documents: {payload['documents']}")
                print(f"Sections: {payload['sections']}")
                print(f"Tags: {', '.join(payload['tags'])}")
            return 0

        if args.command == "serve":
            runtime = build_runtime(log_path=args.log)
            return run_server(
                runtime.answerer,
                runtime.index,
                runtime.log,
                runtime.config,
                host=args.host,
                port=args.port,
            )

        if args.command == "serve-ui":
            from .web_server import run_web_server

            runtime = build_runtime(log_path=args.log)
            return run_web_server(
                runtime.answerer,
                runtime.index,
                runtime.log,
                runtime.config,
                host=args.host,
                port=args.port,
                static_dir=args.static_dir,
            )

        if args.command == "demo":
            runtime = build_runtime(log_path=args.log)
            return run_demo(runtime)

        if args.command == "unresolved":
            runtime = build_runtime(log_path=args.log)
            records = runtime.log.read(limit=args.limit)
            if args.json:
                print(json.dumps({"count": len(records), "records": records}, indent=2, ensure_ascii=False))
            else:
                print(format_unresolved(records))
            return 0

        if args.command in {"ask", "search"}:
            runtime = build_runtime(log_path=args.log)
            if args.command == "ask":
                payload = runtime.answerer.answer(
                    args.question, tag=args.tag, top_k=args.top_k
                )
                if args.json:
                    print(json.dumps(payload, indent=2, ensure_ascii=False))
                else:
                    print(format_ask(payload))
            else:
                payload = runtime.answerer.search(
                    args.question, tag=args.tag, top_k=args.top_k
                )
                if args.json:
                    print(json.dumps(payload, indent=2, ensure_ascii=False))
                else:
                    print(format_search(payload))
            return 0

        parser.error("Unknown command.")
    except (ValueError, FileNotFoundError, IndexValidationError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
    return 0
