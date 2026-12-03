# Milestone 11 — Cohort attendance evidence

## Purpose
Record bounded, operator-entered attendance against an employee's active enrollment in a scheduled learning cohort. Attendance is a delivery record, not proof of proficiency or a credential.

## Invariants
- The cohort, enrollment and employee must belong to the authenticated organization.
- Attendance cannot be recorded before the cohort start time.
- Minutes attended cannot exceed the cohort's scheduled duration; an absent record must have zero minutes and an attended record must have positive minutes.
- Only active enrolled records are eligible; waitlisted and cancelled enrollments are excluded.
- One attendance record is permitted per enrollment. Duplicate attempts return a conflict rather than silently overwriting history.
- Every record has an actor and timestamp, plus a separate append-only event. No client-supplied organization or actor identity is trusted.
- Read endpoints use bounded pagination and optional controlled status filtering.

## API
Under `/api/v1/organizations/:organizationId/workforce`:
- `GET /learning-cohorts/:cohortId/attendance?page=1&limit=25&status=attended` — paginated attendance register.
- `POST /learning-cohorts/:cohortId/attendance` — record attendance for an active enrollment.

## Boundaries
This milestone records attendance supplied by an authorized operator. It does not verify physical presence, capture biometric/location data, calculate proficiency, award credentials, send invitations, or integrate with an LMS. Corrections require a separately reviewed amendment workflow; records are not overwritten through this API.
