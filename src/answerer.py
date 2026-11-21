"""Compose cited answers, or a safe fallback when no source matches."""

from __future__ import annotations

import re

from .index_loader import Index
from .matcher import Matcher
from .text_utils import content_tokens

FALLBACK_MESSAGE = "I could not find an approved document that answers this question."
LOGGED_NOTE = "The question has been logged so the policy index can be improved."
_SENTENCE_RE = re.compile(r"[^.!?\n]+[.!?]*")


def citation_for(result: dict) -> str:
    """Build the human-readable citation shown with every answer."""
    return (
        f"{result['title']} ({result['doc_id']}), "
        f"section '{result['section']}', {result['source_file']}"
    )


def pick_excerpt(
    text: str,
    terms: list[str],
    max_extra: int = 120,
    full_section_limit: int = 450,
) -> str:
    """Return a verbatim passage from ``text``.

    Short sections (450 characters or fewer) are quoted in full so that a
    concise policy is not reduced to a misleading fragment. Longer sections
    quote the most relevant sentence, or two sentences when they are short.

    The excerpt is always a slice of the original section text. It is never
    paraphrased, so the citation and the quotation cannot drift apart.
    """
    stripped = text.strip()
    if len(stripped) <= full_section_limit:
        return stripped
    spans: list[tuple[int, int]] = []
    for match in _SENTENCE_RE.finditer(text):
        start, end = match.start(), match.end()
        while start < end and text[start].isspace():
            start += 1
        while end > start and text[end - 1].isspace():
            end -= 1
        if start < end:
            spans.append((start, end))
    if not spans:
        return text.strip()

    term_set = set(terms)
    best_index = 0
    best_hits = -1
    for index, (start, end) in enumerate(spans):
        sentence_terms = set(content_tokens(text[start:end]))
        hits = len(term_set & sentence_terms)
        if hits > best_hits:
            best_hits = hits
            best_index = index

    start, end = spans[best_index]
    if end - start < max_extra and best_index + 1 < len(spans):
        next_end = spans[best_index + 1][1]
        if next_end - start <= 450:
            end = next_end
    return text[start:end].strip()


class Answerer:
    """Turn matcher results into cited answers or a logged fallback."""

    def __init__(
        self,
        index: Index,
        matcher: Matcher,
        log=None,
        config: dict | None = None,
    ):
        self.index = index
        self.matcher = matcher
        self.log = log
        self.config = config or matcher.config

    def _log_unresolved(self, question: str, match: dict, tag: str | None) -> bool:
        if self.log is None:
            return False
        self.log.append(
            question=question,
            normalized_query=match["normalized_query"],
            reason=match["reason"],
            best_score=match["top_score"],
            best_doc_id=match["best_doc_id"],
            tag_filter=tag,
        )
        return True

    def _public_result(self, candidate: dict, terms: list[str]) -> dict:
        excerpt = pick_excerpt(candidate["section_text"], terms)
        result = {
            "doc_id": candidate["doc_id"],
            "title": candidate["title"],
            "owner": candidate["owner"],
            "reviewed": candidate["reviewed"],
            "tags": candidate["tags"],
            "section": candidate["section"],
            "section_id": candidate["section_id"],
            "source_file": candidate["source_file"],
            "excerpt": excerpt,
            "score": candidate["score"],
            "score_breakdown": candidate["score_breakdown"],
            "matched_terms": candidate["matched_terms"],
        }
        result["citation"] = citation_for(result)
        return result

    def search(
        self,
        question: str,
        tag: str | None = None,
        top_k: int | None = None,
        log_unresolved: bool = True,
    ) -> dict:
        """Return cited search results, or a fallback with suggestions."""
        match = self.matcher.search(question, tag=tag, top_k=top_k)
        resolved = match["resolved"]
        payload = {
            "query": question,
            "normalized_query": match["normalized_query"],
            "tag_filter": tag,
            "resolved": resolved,
            "fallback_message": None,
            "corrections": match["corrections"],
            "results": [],
            "suggestions": [],
        }

        if resolved:
            payload["results"] = [
                self._public_result(candidate, match["query_terms"])
                for candidate in match["results"]
            ]
            return payload

        logged = self._log_unresolved(question, match, tag) if log_unresolved else False
        message = FALLBACK_MESSAGE
        if logged:
            message = f"{FALLBACK_MESSAGE} {LOGGED_NOTE}"
        payload["fallback_message"] = message

        seen: set[str] = set()
        for candidate in match["results"]:
            if candidate["doc_id"] in seen:
                continue
            seen.add(candidate["doc_id"])
            payload["suggestions"].append(
                {
                    "doc_id": candidate["doc_id"],
                    "title": candidate["title"],
                    "section": candidate["section"],
                    "score": candidate["score"],
                }
            )
            if len(payload["suggestions"]) >= 3:
                break
        return payload

    def answer(
        self,
        question: str,
        tag: str | None = None,
        top_k: int | None = None,
        log_unresolved: bool = True,
    ) -> dict:
        """Return a search payload with a single best cited ``answer``."""
        payload = self.search(
            question, tag=tag, top_k=top_k, log_unresolved=log_unresolved
        )
        payload["answer"] = payload["results"][0] if payload["resolved"] else None
        return payload

    def get_document(self, doc_id: str) -> dict | None:
        return self.index.get_document(doc_id)
