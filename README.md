# FIP Beginner Capstone 01 - Teacher FAQ Retrieval Assistant

A small, offline tool that helps teachers find the right passage in an approved
school-policy index, with a citation for every answer. It is a rule-based
retrieval prototype: no paid API, no API keys, and no internet connection are
required.

**Status:** complete prototype, tested, and documented. This is Project 1 of the
8 FIP Beginner capstone projects.

> **Sample data notice:** all 12 policy documents in `data/documents/` are
> synthetic examples written for this capstone. They are not real school
> policies and must not be used as legal or safeguarding guidance.

---

## What it does

The brief asks for a curated document index, a search endpoint, cited answers,
and an unresolved-question log, with the main challenge being **sources rather
than unsupported assertions**. This project implements all four:

| FIP requirement | Implementation |
|---|---|
| Curated document index | 12 approved Markdown documents compiled into `data/index.json` (47 sections) |
| Search endpoint | Local JSON API: `GET /search` on a standard-library HTTP server |
| Cited answers | Every answer is a verbatim excerpt plus document, section, file, owner, review date, and score |
| Unresolved-question log | Append-only JSONL log with timestamp, reason, best candidate, and redacted query |
| Rule-based matching | Keyword + curriculum-tag scoring with a transparent score breakdown |
| Show matching source | Citation block on every result and every CLI answer |
| Fallback when no answer | Score and keyword thresholds return an explicit refusal, never a guess |
| Sample data, tests, demo, README | 12 documents, 30 labelled questions, 82 offline tests, demo transcript, this README |

---

## Quick start

Requirements: **Python 3.13** (the project uses only the standard library).

Open a terminal in the project folder (the folder containing `app.py`), then run:

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt

# Check the curated index (no network, no API key)
python app.py validate

# Ask a question
python app.py ask "How much homework should Year 7 students get each night?"
```

`requirements.txt` contains no third-party packages. The virtual environment is
optional, but it keeps the project isolated.

The index is committed, so `python scripts/build_index.py` is only needed after
editing a document in `data/documents/`.

---

## Commands

| Command | Purpose |
|---|---|
| `python app.py ask "QUESTION"` | Return one cited answer, or a fallback |
| `python app.py ask "QUESTION" --tag exams` | Restrict the search to one curriculum tag |
| `python app.py ask "QUESTION" --top-k 2 --json` | Return two results as JSON |
| `python app.py search "QUERY"` | Show ranked sections and sources |
| `python app.py serve --port 8000` | Start the local JSON search endpoint |
| `python app.py unresolved --limit 10` | Show recent unanswered questions |
| `python app.py validate` | Verify that the index matches the documents |
| `python app.py demo` | Run the short scripted demonstration |
| `python -m unittest discover -s tests -v` | Run the full offline test suite |

All commands run from the project folder. `--log PATH` overrides the
unresolved-question log location when needed.

### Example output

```text
$ python app.py ask "Where do teachers record homework?"

Answer:
  "Teachers must set homework in the shared planner and publish it on the online
  learning platform within 24 hours of the lesson. Every task must have a clear
  deadline at least 48 hours after it is set. Teachers should record whether
  homework was completed."

Source:
  Document: Homework Policy (HW-001)
  Section:  Setting and recording
  File:     data/documents/homework_policy.md
  Owner:    Academic Office
  Reviewed: 2026-09-01
  Score:    0.82
  Matched:  teachers, record, homework

Other possible sources:
  - Homework Policy (HW-001), section 'Support and missed homework', score 0.48
  - Homework Policy (HW-001), section 'Time expectations', score 0.45
```

The quotation above is wrapped for display; the actual output is one quoted
paragraph copied verbatim from the source section.

### Fallback example

```text
$ python app.py ask "What is the school's policy on school uniform colours?"

No approved answer found.
I could not find an approved document that answers this question. The question
has been logged so the policy index can be improved.

Possible starting points (not answers):
  - Marking and Feedback Policy (AS-002), section 'Reports and grades', score 0.17
  ...
