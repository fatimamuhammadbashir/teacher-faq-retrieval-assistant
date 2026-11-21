"""Load and validate the project configuration."""

from __future__ import annotations

import copy
import json
from pathlib import Path

DEFAULT_CONFIG = {
    "min_score": 0.35,
    "min_keyword_score": 0.5,
    "weights": {
        "keyword": 0.55,
        "tag": 0.25,
        "title": 0.15,
        "fuzzy": 0.05,
    },
    "top_k_default": 3,
    "top_k_max": 5,
    "max_query_length": 500,
    "log_path": "var/unresolved_questions.jsonl",
}


def load_config(path: str | Path | None = None) -> dict:
    """Load config.json and apply defaults for any missing value."""
    config = copy.deepcopy(DEFAULT_CONFIG)
    if path is not None:
        file_path = Path(path)
        if not file_path.exists():
            raise FileNotFoundError(f"Config file not found: {file_path}")
        try:
            raw = json.loads(file_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            raise ValueError(f"Config file is not valid JSON: {file_path}") from exc
        if not isinstance(raw, dict):
            raise ValueError("Config file must contain a JSON object.")
        for key, value in raw.items():
            if key == "weights":
                if not isinstance(value, dict):
                    raise ValueError("'weights' must be an object.")
                config["weights"].update(value)
            else:
                config[key] = value

    weights = config["weights"]
    for name in ("keyword", "tag", "title", "fuzzy"):
        if name not in weights or not isinstance(weights[name], (int, float)):
            raise ValueError(f"Weight '{name}' must be a number.")
        if weights[name] < 0:
            raise ValueError(f"Weight '{name}' must not be negative.")
    total = sum(float(weights[name]) for name in ("keyword", "tag", "title", "fuzzy"))
    if abs(total - 1.0) > 0.01:
        raise ValueError("The four weights must add up to 1.0.")

    for name in ("min_score", "min_keyword_score"):
        value = config[name]
        if not isinstance(value, (int, float)) or not 0 <= value <= 1:
            raise ValueError(f"'{name}' must be between 0 and 1.")

    if not isinstance(config["top_k_default"], int) or config["top_k_default"] < 1:
        raise ValueError("'top_k_default' must be a positive whole number.")
    if not isinstance(config["top_k_max"], int) or config["top_k_max"] < 1:
        raise ValueError("'top_k_max' must be a positive whole number.")
    if config["top_k_default"] > config["top_k_max"]:
        raise ValueError("'top_k_default' cannot be greater than 'top_k_max'.")
    if not isinstance(config["max_query_length"], int) or config["max_query_length"] < 1:
        raise ValueError("'max_query_length' must be a positive whole number.")
    if not isinstance(config["log_path"], str) or not config["log_path"].strip():
        raise ValueError("'log_path' must be a non-empty string.")
    return config
