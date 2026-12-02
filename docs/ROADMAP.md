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
| M9 | Development plan deadlines, overdue visibility, health summaries and audited rescheduling | Implemented; CI validation pending |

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

