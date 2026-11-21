# API reference

## Base URL

```text
http://127.0.0.1:8000
```

Start the server from the project folder:

```powershell
python app.py serve --port 8000
```

The server binds to `127.0.0.1` only. It has no authentication and makes no
external calls. It has no endpoints that modify the document index, but
`GET /search` may append an unresolved question to the JSONL log when no
approved answer is found. Responses are UTF-8 JSON.

## Conventions

- All endpoints are `GET`.
- Query parameters are URL-encoded.
- Success responses use HTTP `200`.
- Invalid input uses HTTP `400`.
- Unknown paths or document IDs use HTTP `404`.
- Unexpected failures use HTTP `500` with a generic message.
- Errors have this shape:

```json
{
  "error": {
    "type": "invalid_request",
    "message": "Unknown tag 'nope'. Valid tags: ..."
  }
}
```

## GET /health

Returns service status and index size.

```json
{
  "status": "ok",
  "service": "teacher-faq-retrieval",
  "version": "1.0.0",
  "document_count": 12,
  "section_count": 47
}
```

## GET /search

Search the approved index and return cited results or a fallback.

### Parameters

| Name | Required | Type | Rules |
|---|---|---|---|
| `q` | yes | string | 1-500 characters after trimming |
| `tag` | no | string | Must be one of the indexed tags |
| `top_k` | no | integer | 1-5; default 3 |

### Resolved response

```json
{
  "query": "How much homework should Year 7 get?",
  "normalized_query": "how much homework should year 7 get",
  "tag_filter": null,
  "resolved": true,
  "fallback_message": null,
  "corrections": {},
  "results": [
    {
      "doc_id": "HW-001",
      "title": "Homework Policy",
      "owner": "Academic Office",
      "reviewed": "2026-09-01",
      "tags": ["homework", "workload", "assessment"],
      "section": "Time expectations",
      "section_id": "HW-001-S1",
      "source_file": "data/documents/homework_policy.md",
      "excerpt": "Year 7 students should expect 45 to 60 minutes ...",
      "score": 0.81,
      "score_breakdown": {
        "keyword": 1.0,
        "tag": 1.0,
        "title": 0.0667,
        "fuzzy": 0.0
      },
      "matched_terms": ["homework", "year", "7"],
      "citation": "Homework Policy (HW-001), section 'Time expectations', data/documents/homework_policy.md"
    }
  ],
  "suggestions": []
}
```

`results` is ordered by descending score, then by document and section ID for
determinism. Each result is a real section from `data/index.json`; the excerpt
is an exact substring of that section.

### Unresolved response

```json
{
  "query": "What is the cafeteria menu this week?",
  "normalized_query": "what is the cafeteria menu this week",
  "tag_filter": null,
  "resolved": false,
  "fallback_message": "I could not find an approved document that answers this question. The question has been logged so the policy index can be improved.",
  "corrections": {},
  "results": [],
  "suggestions": [
    {
      "doc_id": "AS-002",
      "title": "Marking and Feedback Policy",
      "section": "Reports and grades",
      "score": 0.17
    }
  ]
}
```

Suggestions are candidate titles only. They are never presented as answers and
do not include excerpts.

### Side effect

An unresolved `/search` appends one record to the unresolved-question log. The
CLI does the same. Use `--log PATH` on the CLI, or configure
`log_path` in `config.json`, to change the file.

## GET /documents

Lists indexed documents, tags, and section counts.

```json
{
  "count": 12,
  "tags": ["absence", "assessment", "..."],
  "documents": [
    {
      "doc_id": "HW-001",
      "title": "Homework Policy",
      "owner": "Academic Office",
      "reviewed": "2026-09-01",
      "tags": ["homework", "workload", "assessment"],
      "section_count": 3,
      "source_file": "data/documents/homework_policy.md"
    }
  ]
}
```

## GET /document/{doc_id}

Returns the full approved document, including every section and its keywords.
Unknown IDs return `404`.

## GET /unresolved

Returns recent unresolved-question records, oldest first within the selected
window.

| Name | Required | Type | Rules |
|---|---|---|---|
| `limit` | no | integer | 1-100; default 20 |

```json
{
  "count": 1,
  "records": [
    {
      "timestamp_utc": "2026-11-20T10:15:00Z",
      "query": "What is the cafeteria menu this week?",
      "normalized_query": "what is the cafeteria menu this week",
      "reason": "below_threshold",
      "best_score": 0.17,
      "best_doc_id": "AS-002",
      "tag_filter": null
    }
  ]
}
```

## Error codes

| Status | Type | Cause |
|---|---|---|
| 400 | `invalid_request` | Missing/blank `q`, long query, bad `top_k`, unknown tag, bad `limit` |
| 404 | `not_found` | Unknown path or document ID |
| 500 | `internal_error` | Unexpected server failure; details are not exposed |

## Examples

PowerShell:

```powershell
$q = [uri]::EscapeDataString("How much homework should Year 7 get?")
Invoke-RestMethod "http://127.0.0.1:8000/search?q=$q&top_k=3"

$tag = "exams"
$q2 = [uri]::EscapeDataString("What happens if a student misses an exam?")
Invoke-RestMethod "http://127.0.0.1:8000/search?q=$q2&tag=$tag"
```

curl:

```text
curl "http://127.0.0.1:8000/health"
curl "http://127.0.0.1:8000/search?q=homework"
curl "http://127.0.0.1:8000/document/HW-001"
```

Captured responses are in `outputs/api_examples.md`.