```

Suggestions are titles only. They are never presented as an answer.

---

## Local search endpoint

The API uses Python's `http.server` and binds to `127.0.0.1` by default. It is a
local demonstration service, not a public deployment.

```powershell
python app.py serve --port 8000
```

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Status, document count, section count |
| GET | `/search?q=...&tag=...&top_k=3` | Ranked cited results |
| GET | `/documents` | List indexed documents and tags |
| GET | `/document/{doc_id}` | Full approved document |
| GET | `/unresolved?limit=20` | Recent unanswered questions |

```powershell
$q = [uri]::EscapeDataString("How much homework should Year 7 get?")
Invoke-RestMethod "http://127.0.0.1:8000/search?q=$q&top_k=3"
```

```text
curl "http://127.0.0.1:8000/search?q=homework"
```

A resolved `/search` response contains `resolved: true` and up to `top_k`
results. Each result has `excerpt`, `citation`, `source_file`, `score`, and a
`score_breakdown`. An unresolved response contains `resolved: false`,
`fallback_message`, and `suggestions`; `results` is empty.

Errors use JSON:

```json
{
  "error": {
    "type": "invalid_request",
    "message": "Unknown tag 'nope'. Valid tags: ..."
  }
}
```

See `docs/api_reference.md` for the full contract and `outputs/api_examples.md`
for captured responses.

---

## How it works

1. **Curate.** Each Markdown document has a small `Key: value` header (`id`,
   `title`, `owner`, `reviewed`, `tags`) and `##` sections.
2. **Index.** `scripts/build_index.py` parses the documents, extracts section
   keywords, and writes a deterministic `data/index.json`.
3. **Normalise.** The query is lowercased, tokenised, stripped of stopwords,
   lightly stemmed, and expanded with a small synonym file.
4. **Match.** Every section is scored:

   ```text
   score = 0.55 * keyword + 0.25 * tag + 0.15 * title + 0.05 * fuzzy
   ```

   - keyword: share of query terms found in the section
   - tag: a curated document tag appears in the query (or is the filter)
   - title: document title plus double weight for the section heading
   - fuzzy: conservative correction of an obvious typo

5. **Decide.** A result is answered only when the score is at least `0.35`
   **and** at least half of the query terms matched the section. Otherwise the
   tool refuses and logs the question.
6. **Cite.** The answer layer copies a verbatim passage from the winning
   section. Short sections (450 characters or fewer) are quoted in full. Every
   answer carries the document, section, file, owner, review date, and score.

The weights and thresholds are hand-tuned on the sample questions; they are
not learned. The full rationale is in `docs/design.md`.

---

## Project structure

```text
01-Teacher-FAQ-Retrieval-Assistant\
|-- app.py                      # CLI entry point
|-- config.json                 # thresholds, weights, limits
|-- requirements.txt            # standard library only
|-- README.md
|-- src\
|   |-- index_loader.py         # parse, build, load, validate the index
|   |-- text_utils.py           # normalise, tokenise, stem, synonyms, typos
|   |-- matcher.py              # keyword and tag scoring
|   |-- answerer.py             # cited answers, fallback, excerpt selection
|   |-- prompt_templates.py     # citation-first prompt contract
|   |-- unresolved_log.py       # JSONL append and redaction
|   |-- api_server.py           # local JSON endpoints
|   |-- config.py               # configuration validation
|   `-- cli.py                  # commands and formatting
|-- data\
|   |-- documents\              # 12 synthetic Markdown policies
|   |-- index.json              # generated curated index
|   |-- synonyms.json           # abbreviations and tag aliases
|   `-- sample_queries.json     # 30 labelled evaluation questions
|-- scripts\
|   `-- build_index.py          # rebuild index.json from the documents
|-- tests\                      # 9 offline test modules + helper
|-- docs\
|   |-- design.md
|   |-- api_reference.md
|   |-- prompt_design.md
|   `-- risks_and_limitations.md
|-- outputs\
|   |-- demo_transcript.md
|   |-- search_examples.md
|   |-- api_examples.md
|   |-- evaluation_report.md
|   `-- sample_unresolved_log.jsonl
`-- var\                        # runtime log only, ignored by Git
```

---

## Sample data

`data/documents/` contains 12 synthetic documents covering homework,
assessment and feedback, behaviour and rewards, safeguarding, attendance,
special educational needs and inclusion, technology use, examinations,
educational visits, parent communication, curriculum planning, and classroom
resources. There are 47 sections and 40 tags.

`data/sample_queries.json` contains 30 labelled questions:

- 20 answerable questions with an expected document
- 6 tag-filtered questions
- 4 questions with no approved source

All content is fictional and written for this project.

---

## Tests and evaluation

```powershell
python -m unittest discover -s tests -v
```

Result on 2026-11-20: **82 tests passed, 0 failed**. The suite is fully offline:
no network calls, no API keys, and no third-party packages. API tests start and
stop a real local server on an ephemeral port.

The evaluation set is a regression check, not a benchmark:

| Measure | Result |
|---|---|
| Answerable top-1 accuracy | 20/20 (100%) |
| Tag-filtered accuracy | 6/6 (100%) |
| Unanswerable correctly refused | 4/4 (100%) |
| Excerpts verified verbatim in source | 78/78 |

Full per-question results are in `outputs/evaluation_report.md`. The small
sample size means these numbers should not be read as general accuracy claims.

---

## Design decisions

The brief asks the README to explain decisions. The main ones:

