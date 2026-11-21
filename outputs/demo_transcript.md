# Demo transcript

Command:

```
python app.py demo
```

The sample policies are synthetic examples. The demo uses the real local index and
the deterministic rule-based matcher. No network call or API key is used.

```text
Teacher FAQ Retrieval Assistant - demo
================================================

[1] How much homework should Year 7 students get each night?
------------------------------------------------
Answer:
  "Year 7 students should expect 45 to 60 minutes of homework per night. Year 8 students should expect 60 to 75 minutes. Year 9 students should expect 75 to 90 minutes. Students in Years 10 and 11 should expect 90 to 120 minutes, including revision and coursework."

Source:
  Document: Homework Policy (HW-001)
  Section:  Time expectations
  File:     data/documents/homework_policy.md
  Owner:    Academic Office
  Reviewed: 2026-09-01
  Score:    0.81
  Matched:  homework, year, 7, students, night

Other possible sources:
  - Homework Policy (HW-001), section 'Support and missed homework', score 0.61
  - Homework Policy (HW-001), section 'Setting and recording', score 0.37

[2] Who do I tell if I am worried about a student's safety?
------------------------------------------------
Answer:
  "Any staff member who is worried about a student's safety must report the concern to the Designated Safeguarding Lead (DSL) on the same day. Concerns are recorded on the secure safeguarding system. Staff should not investigate the concern themselves or promise confidentiality."

Source:
  Document: Safeguarding Overview (SG-004)
  Section:  Reporting a concern
  File:     data/documents/safeguarding_overview.md
  Owner:    Designated Safeguarding Lead
  Reviewed: 2026-09-12
  Score:    0.55
  Matched:  worried, student, safety

Other possible sources:
  - Acceptable Use of Technology (IT-007), section 'Online safety', score 0.40
  - Acceptable Use of Technology (IT-007), section 'Laptop and tablet use', score 0.37

[3] What are the rewards for good behaviour?
------------------------------------------------
Answer:
  "Positive praise points are awarded for effort, kindness, and improvement. Students who reach 25 praise points receive a certificate. The top ten praise point earners in each year group join the end-of-term rewards trip."

Source:
  Document: Behaviour and Rewards Policy (BH-003)
  Section:  Rewards
  File:     data/documents/behaviour_and_rewards_policy.md
  Owner:    Pastoral Team
  Reviewed: 2026-09-10
  Score:    0.68
  Matched:  rewards, behaviour

Other possible sources:
  - Behaviour and Rewards Policy (BH-003), section 'Classroom expectations', score 0.65
  - Behaviour and Rewards Policy (BH-003), section 'Sanctions', score 0.65

[4] What happens if a student misses an exam? [tag=exams]
------------------------------------------------
Answer:
  "If a student misses an exam through illness, parents should contact the school before 9am. Medical evidence is required for special consideration. The examinations officer will explain the options and deadlines."

Source:
  Document: Examination Procedures (EX-008)
  Section:  Absence and illness
  File:     data/documents/examination_procedures.md
  Owner:    Examinations Office
  Reviewed: 2026-09-22
  Score:    0.66
  Matched:  student, misses, exam

Other possible sources:
  - Examination Procedures (EX-008), section 'Conduct in the exam room', score 0.55
  - Examination Procedures (EX-008), section 'Timetables and entry', score 0.53

[5] How much notice is needed to plan an educational visit?
------------------------------------------------
Answer:
  "Staff should give at least six weeks notice by submitting a visit request before the proposed date. Every visit needs a risk assessment, an itinerary, and approval from the headteacher. Visits involving an overnight stay need at least twelve weeks notice."

Source:
  Document: Educational Visits Policy (TR-009)
  Section:  Approval and planning
  File:     data/documents/educational_visits_policy.md
  Owner:    Trips Coordinator
  Reviewed: 2026-09-25
  Score:    0.55
  Matched:  notice, visit

Other possible sources:
  - Educational Visits Policy (TR-009), section 'Consent and payments', score 0.41
  - Educational Visits Policy (TR-009), section 'Ratios and supervision', score 0.41

[6] What is the school's policy on school uniform colours?
------------------------------------------------
No approved answer found.
I could not find an approved document that answers this question. The question has been logged so the policy index can be improved.

Possible starting points (not answers):
  - Marking and Feedback Policy (AS-002), section 'Reports and grades', score 0.15
  - Attendance and Punctuality Policy (AT-005), section 'Reporting absence', score 0.15

[7] How do I apply for a teaching job at the school?
------------------------------------------------
No approved answer found.
I could not find an approved document that answers this question. The question has been logged so the policy index can be improved.

Possible starting points (not answers):
  - Marking and Feedback Policy (AS-002), section 'Reports and grades', score 0.14
  - Attendance and Punctuality Policy (AT-005), section 'Reporting absence', score 0.14

Unresolved questions were appended to: var\_demo_log.jsonl
```

The two unresolved questions at the end are appended to the JSONL log so that
the policy index can be reviewed and improved.
