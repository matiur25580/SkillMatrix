# Milestone 10 — Learning Cohort Capacity & Enrollment Governance

## Purpose
Provide operational controls for scheduled, capacity-limited learning cohorts linked to published organization learning programs. HR administrators can enroll active employees, maintain a transparent waitlist, and promote the earliest waitlisted employee when a seat becomes available.

## Data model
- `LearningCohort` stores organization, published program, unique cohort code, schedule, capacity, reserved-seat counter, waitlist sequence and lifecycle.
- `CohortEnrollment` stores the organization, cohort, employee, status and queue position. A compound unique index prevents duplicate enrollment records for an employee in a cohort.
- `CohortEnrollmentEvent` is append-only and records enrolled, waitlisted, promoted and cancelled actions with actor and timestamp.
- Supporting compound indexes serve organization/cohort/status/queue and employee worklist queries.

## Workflow and invariants
- A cohort must reference a published program in the same organization, have a future start, end after start and capacity from 1 to 500.
- Only active employees in the same organization can be enrolled.
- Seat reservation uses a conditional atomic update against `enrolledCount < capacity`; concurrent enrollment requests cannot reserve more seats than the configured capacity.
- When full, a new enrollment receives a monotonically increasing waitlist position.
- Promotion is a deliberate manager action. The next waitlisted employee is selected by queue position and can only be promoted if a seat is atomically available.
- Cancelling an enrolled record releases one seat; cancelling a waitlisted record does not change the seat counter.
- Unique indexes prevent duplicate employee/cohort records. Tenant authority comes from authenticated active membership, not client-supplied organization claims.
- Lifecycle changes are attributed in append-only enrollment events.

## API
Under `/api/v1/organizations/:organizationId/workforce`:
- `GET/POST /learning-cohorts` — paginated cohort register and cohort creation.
- `GET /learning-cohorts/:cohortId/enrollments` — cohort enrollment register.
- `POST /learning-cohorts/:cohortId/enrollments` — enroll or waitlist an active employee.
- `POST /learning-cohorts/:cohortId/promote-next` — promote the earliest waitlisted employee if a seat is available.
- `PATCH /learning-cohorts/:cohortId/enrollments/:enrollmentId/cancel` — cancel an active enrollment.
- `PATCH /learning-cohorts/:cohortId/status` — close, complete or cancel an open cohort.

## UI
The HR workspace supports cohort scheduling, capacity visibility, employee enrollment, waitlist review, manual promotion and cancellation.

## Boundaries
This is an internal learning operations register. It does not send calendar invitations, collect attendance, charge fees, integrate with an LMS/HRIS, guarantee external provider availability, or automatically decide who should receive training. Managers remain responsible for enrollment decisions. No employee ranking or employment decision is generated.