1. **Rule-based retrieval, not an LLM.** The brief's rule-based option is
   cheaper, fully offline, deterministic, and easy for a beginner to inspect.
   There is no hidden model and no API key.
2. **Extract-only answers.** The tool never paraphrases policy. It copies a
   passage, so a citation cannot drift away from the answer. This is the direct
   response to the "sources rather than unsupported assertions" challenge.
3. **Short sections are quoted in full.** The synthetic sections are concise
   (at most 276 characters). Quoting the whole section avoids a real failure
   seen during testing: a keyword-matching sentence such as "Sanctions are
   recorded on the behaviour log" could otherwise be chosen instead of the
   actual sanction sequence. Longer sections fall back to sentence selection.
4. **Two safety thresholds.** A high score is not enough: at least half of the
   query terms must match. This stops a tag or title alone from producing an
   unsupported answer.
5. **Local standard-library API.** `http.server` satisfies the "search endpoint"
   and "APIs" parts of the brief without Flask, cloud hosting, accounts, or
   ongoing cost.
6. **JSONL for unresolved questions.** Append-only writes are simple and
   crash-safe enough for a prototype, and the file can be inspected or imported
   later. Email addresses and phone-like numbers are redacted before logging.
7. **Synthetic documents.** Real policies would raise privacy, copyright, and
   accuracy concerns. Synthetic examples make the project self-contained and
   safe to share.
8. **Prompt design as a written contract.** `docs/prompt_design.md` records the
   exact constraints that would be used if an LLM were connected later. The
   shipping implementation does not call one.

---

## Limitations

- Keyword matching misses paraphrases that share no words with the document.
  The synonym file helps, but it is small and hand-maintained.
- A one-word query can be ambiguous. The keyword threshold reduces false
  answers, but it cannot understand intent.
- The 12 documents are synthetic and deliberately concise. Real policy sets
  would need more sections, owners, review dates, and governance.
- The local API has no authentication, rate limiting, or TLS. It binds to
  `127.0.0.1` and should stay local.
- The unresolved log stores question text. Redaction covers emails and
  phone-like numbers, but free-text names could still appear. Review the log
  before sharing it.
- The log has no rotation. A production version would add size limits and
  retention rules.
- The evaluation set is small and was used while tuning the weights, so the
  100% result is optimistic.
- The tool is not legal, safeguarding, or HR advice. Staff should always check
  the cited policy and escalate urgent safeguarding concerns through the proper
  channel.

More detail, including mitigations, is in `docs/risks_and_limitations.md`.

---

## Security and privacy

- No secrets, API keys, tokens, or credentials are used.
- `.gitignore` excludes `.venv/`, `.env`, `__pycache__/`, `*.pyc`, and `var/`.
- The server binds to `127.0.0.1` by default. It has no endpoints that modify the
  document index or policy files, but `GET /search` may append an unresolved
  question to the JSONL log when no approved answer is found.
- Query length is capped at 500 characters; `top_k` is capped at 5.
- The unresolved log redacts email addresses and phone-like numbers.
- All sample documents and questions are synthetic.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `Index not found` | Run `python scripts/build_index.py` |
| `Index is out of date` | Run `python scripts/build_index.py`, then `python app.py validate` |
| `Unknown tag` | Use a tag listed by `python app.py validate` |
| `Query must not be empty` | Pass a non-empty question after `ask` or `search` |
| Port already in use | Use `--port 8001` or another free port |
| PowerShell blocks activation | Run `Set-ExecutionPolicy -Scope Process Bypass`, then activate again |

---

## Documentation map

| File | Contents |
|---|---|
| `docs/design.md` | Architecture, index format, scoring formula, thresholds, trade-offs |
| `docs/api_reference.md` | Endpoint contract, parameters, responses, errors |
| `docs/prompt_design.md` | Citation-first prompt rules and the optional LLM boundary |
| `docs/risks_and_limitations.md` | Risks, mitigations, and what the prototype does not do |
| `outputs/demo_transcript.md` | Full scripted demo output |
| `outputs/search_examples.md` | Eleven worked searches, including a fallback |
| `outputs/api_examples.md` | Captured API responses |
| `outputs/evaluation_report.md` | Per-question evaluation results |
| `outputs/sample_unresolved_log.jsonl` | Example unresolved-question records |

---

## FIP brief checklist

- [x] Curated document index
- [x] Search endpoint
- [x] Cited answers
- [x] Unresolved-question log
- [x] Rule-based keyword and curriculum-tag matching
- [x] Matching source shown for every answer
- [x] Fallback when no approved answer is available
- [x] Beginner-friendly Python
- [x] No paid API or API key
- [x] Independent project folder
- [x] Sample data, tested core flows, short demo, README explaining decisions
- [x] Tests and documentation
