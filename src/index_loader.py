"""Build, load, and validate the curated document index."""

from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

from .text_utils import content_tokens

REQUIRED_FIELDS = ("id", "title", "owner", "reviewed", "tags")
SCHEMA_VERSION = 1


class IndexValidationError(ValueError):
    """Raised when the index or a document is malformed."""


def parse_document(path: str | Path) -> dict:
    """Parse one Markdown policy document with a simple ``Key: value`` header."""
    file_path = Path(path)
    text = file_path.read_text(encoding="utf-8")
    lines = text.splitlines()
    if "---" not in lines:
        raise IndexValidationError(f"Document has no header separator: {file_path.name}")
    separator = lines.index("---")
    header_lines = lines[:separator]
    body_lines = lines[separator + 1 :]

    header: dict[str, str] = {}
    for line in header_lines:
        if not line.strip():
            continue
        if ":" not in line:
            raise IndexValidationError(
                f"Header line is not 'Key: value' in {file_path.name}: {line!r}"
            )
        key, value = line.split(":", 1)
        header[key.strip().lower()] = value.strip()

    missing = [field for field in REQUIRED_FIELDS if not header.get(field)]
    if missing:
        raise IndexValidationError(
            f"Document {file_path.name} is missing: {', '.join(missing)}"
        )

    tags = [tag.strip() for tag in header["tags"].split(",") if tag.strip()]
    if not tags:
        raise IndexValidationError(f"Document {file_path.name} has no tags.")

    sections: list[dict] = []
    heading: str | None = None
    buffer: list[str] = []

    def flush() -> None:
        if heading is None:
            return
        body = "\n".join(buffer).strip()
        if not body:
            raise IndexValidationError(
                f"Section '{heading}' in {file_path.name} has no text."
            )
        sections.append(
            {
                "section_id": f"{header['id']}-S{len(sections) + 1}",
                "heading": heading,
                "text": body,
                "keywords": extract_keywords(f"{heading} {body}"),
            }
        )

    for line in body_lines:
        if line.startswith("## "):
            flush()
            heading = line[3:].strip()
            buffer = []
        elif line.startswith("# "):
            continue
        elif heading is not None:
            buffer.append(line)
    flush()

    if not sections:
        raise IndexValidationError(f"Document {file_path.name} has no '##' sections.")

    return {
        "doc_id": header["id"],
        "title": header["title"],
        "owner": header["owner"],
        "reviewed": header["reviewed"],
        "tags": tags,
        "source_file": f"data/documents/{file_path.name}",
        "sections": sections,
    }


def extract_keywords(text: str, limit: int = 12) -> list[str]:
    """Pick the most frequent meaningful terms, keeping first-seen order on ties."""
    terms = content_tokens(text)
    if not terms:
        return []
    counts = Counter(terms)
    first_seen = {term: index for index, term in enumerate(terms)}
    ordered = sorted(terms, key=lambda term: (-counts[term], first_seen[term]))
    return ordered[:limit]


def build_index(
    docs_dir: str | Path,
    source_prefix: str = "data/documents",
) -> dict:
    """Build a deterministic index from all Markdown files in ``docs_dir``."""
    directory = Path(docs_dir)
    paths = sorted(directory.glob("*.md"))
    if not paths:
        raise IndexValidationError(f"No Markdown documents found in {directory}")

    documents = []
    for path in paths:
        document = parse_document(path)
        document["source_file"] = f"{source_prefix}/{path.name}"
        documents.append(document)
    documents.sort(key=lambda item: item["doc_id"])

    seen_docs: set[str] = set()
    seen_sections: set[str] = set()
    all_tags: set[str] = set()
    for document in documents:
        if document["doc_id"] in seen_docs:
            raise IndexValidationError(f"Duplicate document id: {document['doc_id']}")
        seen_docs.add(document["doc_id"])
        all_tags.update(document["tags"])
        for section in document["sections"]:
            if section["section_id"] in seen_sections:
                raise IndexValidationError(
                    f"Duplicate section id: {section['section_id']}"
                )
            seen_sections.add(section["section_id"])

    return {
        "schema_version": SCHEMA_VERSION,
        "document_count": len(documents),
        "section_count": len(seen_sections),
        "tags": sorted(all_tags),
        "documents": documents,
    }


