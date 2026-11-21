# API examples

These responses were captured from the local server on 127.0.0.1. The server uses only the Python standard library and makes no external calls.

Start the server:

```
python app.py serve --port 8000
```

## GET /health

```text
HTTP 200
```

```json
{
  "status": "ok",
  "service": "teacher-faq-retrieval",
  "version": "1.0.0",
  "document_count": 12,
  "section_count": 47
}
```

## GET /search?q=How much homework should Year 7 students get each night?

```text
HTTP 200
```

```json
{
  "query": "How much homework should Year 7 students get each night?",
  "resolved": true,
  "fallback_message": null,
  "results": [
    {
      "doc_id": "HW-001",
      "title": "Homework Policy",
      "section": "Time expectations",
      "source_file": "data/documents/homework_policy.md",
      "excerpt": "Year 7 students should expect 45 to 60 minutes of homework per night. Year 8 students should expect 60 to 75 minutes. Year 9 students should expect 75 to 90 minutes. Students in Years 10 and 11 should expect 90 to 120 minutes, including revision and coursework.",
      "score": 0.81,
      "score_breakdown": {
        "keyword": 1.0,
        "tag": 1.0,
        "title": 0.0667,
        "fuzzy": 0.0
      },
      "citation": "Homework Policy (HW-001), section 'Time expectations', data/documents/homework_policy.md"
    }
  ]
}
```

The real response includes up to three ranked results, each with the same fields.

## GET /search (no approved source)

```text
HTTP 200
```

```json
{
  "query": "What is the school's policy on school uniform colours?",
  "resolved": false,
  "fallback_message": "I could not find an approved document that answers this question. The question has been logged so the policy index can be improved.",
  "suggestions": [
    {
      "doc_id": "AS-002",
      "title": "Marking and Feedback Policy",
      "section": "Reports and grades",
      "score": 0.15
    },
    {
      "doc_id": "AT-005",
      "title": "Attendance and Punctuality Policy",
      "section": "Reporting absence",
      "score": 0.15
    }
  ],
  "results": []
}
```

## GET /documents

```text
HTTP 200 - 12 documents, 40 tags
```

```json
{
  "count": 12,
  "tags": [
    "absence",
    "assessment",
    "attendance",
    "behaviour",
    "child protection",
    "classroom",
    "communication",
    "consent",
    "curriculum",
    "devices",
    "examinations",
    "exams",
    "feedback",
    "field trips",
    "grading",
    "homework",
    "ict",
    "inclusion",
    "invigilation",
    "marking",
    "meetings",
    "mobile phones",
    "objectives",
    "online safety",
    "parents",
    "planning",
    "punctuality",
    "resources",
    "rewards",
    "safeguarding",
    "sanctions",
    "sen",
    "send",
    "supplies",
    "support",
    "technology",
    "trips",
    "visits",
    "wellbeing",
    "workload"
  ],
  "documents": [
    {
      "doc_id": "AS-002",
      "title": "Marking and Feedback Policy",
      "owner": "Teaching and Learning Team",
      "reviewed": "2026-09-05",
      "tags": [
        "assessment",
        "grading",
        "feedback",
        "marking"
      ],
      "section_count": 4,
      "source_file": "data/documents/marking_and_feedback_policy.md"
    },
    {
      "doc_id": "AT-005",
      "title": "Attendance and Punctuality Policy",
      "owner": "Attendance Office",
      "reviewed": "2026-09-15",
      "tags": [
        "attendance",
        "absence",
        "punctuality"
      ],
      "section_count": 4,
      "source_file": "data/documents/attendance_and_punctuality_policy.md"
    }
  ]
}
```

## GET /document/HW-001

```text
HTTP 200 - Homework Policy with 3 sections
```

## GET /unresolved?limit=5

```text
HTTP 200 - 1 record(s)
```

```json
{
  "count": 1,
  "records": [
    {
      "timestamp_utc": "2026-11-20T16:10:59Z",
      "query": "What is the school's policy on school uniform colours?",
      "normalized_query": "what is the school policy on school uniform colours",
      "reason": "below_threshold",
      "best_score": 0.15,
      "best_doc_id": "AS-002",
      "tag_filter": null
    }
  ]
}
```

## GET /search with a missing query

```text
HTTP 400
```

```json
{
  "error": {
    "type": "invalid_request",
    "message": "Query must not be empty."
  }
}
```
