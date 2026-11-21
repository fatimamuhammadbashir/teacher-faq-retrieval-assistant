# Design

## 1. Goal and constraints

The tool answers teacher questions from an **approved** policy index and always
shows the source. The brief's central challenge is to return sources rather
than unsupported assertions, so the design makes it difficult to produce an
answer without a matching passage.

Constraints:

- beginner-friendly Python
- no paid API, API key, or cloud service
- offline operation
- one independent project folder
- deterministic, inspectable behaviour

## 2. High-level architecture

```text
data/documents/*.md
        |
        |  scripts/build_index.py (parse + validate + keywords)
        v
   data/index.json
        |
        +--> src/index_loader.py -- load + integrity checks
        |
question --> src/text_utils.py -- normalise, tokenise, stem, synonyms
        |
        v
   src/matcher.py -- score every section, apply thresholds
        |
        +--> resolved ---------> src/answerer.py -- verbatim excerpt + citation
        |                              |
        |                              +--> CLI (src/cli.py)
        |                              +--> API (src/api_server.py)
        |
        `--> unresolved -------> src/unresolved_log.py (JSONL, redacted)
```

The matcher and answerer are separate on purpose:

- the **matcher** decides whether an approved section is relevant enough;
- the **answerer** decides which words to quote and builds the citation.

The answerer cannot invent a document: it only receives sections that already
exist in the index.

## 3. Document and index model

Each source document is Markdown with a simple header. A full YAML parser is not
needed, which keeps the project standard-library only.

```text
id: HW-001
title: Homework Policy
owner: Academic Office
reviewed: 2026-09-01
tags: homework, workload, assessment
---
# Homework Policy

## Time expectations
Year 7 students should expect 45 to 60 minutes of homework per night.
```

The builder:

1. reads every `*.md` file in `data/documents/`;
2. parses the header and `##` sections;
3. rejects missing metadata, empty sections, and duplicate IDs;
4. extracts up to 12 keywords per section from the heading and text;
5. writes `data/index.json` with a stable schema and no timestamps, so repeated
   builds are byte-for-byte deterministic.

Index shape:

```json
{
  "schema_version": 1,
  "document_count": 12,
  "section_count": 47,
  "tags": ["absence", "assessment", "..."],
  "documents": [
    {
      "doc_id": "HW-001",
      "title": "Homework Policy",
      "owner": "Academic Office",
      "reviewed": "2026-09-01",
      "tags": ["homework", "workload", "assessment"],
      "source_file": "data/documents/homework_policy.md",
      "sections": [
        {
          "section_id": "HW-001-S1",
          "heading": "Time expectations",
          "text": "Year 7 students should expect ...",
          "keywords": ["year", "students", "homework", "..."]
        }
      ]
    }
  ]
}
```

`validate_index()` rebuilds the index in memory and compares it with the stored
file. A stale index is an error, not a warning. This prevents the searchable
text from silently diverging from the approved documents.

## 4. Query processing

`src/text_utils.py` performs small, testable steps:

1. lowercase and normalise curly apostrophes;
2. remove punctuation and split into words and numbers;
3. remove a short stopword list (`the`, `how`, `should`, ...);
4. keep numbers so "Year 7" is meaningful;
5. apply a tiny plural stemmer (`policies -> policy`, `targets -> target`);
6. expand abbreviations through `data/synonyms.json`
   (`sen`, `ehcp`, `dsl`, `ict`, `field trip`, ...).

The stemmer is deliberately simple. Both documents and queries use the same
function, so even an imperfect form still matches consistently.

### Typo correction

An unknown query token is corrected only when all of these are true:

- at least four characters;
- same first letter as the candidate;
- length difference at most two;
- edit distance at most two;
- similarity ratio at least 0.82.

The correction is recorded in the response (`corrections`) so the user can see
it. The conservative rules prevent `colours` from becoming `hours` or
`departing` from becoming `department`.

## 5. Scoring

For every section of every document:

```text
score = 0.55 * keyword
      + 0.25 * tag
      + 0.15 * title
      + 0.05 * fuzzy
```

| Component | Definition |
|---|---|
| `keyword` | matched query terms divided by total query terms |
| `tag` | 1.0 when a curated document tag appears in the query, or when the tag filter selects the document; otherwise 0.0 |
| `title` | `(title_hits + 2 * heading_hits) / (3 * query_terms)` |
| `fuzzy` | average similarity of typo corrections whose corrected word appears in the section, divided by query length and capped at 1.0 |

