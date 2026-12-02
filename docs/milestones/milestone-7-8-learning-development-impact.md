# Milestones 7–8 — Learning Development & Impact Intelligence

## Milestone 7: Learning program and development plan execution

- Tenant-scoped learning program catalogue with unique organization codes, delivery mode, provider, estimated hours and covered skills.
- Only active skills in the current organization may be attached to a program; programs must be explicitly published before assignment.
- Managers explicitly assign development plans to active employees and select a skill covered by the published program.
- Each plan snapshots the employee's recorded skill proficiency at assignment time (missing profile = zero) and stores a higher target proficiency.
- Lifecycle: assigned → approved → in_progress → completed; cancellation is permitted before completion.
- Completion requires a manager-entered observed proficiency. The platform records an immutable learning outcome and updates the employee's skill profile with manager attribution.
- Append-only, actor-attributed plan lifecycle events and tenant-scoped indexes.
- Evidence uploads, LMS/HRIS synchronization, inferred training recommendations and automatic employment decisions are out of scope.

## Milestone 8: Learning impact intelligence

- Tenant-scoped reporting of plan totals and lifecycle counts over a validated period (maximum 366 days).
- Aggregate outcomes by program and skill: participant count, average baseline proficiency, average observed proficiency, average gain and number of participants with positive gain.
- Reporting uses recorded manager assessments only; it does not rank individual employees or infer causality.
- No automatic promotion, compensation, hiring, succession or workforce allocation decisions.

## API

All routes are mounted below /api/v1/organizations/:organizationId/workforce and require authentication plus active organization membership. Reads require workforce:read; mutations require workforce:manage.

| Method | Route | Purpose |
|---|---|---|
| GET/POST | /learning-programs | List/create learning programs |
| POST | /learning-programs/:programId/publish | Publish a draft program |
| GET/POST | /development-plans | List/assign development plans |
| PATCH | /development-plans/:planId/status | Approve, start, complete or cancel |
| GET | /development-plans/:planId/events | Read lifecycle history |
| GET | /learning-impact?from=&to= | Aggregated program/skill impact scorecard |
