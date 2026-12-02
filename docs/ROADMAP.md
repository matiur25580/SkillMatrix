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
| M8 | Aggregated learning impact and proficiency improvement scorecards | Implementation and MongoDB aggregation/tenant-isolation coverage under CI validation |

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
