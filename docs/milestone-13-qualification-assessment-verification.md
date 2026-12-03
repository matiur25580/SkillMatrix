# M13 — Qualification Assessment & Competency Verification

## Delivered workflow
- Tenant-scoped competency assessment templates with immutable published snapshots, monotonically increasing versions, weighted criteria, pass thresholds and validity periods.
- Attempts bind an active employee, active skill, active job role, published template version and active assessor membership.
- Assessor observations and evidence metadata are validated; only opaque `vault://`, `s3://` and `gs://` references are accepted. No file bytes are uploaded or retrieved.
- Required criteria must be rated 1–5 before submission. Weighted scores are deterministic and rounded to two decimals.
- An independent HR administrator/owner reviews with a rationale; the reviewer must differ from the assessor and assigner. Pass/fail decisions must agree with the published threshold; further-evidence remains an explicit outcome.
- Every reviewed outcome creates a historical qualification record with validity expiry for passed outcomes. Earlier records are retained.
- Attempt updates use an expected version counter; events record assignment, response updates, submission and review.

## API
All routes are under `/api/v1/organizations/:organizationId/workforce`.
- GET/POST `/competency-assessment-templates`
- POST `/competency-assessment-templates/:templateId/publish`
- GET/POST `/competency-assessments`
- PATCH `/competency-assessments/:attemptId/responses`
- POST `/competency-assessments/:attemptId/submit`
- POST `/competency-assessments/:attemptId/review`
- GET `/competency-assessments/:attemptId/events`
- GET `/competency-history?employeeId=&skillId=`

## Access and integrity
- Owner/HR administrators manage templates, assign assessments and review decisions.
- Assigned assessors can update and submit only their own attempts.
- Every query includes the server-derived organization scope; client-supplied organization IDs are never trusted for record ownership.
- Published templates are immutable; create a new template version for changed criteria.
- Optimistic version checks prevent stale response submissions and duplicate review decisions.
- Qualification records are append-only at the API boundary.

## Validation boundaries
This is an internal workforce competency workflow, not external credential verification, accredited certification, legal/site-access eligibility, psychometric inference, or an employment decision. Evidence storage references require a separately secured storage service. Event and qualification writes are separate MongoDB operations in this milestone; production hardening should use a replica-set transaction or transactional outbox to guarantee cross-document atomicity.