Why include document tags in the section term set? A question such as "What are
the rewards for good behaviour?" contains a tag word that might not appear in
the specific section text. Including curated tags keeps recall sensible. The
heading is weighted twice inside the title component so that the specific
section still wins over sibling sections that share the same document tags.

The full breakdown is returned with every result, so a ranking is explainable
without reading the code.

### Answer gate

A result is answered only when **both** conditions hold:

```text
top score       >= min_score          (default 0.35)
top keyword     >= min_keyword_score  (default 0.5)
```

The second condition is a safety rule. Without it, a matching tag or title
alone could produce an answer that does not actually address the question. If
the score is high but fewer than half of the query terms match, the result is
rejected with reason `weak_keyword_match`.

When no section passes, the reason is one of:

| Reason | Meaning |
|---|---|
| `no_tokens` | The query contained only stopwords or punctuation |
| `no_match` | No section had a positive score |
| `below_threshold` | The best score was below `min_score` |
| `weak_keyword_match` | The score was acceptable but too few query terms matched |

## 6. Answer construction

`src/answerer.py` builds a public result with:

- `doc_id`, `title`, `owner`, `reviewed`, `tags`
- `section`, `section_id`, `source_file`
- `excerpt`
- `score` and `score_breakdown`
- `matched_terms`
- `citation`

### Excerpt policy

- If a section is **450 characters or fewer**, the whole section is quoted.
  The sample sections are at most 276 characters, so this applies to all
  current documents.
- Longer sections quote the sentence with the most query-term overlap, plus the
  next sentence when the first is short.

Why quote short sections in full? During testing, sentence selection chose
"Sanctions are recorded on the behaviour log" for a question about the sanction
sequence, because that sentence contained the query words. Quoting the whole
concise section gives the complete, correct policy. The excerpt is still an
exact slice of the source, so the citation remains verifiable.

The excerpt is **never** rewritten, summarised, or completed from general
knowledge. The fallback contains no policy content at all.

## 7. Unresolved-question log

When the gate rejects a question, `UnresolvedLog.append()` writes one JSON
object per line:

```json
{
  "timestamp_utc": "2026-11-20T10:15:00Z",
  "query": "What is the cafeteria menu this week?",
  "normalized_query": "what is the cafeteria menu this week",
  "reason": "below_threshold",
  "best_score": 0.17,
  "best_doc_id": "AS-002",
  "tag_filter": null
}
```

- The file is `var/unresolved_questions.jsonl` by default and is ignored by Git.
- Writes are append-only; the log is never rewritten.
- Email addresses and phone-like numbers are redacted before writing.
- `read(limit)` skips malformed lines instead of crashing.
- A synthetic sample is committed at
  `outputs/sample_unresolved_log.jsonl`.

This log is the feedback loop for improving the index: repeated unanswered
questions reveal missing documents, missing synonyms, or wording that teachers
actually use.

## 8. API and CLI

Both interfaces call the same `Answerer`, so behaviour cannot drift.

- The CLI is the primary demo surface.
- The API is a thin JSON wrapper around the same calls.
- `/search` logs unresolved questions exactly as the CLI does.
- The server binds to `127.0.0.1` and has no authentication. It has no endpoints
  that modify the document index or policy files, but `/search` may append an
  unresolved question to the JSONL log. It is a local demonstration tool.

## 9. Prompt design boundary

The shipping implementation does not call an LLM. `src/prompt_templates.py`
records the contract that would constrain one: answer only from sources, quote
verbatim, cite document/section/file, and refuse when sources are insufficient.
This satisfies the brief's "prompt design" element without adding a paid
dependency. See `docs/prompt_design.md`.

## 10. Trade-offs and alternatives

| Decision | Alternative | Why this choice |
|---|---|---|
| Keyword + tags | Embeddings / vector database | Offline, no downloads, explainable, beginner-friendly |
| Extract-only answers | Generative answers | Guarantees every claim has a source |
| Standard-library HTTP | Flask / FastAPI | Zero install, zero cost, enough for a local demo |
| JSON index | SQLite / Elasticsearch | Human-readable, diffable, easy to validate |
| JSONL log | Database table | Simple, append-only, easy to inspect |
| Synthetic documents | Real school policies | No privacy or copyright risk; safe to publish |
| Hand-tuned weights | Learned ranker | No training data or ML dependency |

## 11. Extension points

These are not required by the brief, but the structure allows them:

- richer synonym and tag governance;
- more documents and section-level review dates;
- an embeddings retriever combined with the existing safety gate;
- a web front-end over the same JSON API;
- log review workflow and index-gap reports;
- optional LLM phrasing constrained by the prompt contract, with automated
  checks that the quoted text still appears in the cited source.
