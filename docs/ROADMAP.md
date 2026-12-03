# SkillMatrix delivery roadmap

| Milestone | Scope | Status |
|---|---|---|
| M1 | MERN TypeScript foundation, CI and local runtime | Complete |
| M2 | Authentication, organization tenancy and RBAC | Complete |
| M3 | Workforce, team, role and skill registry | Complete |
| M4 | Skill profiles, assessment templates and review workflows | Complete |
| M5 | Credential governance, verification and revocation history | Complete |
| M6 | Role capability standards and deterministic skill gap analysis | Complete |
| M7 | Learning programs, explicit development plans, approval lifecycle and manager-assessed outcomes | Complete |
| M8 | Aggregated learning impact and proficiency improvement scorecards | Complete |
| M9 | Development plan deadlines, overdue visibility, health summaries and audited rescheduling | Complete |
| M10 | Learning cohort scheduling, seat capacity, enrollment, waitlist and audited promotion | Complete |
| M11 | Cohort attendance evidence and immutable attendance records | Complete |
| M12 | Cohort attendance oversight and bounded coverage metrics | Complete |
| M13 | Qualification assessment, competency verification and validity history | Implementation PR; CI/review pending |

## M13 acceptance criteria
- [x] Add tenant-scoped versioned competency templates with immutable published snapshots, criteria weights, pass thresholds and validity periods
- [x] Assign attempts to active employees, skills, job roles and active tenant assessors
- [x] Capture criterion ratings, observations and safe opaque evidence references
- [x] Calculate deterministic weighted scores and require complete required criteria
- [x] Enforce independent, reasoned review and threshold-consistent pass/fail outcomes
- [x] Preserve historical qualification outcomes and expiry dates
- [x] Add expected-version concurrency checks and append-only workflow events
- [x] Add bounded APIs, React assessor workspace, tests and documentation
- [ ] Complete exact-head CI, integration coverage and review

## Boundaries
No automated psychometric inference, external credential verification, employment decision, or guarantee of legal/site access eligibility. Evidence references require a separately secured storage service.
