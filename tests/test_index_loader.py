"""Tests for document parsing, index building, and index validation."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from helpers import DOCS_DIR, INDEX_PATH, PROJECT_ROOT, load_project_index  # noqa: E402

from src.index_loader import (  # noqa: E402
    IndexValidationError,
    build_index,
    load_index,
    parse_document,
    validate_index,
)


def write_document(
    folder: Path,
    filename: str,
    doc_id: str,
    body: str = "## Section one\nSome approved text about homework.",
    owner: str = "Test Owner",
    tags: str = "homework",
) -> Path:
    path = folder / filename
    path.write_text(
        f"id: {doc_id}\n"
        f"title: Test Policy\nowner: {owner}\nreviewed: 2026-01-01\n"
        f"tags: {tags}\n---\n# Test Policy\n\n{body}\n",
        encoding="utf-8",
    )
    return path


class IndexLoaderTests(unittest.TestCase):
    def test_load_real_index_has_expected_counts(self):
        index = load_project_index()
        self.assertEqual(len(index.documents), 12)
        self.assertEqual(len(index.sections), 47)
        self.assertIn("homework", index.tags)
        self.assertIn("safeguarding", index.tags)

    def test_every_source_file_exists(self):
        index = load_project_index()
        for document in index.documents:
            self.assertTrue(
                (PROJECT_ROOT / document["source_file"]).exists(),
                document["source_file"],
            )

    def test_parse_document_reads_header_and_sections(self):
        document = parse_document(DOCS_DIR / "homework_policy.md")
        self.assertEqual(document["doc_id"], "HW-001")
        self.assertEqual(document["title"], "Homework Policy")
        self.assertIn("homework", document["tags"])
        self.assertGreaterEqual(len(document["sections"]), 3)
        self.assertTrue(document["sections"][0]["text"])
        self.assertTrue(document["sections"][0]["keywords"])

    def test_real_index_is_current(self):
        validate_index(load_project_index(), DOCS_DIR)

    def test_duplicate_document_id_is_rejected(self):
        with tempfile.TemporaryDirectory() as temporary:
            folder = Path(temporary)
            write_document(folder, "one.md", "D-001")
            write_document(folder, "two.md", "D-001")
            with self.assertRaises(IndexValidationError):
                build_index(folder)

    def test_duplicate_section_id_is_rejected(self):
        with tempfile.TemporaryDirectory() as temporary:
            folder = Path(temporary)
            data = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
            first_document = data["documents"][0]
            first_document["sections"].append(dict(first_document["sections"][0]))
            path = folder / "index.json"
            path.write_text(json.dumps(data), encoding="utf-8")
            with self.assertRaises(IndexValidationError):
                load_index(path)

    def test_missing_required_header_field_is_rejected(self):
        with tempfile.TemporaryDirectory() as temporary:
            folder = Path(temporary)
            path = folder / "missing_owner.md"
            path.write_text(
                "id: D-001\ntitle: Test Policy\nreviewed: 2026-01-01\n"
                "tags: homework\n---\n# Test\n\n## One\nSome text.\n",
                encoding="utf-8",
            )
            with self.assertRaises(IndexValidationError):
                build_index(folder)

    def test_empty_section_is_rejected(self):
        with tempfile.TemporaryDirectory() as temporary:
            folder = Path(temporary)
            write_document(folder, "empty.md", "D-001", body="## Empty section\n\n")
            with self.assertRaises(IndexValidationError):
                build_index(folder)

    def test_unsupported_schema_version_is_rejected(self):
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / "index.json"
            path.write_text(
                json.dumps({"schema_version": 99, "documents": [], "tags": []}),
                encoding="utf-8",
            )
            with self.assertRaises(IndexValidationError):
                load_index(path)

    def test_get_document_known_and_unknown(self):
        index = load_project_index()
        self.assertEqual(index.get_document("HW-001")["title"], "Homework Policy")
        self.assertIsNone(index.get_document("NOPE-999"))

    def test_stale_index_is_detected(self):
        index = load_project_index()
        index.data["documents"][0]["sections"][0]["text"] += " Changed."
        with self.assertRaises(IndexValidationError):
            validate_index(index, DOCS_DIR)


if __name__ == "__main__":
    unittest.main()
