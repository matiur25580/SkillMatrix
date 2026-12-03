# SkillMatrix delivery roadmap

| Milestone | Scope | Status |
|---|---|---|
| M1 | MERN TypeScript foundation, CI and local runtime | Complete |
| M2 | Authentication, organization tenancy and RBAC | Complete |
| M3 | Workforce, team, role and skill registry | Complete |
| M4 | Skill profiles, assessment templates and review workflows | Complete |
| M5 | Credential governance, verification and revocation history | Complete |
| M6 | Role capability standards and deterministic skill gap analysis | Complete |
| M7 | Learning programs, explicit development plans, approval lifecycle and manager-assessed outcomes | Implementation and MongoDB integration coverage under CI validation |
| M8 | Aggregated learning impact and proficiency improvement scorecards | Complete |
| M9 | Development plan deadlines, overdue visibility, health summaries and audited rescheduling | Complete |\n| M10 | Learning cohort scheduling, seat capacity, enrollment, waitlist and audited promotion | Implemented; CI validation pending |

## M7 acceptance criteria
- [x] Tenant-scoped learning programs and unique organization codes
- [x] Validate active skill references and publish before assignment
- [x] Assign explicit development plans to active employees
- [x] Snapshot baseline proficiency and validate target proficiency
- [x] Enforce plan lifecycle and actor-attributed append-only events
- [x] Require manager-assessed proficiency on completion
- [x] Record immutable outcomes and update skill profile with manager attribution
- [x] Add model/index and route-boundary tests

## M8 acceptance criteria
- [x] Aggregate plan lifecycle counts and completion rate
- [x] Aggregate learning outcomes by program and skill
- [x] Report average baseline, observed proficiency and improvement
- [x] Bound and validate reporting windows to 366 days
- [x] Expose the workspace and scorecard in the React application
- [x] Add MongoDB-backed tenant-isolation, lifecycle, outcome, profile-update and aggregate integration tests (CI validation pending)

## Boundaries
No automated training recommendations, inferred skills, employee rankings, promotion/compensation/hiring/succession decisions, or external LMS/HRIS integration.


## M9 acceptance criteria
- [x] Require a future due date when assigning a new development plan
- [x] Add tenant/status/due-date index for operational deadline queries
- [x] Expose overdue and not-overdue filters with bounded pagination
- [x] Provide tenant-scoped counts for overdue, due-soon (30 days), on-track and legacy-unscheduled plans
- [x] Permit managers to reschedule open plans with a required reason and append-only actor-attributed deadline event
- [x] Prevent deadline changes after completion or cancellation
- [x] Preserve historical plans without due dates and surface them as legacy-unscheduled
- [x] Add MongoDB integration coverage and React deadline workspace
- [ ] Complete exact-head CI and review

\n## M10 acceptance criteria\n- [x] Create tenant-scoped cohorts only from published learning programs\n- [x] Validate future schedule, date range and bounded capacity\n- [x] Atomically reserve seats so concurrent enrollments cannot exceed capacity\n- [x] Add duplicate-safe employee enrollment and ordered waitlist positions\n- [x] Promote the earliest waitlisted employee only when a seat is available\n- [x] Release reserved capacity on cancellation and preserve waitlist state\n- [x] Record append-only actor-attributed enrollment events\n- [x] Add tenant isolation, capacity, waitlist and promotion integration tests\n- [x] Add HR cohort management workspace and milestone documentation\n- [ ] Complete exact-head CI and review\n

## M11 acceptance criteria
- [x] Record one attendance outcome per active cohort enrollment with actor and timestamp
- [x] Enforce organization, cohort and enrollment ownership on every write/read
- [x] Reject pre-start recording, invalid status/minute combinations and minutes beyond scheduled duration
- [x] Keep attendance records immutable through the API and append an actor-attributed event
- [x] Provide bounded, status-filterable attendance history and an HR workspace
- [ ] Complete exact-head CI and review


## M12 acceptance criteria
- [x] Add tenant-scoped cohort attendance oversight aggregation
- [x] Report active enrollments, attendance status counts, missing records and bounded percentages
- [x] Handle empty cohorts with null percentages and cap displayed rates at 100%
- [x] Add React attendance oversight metrics and explicit calculation boundaries
- [x] Add deterministic calculation tests and milestone documentation
- [ ] Complete exact-head CI and review
