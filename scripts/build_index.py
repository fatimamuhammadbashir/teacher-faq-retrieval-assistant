"""Rebuild data/index.json from the curated Markdown documents."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.index_loader import build_index, write_index  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description="Build the curated FAQ index.")
    parser.add_argument(
        "--docs-dir",
        default=str(PROJECT_ROOT / "data" / "documents"),
        help="Folder containing the Markdown policy documents.",
    )
    parser.add_argument(
        "--output",
        default=str(PROJECT_ROOT / "data" / "index.json"),
        help="Where to write the index JSON.",
    )
    args = parser.parse_args()

    index = build_index(args.docs_dir)
    write_index(index, args.output)
    print(f"Index written to {args.output}")
    print(f"Documents: {index['document_count']}")
    print(f"Sections: {index['section_count']}")
    print(f"Tags: {', '.join(index['tags'])}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
