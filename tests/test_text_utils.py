"""Tests for text normalisation, stemming, synonyms, and typo correction."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from helpers import SYNONYMS_PATH  # noqa: E402

from src.text_utils import (  # noqa: E402
    best_correction,
    content_tokens,
    edit_distance,
    is_phrase_in,
    load_synonyms,
    normalize,
    stem,
    tokenize,
)


class TextUtilsTests(unittest.TestCase):
    def test_normalize_lowercases_and_removes_punctuation(self):
        self.assertEqual(
            normalize("How much HOMEWORK, really?!"),
            "how much homework really",
        )

    def test_normalize_handles_apostrophes(self):
        self.assertEqual(normalize("student's work"), "student work")
        self.assertEqual(normalize("parents' evening"), "parents evening")

    def test_tokenize_keeps_numbers(self):
        self.assertEqual(tokenize("Year 7 and Year 10"), ["year", "7", "and", "year", "10"])

    def test_content_tokens_remove_stopwords(self):
        self.assertEqual(content_tokens("How much homework should we set?"), ["homework", "set"])

    def test_content_tokens_keep_year_numbers(self):
        self.assertIn("7", content_tokens("What about Year 7?"))

    def test_stem_handles_plurals(self):
        self.assertEqual(stem("policies"), "policy")
        self.assertEqual(stem("targets"), "target")
        self.assertEqual(stem("class"), "class")

    def test_load_real_synonyms(self):
        synonyms = load_synonyms(SYNONYMS_PATH)
        self.assertIn("sen", synonyms)
        self.assertIn("homework", synonyms["hw"])

    def test_load_synonyms_rejects_bad_shape(self):
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / "bad.json"
            path.write_text('["not", "an", "object"]', encoding="utf-8")
            with self.assertRaises(ValueError):
                load_synonyms(path)

    def test_is_phrase_in_uses_word_boundaries(self):
        self.assertTrue(is_phrase_in("how much homework is set", "homework"))
        self.assertFalse(is_phrase_in("homeworkclub", "homework"))

    def test_edit_distance(self):
        self.assertEqual(edit_distance("homework", "homewrok"), 2)
        self.assertEqual(edit_distance("same", "same"), 0)

    def test_best_correction_finds_obvious_typo(self):
        correction = best_correction("homewrok", {"homework", "policy", "target"})
        self.assertIsNotNone(correction)
        self.assertEqual(correction[0], "homework")

    def test_best_correction_is_conservative(self):
        self.assertIsNone(best_correction("colours", {"hours", "policy", "target"}))
        self.assertIsNone(best_correction("job", {"homework", "policy"}))


if __name__ == "__main__":
    unittest.main()
