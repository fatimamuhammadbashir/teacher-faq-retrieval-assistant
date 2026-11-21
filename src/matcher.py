"""Rule-based keyword and curriculum-tag matching.

The matcher scores every section of every approved document and returns a
transparent breakdown. It never generates text: the answer layer copies a
verbatim excerpt from the best section.
"""

from __future__ import annotations

from .index_loader import Index
from .text_utils import (
    best_correction,
    content_tokens,
    is_meaningful,
    is_phrase_in,
    normalize,
    stem,
    token_matches,
    tokenize,
)


class Matcher:
    """Score document sections against a natural-language question."""

    def __init__(self, index: Index, config: dict, synonyms: dict[str, list[str]]):
        self.index = index
        self.config = config
        self.synonyms = synonyms
        self._section_tokens: dict[str, set[str]] = {}
        self._title_tokens: dict[str, set[str]] = {}
        self._heading_tokens: dict[str, set[str]] = {}
        self._vocabulary: set[str] = set()
        self._correction_cache: dict[str, tuple[str, float] | None] = {}

        for document in index.documents:
            tag_terms: set[str] = set()
            for tag in document["tags"]:
                tag_terms.update(content_tokens(tag))
            title_terms = set(content_tokens(document["title"]))
            # Titles and tags are also valid vocabulary, so a real word such as
            # "educational" is never "corrected" into a different word.
            self._vocabulary.update(title_terms)
            self._vocabulary.update(tag_terms)
            for section in document["sections"]:
                # Document tags are curated metadata and are included so that a
                # tag-oriented question can match the right policy. The tag is
                # also scored separately, but this keeps recall sensible.
                terms = set(
                    content_tokens(
                        f"{section['heading']} {section['text']} "
                        + " ".join(section.get("keywords", []))
                    )
                )
                terms.update(tag_terms)
                self._section_tokens[section["section_id"]] = terms
                self._title_tokens[section["section_id"]] = title_terms
                self._heading_tokens[section["section_id"]] = set(
                    content_tokens(section["heading"])
                )
                self._vocabulary.update(terms)

    def _correct(self, token: str) -> tuple[str, float] | None:
        if token not in self._correction_cache:
            self._correction_cache[token] = best_correction(token, self._vocabulary)
        return self._correction_cache[token]

    def _tag_score(
        self,
        document: dict,
        query_tokens: set[str],
        normalized: str,
        tag_filter: str | None,
    ) -> float:
        if tag_filter is not None:
            return 1.0 if tag_filter in document["tags"] else 0.0
        for tag in document["tags"]:
            tag_terms = set(content_tokens(tag))
            if tag_terms and tag_terms.issubset(query_tokens):
                return 1.0
            if is_phrase_in(normalized, normalize(tag)):
                return 1.0
            for alias in self.synonyms.get(normalize(tag), []):
                if is_phrase_in(normalized, alias):
                    return 1.0
        return 0.0

    def search(self, query: str, tag: str | None = None, top_k: int | None = None) -> dict:
        """Return ranked sections plus a transparent score breakdown."""
        if not isinstance(query, str):
            raise ValueError("Query must be a string.")
        question = query.strip()
        if not question:
            raise ValueError("Query must not be empty.")
        max_length = int(self.config["max_query_length"])
        if len(question) > max_length:
            raise ValueError(f"Query is longer than {max_length} characters.")

        tag_filter: str | None = None
        if tag is not None:
            if not isinstance(tag, str):
                raise ValueError("Tag must be a string.")
            tag_filter = normalize(tag)
            if tag_filter not in self.index.tags:
                valid = ", ".join(self.index.tags)
                raise ValueError(f"Unknown tag '{tag}'. Valid tags: {valid}")

        if top_k is None:
            k = int(self.config["top_k_default"])
        else:
            if isinstance(top_k, bool) or not isinstance(top_k, int):
                raise ValueError("top_k must be a whole number.")
            k = top_k
        if k < 1 or k > int(self.config["top_k_max"]):
            raise ValueError(
                f"top_k must be between 1 and {self.config['top_k_max']}."
            )

        normalized = normalize(question)
        display_tokens: list[str] = []
        stems: list[str] = []
        seen: set[str] = set()
        for raw in tokenize(question):
            if not is_meaningful(raw):
                continue
            stemmed = stem(raw)
            if stemmed in seen:
                continue
            seen.add(stemmed)
            display_tokens.append(raw)
            stems.append(stemmed)

        if not stems:
            return {
                "normalized_query": normalized,
                "display_tokens": [],
                "query_terms": [],
                "corrections": {},
                "results": [],
                "resolved": False,
                "reason": "no_tokens",
                "top_score": 0.0,
                "best_doc_id": None,
            }

        corrections: dict[str, str] = {}
        correction_info: dict[str, tuple[str, float]] = {}
        effective: list[str] = []
        for display, token in zip(display_tokens, stems):
            if token in self._vocabulary:
                effective.append(token)
                continue
            correction = self._correct(token)
            if correction is None:
                effective.append(token)
            else:
                corrected_token, ratio = correction
                corrections[display] = corrected_token
                correction_info[display] = (corrected_token, ratio)
                effective.append(corrected_token)

        query_token_set = set(stems)
        query_token_set.update(effective)
        weights = self.config["weights"]
        results: list[dict] = []

        for document in self.index.documents:
            if tag_filter is not None and tag_filter not in document["tags"]:
                continue
            for section in document["sections"]:
                section_tokens = self._section_tokens[section["section_id"]]
                matched = [
                    display
                    for display, token in zip(display_tokens, effective)
                    if token_matches(token, section_tokens, self.synonyms)
                ]
                keyword_score = len(matched) / len(stems)

                title_tokens = self._title_tokens[section["section_id"]]
                heading_tokens = self._heading_tokens[section["section_id"]]
                title_hits = sum(1 for token in effective if token in title_tokens)
                heading_hits = sum(1 for token in effective if token in heading_tokens)
                # A heading is a stronger signal than the general document title,
                # so it counts twice inside the same 0.15 title component.
                title_score = min(
                    1.0,
                    (title_hits + 2 * heading_hits) / (3 * len(stems)),
                )

                tag_score = self._tag_score(
                    document, query_token_set, normalized, tag_filter
                )

                fuzzy_ratios = [
                    ratio
                    for corrected_token, ratio in correction_info.values()
                    if corrected_token in section_tokens
                ]
                fuzzy_score = (
                    min(1.0, sum(fuzzy_ratios) / len(stems)) if fuzzy_ratios else 0.0
                )

                score = (
                    weights["keyword"] * keyword_score
                    + weights["tag"] * tag_score
                    + weights["title"] * title_score
                    + weights["fuzzy"] * fuzzy_score
                )
                if score <= 0:
                    continue

                results.append(
                    {
                        "doc_id": document["doc_id"],
                        "title": document["title"],
                        "owner": document["owner"],
                        "reviewed": document["reviewed"],
                        "tags": list(document["tags"]),
                        "source_file": document["source_file"],
                        "section_id": section["section_id"],
                        "section": section["heading"],
                        "section_text": section["text"],
                        "score": round(score, 4),
                        "keyword_score": round(keyword_score, 4),
                        "tag_score": round(tag_score, 4),
                        "title_score": round(title_score, 4),
                        "fuzzy_score": round(fuzzy_score, 4),
                        "score_breakdown": {
                            "keyword": round(keyword_score, 4),
                            "tag": round(tag_score, 4),
                            "title": round(title_score, 4),
                            "fuzzy": round(fuzzy_score, 4),
                        },
                        "matched_terms": matched,
                    }
                )

        results.sort(key=lambda item: (-item["score"], item["doc_id"], item["section_id"]))
        top = results[0] if results else None
        min_score = float(self.config["min_score"])
        min_keyword = float(self.config["min_keyword_score"])

        if top is None:
            resolved = False
            reason = "no_match"
        elif top["score"] < min_score:
            resolved = False
            reason = "below_threshold"
        elif top["keyword_score"] < min_keyword:
            resolved = False
            reason = "weak_keyword_match"
        else:
            resolved = True
            reason = "resolved"

        return {
            "normalized_query": normalized,
            "display_tokens": display_tokens,
            "query_terms": effective,
            "corrections": corrections,
            "results": results[:k],
            "resolved": resolved,
            "reason": reason,
            "top_score": top["score"] if top else 0.0,
            "best_doc_id": top["doc_id"] if top else None,
        }
