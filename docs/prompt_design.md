# Prompt design

## Why this document exists

The FIP technologies list includes **prompt design**, but the approved
implementation option is **rule-based**. This project therefore does not send a
prompt to a language model. Instead, it records the exact contract that would
constrain an LLM if one were added later.

The shipping answer composer is deterministic: it copies a passage from the
winning section. That is stronger than a prompt, because a prompt can be
ignored while code cannot silently invent text.

## The citation-first contract

```text
You are a school policy assistant. Follow these rules exactly:
1. Answer only with information contained in the supplied sources.
2. Quote the relevant source passage verbatim.
3. Name the document, section, and file for every answer.
4. If the sources do not contain the answer, say you could not find an approved document.
5. Never guess, and never invent a citation, policy, deadline, phone number, or name.
6. If two sources disagree, report both and do not choose one silently.
```

The prompt builder in `src/prompt_templates.py` then adds:

```text
Question: <teacher question>

Sources:
[1] <title> (<doc_id>), section: <heading>, file: <source_file>
Excerpt: <verbatim passage>

[2] ...

Write the answer using only these sources, with a citation.
```

If no sources were retrieved, the prompt says so explicitly and instructs the
model to return the fallback message rather than answer from general knowledge.

## Rules in plain terms

| Rule | Reason |
|---|---|
| Use supplied sources only | Prevents training-data answers from becoming fake policy |
| Quote verbatim | Makes the citation checkable |
| Name document, section, file | Lets a teacher find the passage immediately |
| Refuse when sources are thin | Supports the brief's "sources rather than assertions" challenge |
| Never invent details | Deadlines, phone numbers, and names are high-risk hallucinations |
| Report conflicts | A real policy set can contain outdated or contradictory documents |

## How the offline implementation follows the same rules

- The matcher only returns sections that exist in `data/index.json`.
- The answerer only quotes text from the selected section.
- The fallback contains no policy content.
- Tests verify that every excerpt is a substring of its source section.
- The score breakdown and matched terms are shown so a teacher can see why the
  result was selected.

## If an LLM is added later

Recommended guardrails, in order:

1. Retrieve sources with the existing matcher and safety gate.
2. Build the prompt with `build_answer_prompt()`.
3. Reject the model response unless every citation matches a supplied source.
4. Check that the quoted text appears verbatim in that source.
5. Fall back to the deterministic excerpt if any check fails.
6. Log refusals and citation failures for review.
7. Keep a human review step for safeguarding, admissions, and complaints.

Do not add an API key to the repository. Use an environment variable and a
local `.env` file that stays outside version control.

## Tests

`tests/test_prompt_templates.py` checks that:

- every source ID, file, and excerpt appears in the prompt;
- the refusal instruction is present when no sources are supplied;
- a malformed source is rejected;
- an empty question is rejected.

No network call, model, or key is involved.
