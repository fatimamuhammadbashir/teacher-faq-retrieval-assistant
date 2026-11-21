"""Shared helpers for the offline test suite."""

from __future__ import annotations

import json
import sys
import threading
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import urlopen

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.answerer import Answerer  # noqa: E402
from src.api_server import create_server  # noqa: E402
from src.config import load_config  # noqa: E402
from src.index_loader import load_index  # noqa: E402
from src.matcher import Matcher  # noqa: E402
from src.text_utils import load_synonyms  # noqa: E402
from src.unresolved_log import UnresolvedLog  # noqa: E402

INDEX_PATH = PROJECT_ROOT / "data" / "index.json"
DOCS_DIR = PROJECT_ROOT / "data" / "documents"
SYNONYMS_PATH = PROJECT_ROOT / "data" / "synonyms.json"
CONFIG_PATH = PROJECT_ROOT / "config.json"


def load_project_index():
    return load_index(INDEX_PATH)


def load_project_config():
    return load_config(CONFIG_PATH)


def load_project_synonyms():
    return load_synonyms(SYNONYMS_PATH)


def make_matcher(index=None, config=None, synonyms=None):
    index = index or load_project_index()
    config = config or load_project_config()
    synonyms = synonyms or load_project_synonyms()
    return Matcher(index, config, synonyms)


def make_answerer(log_path=None, log=None):
    index = load_project_index()
    config = load_project_config()
    matcher = Matcher(index, config, load_project_synonyms())
    if log is None and log_path is not None:
        log = UnresolvedLog(log_path)
    return Answerer(index, matcher, log=log, config=config)


def start_test_server(answerer, index, log, config):
    server = create_server(
        answerer, index, log, config, host="127.0.0.1", port=0
    )
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base_url = f"http://127.0.0.1:{server.server_address[1]}"
    return server, thread, base_url


def stop_test_server(server, thread):
    server.shutdown()
    server.server_close()
    thread.join(timeout=5)


def get_json(url: str) -> tuple[int, dict]:
    try:
        with urlopen(url, timeout=10) as response:
            return response.status, json.loads(response.read().decode("utf-8"))
    except HTTPError as exc:
        return exc.code, json.loads(exc.read().decode("utf-8"))