def write_index(index: dict, output_path: str | Path) -> None:
    """Write the index as readable UTF-8 JSON."""
    path = Path(output_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(index, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )


class Index:
    """A loaded index with convenient lookup helpers."""

    def __init__(self, data: dict, path: str | Path | None = None):
        self.data = data
        self.path = Path(path) if path else None
        self.documents: list[dict] = data["documents"]
        self.tags: list[str] = list(data["tags"])
        self.sections: list[dict] = []
        self._documents_by_id: dict[str, dict] = {}
        for document in self.documents:
            self._documents_by_id[document["doc_id"]] = document
            for section in document["sections"]:
                self.sections.append(
                    {
                        "doc_id": document["doc_id"],
                        "title": document["title"],
                        "owner": document["owner"],
                        "reviewed": document["reviewed"],
                        "tags": list(document["tags"]),
                        "source_file": document["source_file"],
                        **section,
                    }
                )

    def get_document(self, doc_id: str) -> dict | None:
        return self._documents_by_id.get(doc_id)

    def is_valid_tag(self, tag: str) -> bool:
        return tag in self.tags


def load_index(path: str | Path) -> Index:
    """Load and validate an index file."""
    file_path = Path(path)
    try:
        data = json.loads(file_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise IndexValidationError(f"Index is not valid JSON: {file_path}") from exc
    if not isinstance(data, dict):
        raise IndexValidationError("Index must contain a JSON object.")
    if data.get("schema_version") != SCHEMA_VERSION:
        raise IndexValidationError("Unsupported index schema version.")
    if not isinstance(data.get("documents"), list) or not data["documents"]:
        raise IndexValidationError("Index has no documents.")
    if not isinstance(data.get("tags"), list):
        raise IndexValidationError("Index has no tag list.")

    seen_docs: set[str] = set()
    seen_sections: set[str] = set()
    tag_set: set[str] = set()
    for document in data["documents"]:
        if not isinstance(document, dict):
            raise IndexValidationError("Every document must be an object.")
        for field in ("doc_id", "title", "owner", "reviewed", "source_file", "tags", "sections"):
            if field not in document:
                raise IndexValidationError(f"Document is missing '{field}'.")
        if document["doc_id"] in seen_docs:
            raise IndexValidationError(f"Duplicate document id: {document['doc_id']}")
        seen_docs.add(document["doc_id"])
        if not isinstance(document["tags"], list) or not document["tags"]:
            raise IndexValidationError(f"Document {document['doc_id']} has no tags.")
        tag_set.update(document["tags"])
        if not isinstance(document["sections"], list) or not document["sections"]:
            raise IndexValidationError(f"Document {document['doc_id']} has no sections.")
        for section in document["sections"]:
            for field in ("section_id", "heading", "text", "keywords"):
                if field not in section:
                    raise IndexValidationError(
                        f"Section in {document['doc_id']} is missing '{field}'."
                    )
            if section["section_id"] in seen_sections:
                raise IndexValidationError(
                    f"Duplicate section id: {section['section_id']}"
                )
            seen_sections.add(section["section_id"])

    if sorted(tag_set) != sorted(data["tags"]):
        raise IndexValidationError("Index tag list does not match document tags.")

    return Index(data, file_path)


def validate_index(
    index: Index,
    docs_dir: str | Path,
    source_prefix: str = "data/documents",
) -> None:
    """Check that the index is current and points at existing documents."""
    directory = Path(docs_dir)
    for document in index.documents:
        filename = Path(document["source_file"]).name
        if not (directory / filename).exists():
            raise IndexValidationError(
                f"Index entry {document['doc_id']} points to a missing document: {filename}"
            )

    rebuilt = build_index(directory, source_prefix=source_prefix)
    if rebuilt != index.data:
        raise IndexValidationError(
            "Index is out of date. Run: python scripts/build_index.py"
        )
