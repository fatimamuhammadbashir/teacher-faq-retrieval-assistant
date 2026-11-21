# Risks and limitations

This is a beginner capstone prototype, not a production policy system. The
table below records the main risks, their impact, and the mitigation already in
the project.

## Accuracy and retrieval

| Risk | Impact | Mitigation |
|---|---|---|
| Keyword mismatch | A relevant policy is missed because the question uses different words | Small synonym file, tag metadata, typo correction, suggestions in the fallback |
| False positive | An irrelevant section passes the threshold | Score threshold plus the requirement that at least half of the query terms match |
| One-word or vague query | The tool cannot know the intent | Conservative gate returns a fallback instead of guessing |
| Typos | A term is not found | Conservative edit-distance correction with a visible `corrections` field |
| Incorrect correction | A word is mapped to the wrong term | Same-first-letter, edit-distance, length, and similarity limits; corrections are shown |
| Tag inconsistency | A document is missed or over-ranked | Tags are curated in the document header and checked by the index validator |
| Stale document text | The index no longer matches the approved policy | `validate` rebuilds and compares; every document has an owner and review date |
| Conflicting policies | Two approved documents disagree | The prompt contract says to report both; the prototype shows multiple ranked sources |

## Data and privacy

| Risk | Impact | Mitigation |
|---|---|---|
| Real policy data | Privacy, copyright, and accuracy exposure | All 12 documents are synthetic examples and are labelled as such |
| Personal data in questions | Names or contact details could reach the log | Email and phone-like patterns are redacted before writing |
| Free-text names not redacted | A name without an email or phone could remain | Review the log before sharing; do not commit `var/`; retention policy is out of scope |
| Log growth | The JSONL file grows without limit | Prototype only; a production version needs rotation and retention rules |
| Secrets | Keys or tokens could leak | No secrets are used; `.gitignore` excludes `.env` and `.venv/` |

## Security and operations

| Risk | Impact | Mitigation |
|---|---|---|
| Local API exposed | Anyone on the network could query policies | Binds to `127.0.0.1` by default; no index-modifying endpoints, though unresolved `/search` queries may append to the local JSONL log |
| No authentication | No user identity or access control | Local demo only; add authentication before any shared deployment |
| No TLS | Traffic is unencrypted | Local loopback only |
| No rate limiting | A local client could flood the server | Query length and `top_k` limits; production needs rate limiting |
| No database | Concurrent writes are not coordinated | Append-only JSONL is adequate for a single-user prototype |
| No backups | The log and index can be lost | Source documents and index are in the project; regenerate with the build script |

## Product and governance

| Risk | Impact | Mitigation |
|---|---|---|
| Teachers treat the answer as authoritative | Outdated or incomplete policy could be applied | Every answer shows owner and review date; README says to check the cited policy |
| Safeguarding urgency | A delay caused by searching instead of reporting | README and design state that urgent concerns must follow the proper safeguarding channel |
| Accessibility | CLI and JSON only | The API can support a future accessible front-end; plain-text output works with screen readers |
| Evaluation overfitting | The 100% sample result looks better than real performance | The evaluation is described as a small regression set, not a benchmark |
| Scope creep | The prototype grows beyond the brief | Features outside the brief are listed as extension points, not implemented |

## What the prototype does not do

- It does not understand semantics or paraphrase at the level of an embedding
  model.
- It does not answer from general knowledge.
- It does not summarise or rewrite policy text.
- It does not verify that a policy is legally current.
- It does not provide user accounts, roles, audit trails, or access control.
- It does not send email, create tickets, or integrate with a school system.
- It does not provide a web interface.
- It does not call an LLM or any paid service.

## Before any real deployment

1. Replace synthetic documents with approved, owner-reviewed policies.
2. Add authentication, TLS, and network restrictions.
3. Add log rotation and a retention policy.
4. Review redaction rules with the safeguarding and data-protection leads.
5. Expand the evaluation set with real teacher questions and measure precision
   and recall.
6. Add a human escalation path for safeguarding, admissions, and complaints.
7. Re-run the full test suite and a manual audit after every policy change.
