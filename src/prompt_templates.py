"""Citation-first prompt contract.

The default implementation is deterministic and never calls a language model.
This module records the exact instructions that would be used if an LLM were
connected later: answer only from retrieved sources, quote them, cite them,
and refuse when the sources are insufficient.
"""

from __future__ import annotations

SYSTEM_RULES = """You are a school policy assistant. Follow these rules exactly:
1. Answer only with information contained in the supplied sources.
2. Quote the relevant source passage verbatim.
3. Name the document, section, and file for every answer.
4. If the sources do not contain the answer, say you could not find an approved document.
5. Never guess, and never invent a citation, policy, deadline, phone number, or name.
6. If two sources disagree, report both and do not choose one silently."""


def build_answer_prompt(question: str, sources: list[dict]) -> str:
    """Build the prompt that constrains an optional LLM to the retrieved text."""
    if not isinstance(question, str) or not question.strip():
        raise ValueError("A non-empty question is required.")
    if not isinstance(sources, list):
        raise ValueError("sources must be a list.")

    lines = [SYSTEM_RULES, "", f"Question: {question.strip()}", "", "Sources:"]
    if not sources:
        lines.append("(none)")
        lines.append("")
        lines.append(
            "No sources were retrieved. Return the fallback message and do not "
            "answer from general knowledge."
        )
        return "\n".join(lines) + "\n"

    for position, source in enumerate(sources, start=1):
        for field in ("doc_id", "title", "section", "source_file", "excerpt"):
            if field not in source:
                raise ValueError(f"Source {position} is missing '{field}'.")
        lines.append(
            f"[{position}] {source['title']} ({source['doc_id']}), "
            f"section: {source['section']}, file: {source['source_file']}"
        )
        lines.append(f"Excerpt: {source['excerpt']}")
        lines.append("")
    lines.append("Write the answer using only these sources, with a citation.")
    return "\n".join(lines) + "\n"
