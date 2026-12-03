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


## Milestone 9: Development plan deadline governance

- New development plans require a future due date.
- The manager workspace displays due dates and a tenant-scoped health summary: overdue, due within 30 days, on track, legacy plans without deadlines, completed and cancelled.
- Plan lists support explicit `overdue=true|false` filters; overdue means an open plan with a due date earlier than the current server time.
- Managers may reschedule open plans only by providing a future due date and a reason of 10–1,000 characters.
- Every reschedule creates an append-only, actor-attributed `deadline_changed` event with prior/new dates and the reason.
- Completed and cancelled plans cannot be rescheduled.
- Historical plans without a due date remain readable and are reported separately as legacy-unscheduled; no deadline is invented for historical records.

### API additions

| Method | Route | Purpose |
|---|---|---|
| GET | /development-plan-health | Tenant-scoped deadline health counts; due-soon window is 30 days |
| GET | /development-plans?overdue=true\|false | Filter open plans by deadline state |
| PATCH | /development-plans/:planId/due-date | Reschedule an open plan with a mandatory reason |

No automatic reminders, email/SMS delivery, employee scoring, or inferred performance decisions are introduced.
