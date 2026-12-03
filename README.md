# SkillMatrix

**Enterprise Workforce Skills & Competency Intelligence Platform**

SkillMatrix helps HR teams, department leaders, and learning & development teams maintain a structured view of workforce skills, proficiency, certifications, assessments, and capability gaps.

## Monorepo

- `apps/api` — Express + TypeScript API, MongoDB/Mongoose, Zod validation, authentication, tenant membership and RBAC.
- `apps/web` — React + TypeScript + Vite workspace shell.
- `docs/` — product and milestone engineering plans.

## Requirements

- Node.js 20.19+
- npm 10+
- Docker (optional, for local MongoDB)

## Local development

```bash
cp .env.example .env
# Replace JWT_ACCESS_SECRET with a unique random secret of at least 32 characters.
npm install
docker compose up -d mongo
npm run dev
```

API health: http://localhost:4000/health  
Web app: http://localhost:5173

## Authentication API

- `POST /api/v1/auth/register` — create an account and initial organization workspace (first member is owner).
- `POST /api/v1/auth/login` — authenticate with email/password.
- `POST /api/v1/auth/refresh` — rotate the HttpOnly refresh cookie and issue a short-lived access token.
- `POST /api/v1/auth/logout` and `POST /api/v1/auth/logout-all` — revoke current or all refresh sessions.
- `GET /api/v1/auth/me` — current user and active organization memberships.
- `GET /api/v1/organizations/:organizationId` — tenant-scoped organization summary.
- `GET /api/v1/organizations/:organizationId/members` — permission-scoped, paginated member list.
- `POST /api/v1/organizations/:organizationId/members` and `DELETE /api/v1/organizations/:organizationId/members/:membershipId` — member administration.

Protected endpoints require `Authorization: Bearer <access-token>`. The refresh token is held only in an HttpOnly cookie; clients must use credentialed requests and must not persist tokens in localStorage.

## Security boundaries

Passwords are bcrypt-hashed. Access JWTs validate issuer, audience and expiry. Refresh tokens are opaque, stored as SHA-256 digests, rotated on use and revoked on logout; reuse of a revoked token revokes its session family. Organization access is resolved from the authenticated user and active membership, never from client-supplied role claims. Owner memberships cannot be removed through the member-removal endpoint; a dedicated ownership-transfer workflow is required. Cookie refresh/logout operations require the configured web origin.

Configure `JWT_ACCESS_SECRET` with a cryptographically random value of at least 32 characters. The value in `.env.example` and Docker Compose is a local placeholder only and must never be used in production. Use HTTPS and `COOKIE_SECURE=true` in production.

## Workforce registry API (Milestone 3)

All workforce routes are tenant-scoped under `/api/v1/organizations/:organizationId/workforce` and require an access token plus an active organization membership. Workforce read/write permissions are currently restricted to organization owners and HR administrators; other roles receive a 403 rather than broad directory access.

- `GET/POST /teams` — list and create organization teams.
- `GET/POST /job-roles` — list and create job-role taxonomy entries.
- `GET/POST /skills` — list and create categorized skills.
- `GET/POST /employees` — list and create employee records.
- `PATCH /employees/:employeeId` — update employee profile, team/job-role assignment, or employment status.

List endpoints support `page`, `limit` (maximum 100), `q` search, and status filtering. Employee codes, team codes, job-role codes, and skill codes are unique within an organization. Employee team/job-role references are validated against the same tenant; a record from another organization cannot be assigned. Employee status values are `active`, `on_leave`, and `inactive`.

The registry deliberately does not yet include employee login accounts, performance ratings, inferred skills, automated employment recommendations, or external HRIS synchronization.


## Skill profiles and assessments (Milestone 4)

- GET/POST /skill-profiles — tenant-scoped employee skill proficiency profiles (1–5), declared source and notes.
- GET/POST /assessment-templates; POST /assessment-templates/:templateId/publish — version-snapshotted question templates.
- GET/POST /assessments — list and assign published templates to active employees.
- PATCH /assessments/:assessmentId/responses — draft-only responses and evidence metadata references.
- POST /assessments/:assessmentId/submit — validate required answers and lock the submission.
- POST /assessments/:assessmentId/review — reviewer decision and deterministic weighted rating score. Accepted reviews update mapped skill profiles.

All endpoints inherit active tenant membership; mutations require workforce:manage. Evidence records contain metadata and opaque storage references only; this milestone does not upload or retrieve files. Scores are transparent decision-support signals, not automated employment decisions.

## Quality commands

```bash
npm run typecheck
npm test
npm run build
```

CI also runs MongoDB-backed authentication/tenant integration tests and an npm dependency audit. The latest audited dependency tree had zero reported vulnerabilities.

## Milestones

1. Monorepo foundation, CI, configuration, API and frontend shells
2. Authentication, organizations, memberships, and RBAC
3. Employee, team, job-role, and skills taxonomy registry
4. Skill profiles, assessment templates, evidence, and review workflows
5. Gap analysis, learning plans, certifications, and mobility workflows
6. Analytics, audit, security review, and operational hardening
7. Learning programs, employee development plans, approval lifecycle, and manager-assessed outcomes
8. Aggregated learning impact, proficiency improvement, and program/skill scorecards

## Learning development & impact (Milestones 7–8)

- GET/POST /learning-programs — list and create tenant-scoped learning programs; POST /learning-programs/:programId/publish publishes a draft.
- GET/POST /development-plans — list and assign explicit employee development plans against a published program and a covered skill.
- PATCH /development-plans/:planId/status — approve, start, complete with a manager-assessed proficiency, or cancel a plan.
- GET /development-plans/:planId/events — read the actor-attributed lifecycle history.
- GET /learning-impact — organization-level plan completion and program/skill proficiency-improvement aggregates over a bounded reporting period.

A development plan snapshots the employee's recorded proficiency when assigned. Completing a plan requires an explicit manager assessment; the resulting outcome is recorded and the current skill profile is updated with manager attribution. Reporting is aggregated and is not an employee ranking or an automated hiring, promotion, compensation, or succession decision.

## Product boundaries

Skill scores are transparent decision-support signals, not automated employment decisions. No hidden employee ranking, inferred sensitive traits, or unsupported certification verification is included.


## Milestone 9 — Development plan deadline governance
New development plans require a future due date. The learning workspace reports overdue, due-soon (30-day), on-track and legacy-unscheduled plans. Managers can reschedule open plans only with a reason; each change is appended to the plan audit history. Completed and cancelled plans cannot be rescheduled. Historical plans without deadlines are preserved and reported separately.
\n\n## Milestone 10 — Learning cohort capacity & enrollment governance\n\nHR administrators can schedule capacity-limited cohorts against published learning programs, enroll active employees, maintain an ordered waitlist, and manually promote the earliest waitlisted employee when a seat becomes available. Seat reservation is an atomic conditional update, and enrollment lifecycle events are append-only and actor-attributed.\n\nSee [Milestone 10 cohort capacity and enrollment](docs/milestone-10-learning-cohort-capacity-enrollment.md).\n