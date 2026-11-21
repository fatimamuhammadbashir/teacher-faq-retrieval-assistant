"""Text cleaning, tokenisation, stemming, and synonym helpers.

The project deliberately uses simple, explainable rules instead of a machine
learning model. Every step here is deterministic and easy to test.
"""

from __future__ import annotations

import difflib
import json
import re
from pathlib import Path

# A small stopword list keeps the keyword score focused on meaningful terms.
STOPWORDS = frozenset(
    """
    a an the is are was were be been being am
    do does did doing done have has had having
    i me my we our us you your he him his she her it its they them their
    this that these those there here
    of to in on at for with about from by into over under
    and or but if then than so because as
    how what when where who whom why which
    should must can could would will shall may might
    get gets got need needs needed please tell explain give make made
    much many each per also just very really
    """.split()
)

_WORD_RE = re.compile(r"[a-z0-9]+")
_APOSTROPHE_RE = re.compile(r"'s\b")
_NON_ALNUM_RE = re.compile(r"[^a-z0-9']+")
_SPACE_RE = re.compile(r"\s+")


def normalize(text: str) -> str:
    """Lowercase text and reduce it to clean words separated by spaces."""
    if not isinstance(text, str):
        raise TypeError("text must be a string")
    lowered = text.lower().replace("\u2019", "'")
    lowered = _APOSTROPHE_RE.sub("", lowered)
    lowered = _NON_ALNUM_RE.sub(" ", lowered)
    lowered = lowered.replace("'", " ")
    return _SPACE_RE.sub(" ", lowered).strip()


def tokenize(text: str) -> list[str]:
    """Return lowercase word and number tokens in order."""
    return _WORD_RE.findall(normalize(text))


def stem(token: str) -> str:
    """Apply a tiny, transparent plural stemmer.

    The same function is used for documents and queries, so odd forms such as
    "classes" -> "classe" still match each other. No external stemmer is used.
    """
    if len(token) <= 3:
        return token
    if token.endswith("ies") and len(token) > 4:
        return token[:-3] + "y"
    if token.endswith("s") and not token.endswith("ss"):
        return token[:-1]
    return token


def is_meaningful(token: str) -> bool:
    """Keep words longer than one letter and all numbers (for "Year 7")."""
    return token not in STOPWORDS and (len(token) > 1 or token.isdigit())


def content_tokens(text: str) -> list[str]:
    """Return unique, stemmed, meaningful tokens in first-seen order."""
    seen: set[str] = set()
    result: list[str] = []
    for token in tokenize(text):
        if not is_meaningful(token):
            continue
        stemmed = stem(token)
        if stemmed in seen:
            continue
        seen.add(stemmed)
        result.append(stemmed)
    return result


def load_synonyms(path: str | Path) -> dict[str, list[str]]:
    """Load the synonym file and validate its simple JSON shape."""
    file_path = Path(path)
    try:
        raw = json.loads(file_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise ValueError(f"Synonyms file is not valid JSON: {file_path}") from exc
    if not isinstance(raw, dict):
        raise ValueError("Synonyms file must contain a JSON object.")
    cleaned: dict[str, list[str]] = {}
    for key, aliases in raw.items():
        if not isinstance(key, str) or not key.strip():
            raise ValueError("Every synonym key must be a non-empty string.")
        if not isinstance(aliases, list) or not all(
            isinstance(alias, str) and alias.strip() for alias in aliases
        ):
            raise ValueError(f"Synonyms for '{key}' must be a list of strings.")
        cleaned[normalize(key)] = [normalize(alias) for alias in aliases if normalize(alias)]
    return cleaned


def is_phrase_in(normalized_text: str, phrase: str) -> bool:
    """Return True when a whole phrase appears in already-normalised text."""
    if not phrase:
        return False
    pattern = r"(?<![a-z0-9])" + re.escape(phrase) + r"(?![a-z0-9])"
    return re.search(pattern, normalized_text) is not None


def alias_token_groups(token: str, synonyms: dict[str, list[str]]) -> list[list[str]]:
    """Return synonym aliases for a token as lists of content tokens."""
    groups: list[list[str]] = []
    for alias in synonyms.get(token, []):
        terms = content_tokens(alias)
        if terms:
            groups.append(terms)
    return groups


def token_matches(
    token: str,
    section_tokens: set[str],
    synonyms: dict[str, list[str]],
) -> bool:
    """Check whether a token, or one of its aliases, appears in a section."""
    if token in section_tokens:
        return True
    for alias_terms in alias_token_groups(token, synonyms):
        if all(term in section_tokens for term in alias_terms):
            return True
    return False


def edit_distance(left: str, right: str) -> int:
    """Small Levenshtein distance used only for typo correction."""
    if left == right:
        return 0
    if not left:
        return len(right)
    if not right:
        return len(left)
    previous = list(range(len(right) + 1))
    for i, left_char in enumerate(left, start=1):
        current = [i]
        for j, right_char in enumerate(right, start=1):
            insert = current[j - 1] + 1
            delete = previous[j] + 1
            replace = previous[j - 1] + (left_char != right_char)
            current.append(min(insert, delete, replace))
        previous = current
    return previous[-1]


def best_correction(
    token: str,
    vocabulary: set[str],
) -> tuple[str, float] | None:
    """Find a close vocabulary word for an obvious typo.

    Corrections are deliberately conservative: the same first letter, a length
    difference of at most two, and an edit distance of at most two. This stops
    an unrelated word from being "corrected" into a policy term.
    """
    if len(token) < 4:
        return None
    best: tuple[str, float] | None = None
    for candidate in vocabulary:
        if candidate[0] != token[0]:
            continue
        if abs(len(candidate) - len(token)) > 2:
            continue
        if edit_distance(token, candidate) > 2:
            continue
        ratio = difflib.SequenceMatcher(None, token, candidate).ratio()
        if ratio < 0.82:
            continue
        if best is None or ratio > best[1]:
            best = (candidate, ratio)
    return best
