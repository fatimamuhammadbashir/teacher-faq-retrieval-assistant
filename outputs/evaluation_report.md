# Evaluation report

**Date:** 2026-11-20  
**Index:** 12 synthetic documents, 47 sections  
**Questions:** 30 labelled sample questions (20 answerable, 6 tag-filtered, 4 unanswerable)  
**Mode:** fully offline; no API keys or network calls

## Summary

| Measure | Result | Target |
|---|---|---|
| Answerable top-1 accuracy | 20/20 (100%) | at least 90% |
| Tag-filtered accuracy | 6/6 (100%) | 100% |
| Unanswerable correctly refused | 4/4 (100%) | 100% |
| Excerpts verbatim in source section | 78/78 | 100% |

## Answerable questions

| Question | Expected | Returned | Result |
|---|---|---|---|
| How much homework should Year 7 students get each night? | HW-001 | HW-001 | PASS |
| Where do teachers record homework? | HW-001 | HW-001 | PASS |
| Is there a homework club? | HW-001 | HW-001 | PASS |
| How often should core subjects give written feedback? | AS-002 | AS-002 | PASS |
| What do the marking codes SP and // mean? | AS-002 | AS-002 | PASS |
| When are subject targets reviewed? | AS-002 | AS-002 | PASS |
| What are the rewards for good behaviour? | BH-003 | BH-003 | PASS |
| What is the order of sanctions for poor behaviour? | BH-003 | BH-003 | PASS |
| Can students use mobile phones in lessons? | BH-003 | BH-003 | PASS |
| Who do I tell if I am worried about a student's safety? | SG-004 | SG-004 | PASS |
| How do I report a safeguarding concern? | SG-004 | SG-004 | PASS |
| How do I report a student absence? | AT-005 | AT-005 | PASS |
| What attendance level triggers monitoring? | AT-005 | AT-005 | PASS |
| How do I refer a student for SEN support? | SN-006 | SN-006 | PASS |
| What extra time can a student with SEN receive in class? | SN-006 | SN-006 | PASS |
| How much notice is needed to plan an educational visit? | TR-009 | TR-009 | PASS |
| How quickly should staff reply to parent emails? | PC-010 | PC-010 | PASS |
| How long are parents' evening appointments? | PC-010 | PC-010 | PASS |
| How many retrieval questions should start a lesson? | CP-011 | CP-011 | PASS |
| What is the deadline for a printing request? | CR-012 | CR-012 | PASS |

## Tag-filtered questions

| Question | Tag | Expected | Returned | Result |
|---|---|---|---|---|
| What are the classroom expectations for behaviour? | behaviour | BH-003 | BH-003 | PASS |
| What support is available for SEN students? | sen | SN-006 | SN-006 | PASS |
| How do we keep students safe online? | online safety | IT-007 | IT-007 | PASS |
| What happens if a student misses an exam? | exams | EX-008 | EX-008 | PASS |
| How do we contact parents about a concern? | parents | PC-010 | PC-010 | PASS |
| What are the expectations for devices? | ict | IT-007 | IT-007 | PASS |

## Unanswerable questions

| Question | Outcome | Result |
|---|---|---|
| What is the school's policy on school uniform colours? | no answer | PASS |
| How do I apply for a teaching job at the school? | no answer | PASS |
| What is the cafeteria menu this week? | no answer | PASS |
| When is the next school bus departing? | no answer | PASS |

## Notes

- The evaluation is a small, hand-labelled regression set, not a benchmark.
- The sample policies are synthetic and were written to cover the 12 policy areas in the index.
- A pass means the expected document was ranked first, or that the fallback was returned for a question with no approved source.
