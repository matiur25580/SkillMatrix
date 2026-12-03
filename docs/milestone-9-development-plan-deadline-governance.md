# Milestone 9 — Development Plan Deadline Governance

## Scope

This milestone adds deadline management to the existing tenant-scoped learning development workflow without changing its proficiency assessment or employment-decision boundaries.

## Assignment deadlines

- New development plans require a future `dueAt` date.
- A compound index supports organization, lifecycle status and due-date queries.
- Existing plans without `dueAt` remain readable; the platform does not invent historical deadlines.

## Operational visibility

- `GET /development-plan-health` reports open, overdue, due-soon (next 30 days), on-track, legacy-unscheduled, completed and cancelled counts for the active organization.
- `GET /development-plans?overdue=true|false` filters open plans by their due date and remains paginated.
- Overdue is derived from server time and applies only to assigned, approved or in-progress plans.

## Controlled rescheduling

- Managers may reschedule only open plans.
- The new due date must be in the future.
- A reason between 10 and 1,000 characters is mandatory.
- Each change appends a `deadline_changed` event with the previous date, new date, actor, timestamp and reason.
- Completed and cancelled plans cannot be rescheduled.

## Security and boundaries

All endpoints inherit authentication, active organization membership and `workforce:read`; assignment/rescheduling mutations require `workforce:manage`. Organization scope is derived from the authorized membership context, not client-supplied ownership fields.

No background scheduler, reminders, email/SMS/push, LMS synchronization, employee ranking or automated promotion/compensation/hiring decisions are implemented.
