# Milestone 3 — Workforce and Skills Taxonomy Registry

## Scope

Deliver a tenant-bound registry for employees, teams, job roles, and a controlled skills taxonomy. This is foundational master data for later skill profiles, assessments, evidence, learning plans, and gap analysis.

## Data model

- **Employee:** organization, unique employee code, display name, optional work email, optional team and job-role references, hire date, and employment status.
- **Team:** organization, unique code, name, optional description, and active/archived status.
- **Job role:** organization, unique code, name, optional description, and active/archived status.
- **Skill:** organization, unique code, name, category, optional description, and active/archived status.

Unique codes are enforced by compound indexes scoped to the organization. Employee-to-team and employee-to-job-role references are checked against the same organization before writes. No client-supplied organization identifier is trusted as proof of access; the active membership is reloaded server-side for every request.

## API

Base path: `/api/v1/organizations/:organizationId/workforce`

| Method | Path | Purpose |
|---|---|---|
| GET / POST | `/teams` | List / create teams |
| GET / POST | `/job-roles` | List / create job roles |
| GET / POST | `/skills` | List / create skills |
| GET / POST | `/employees` | List / create employee records |
| PATCH | `/employees/:employeeId` | Update employee details, assignment, or status |

Lists support pagination, bounded page size, simple text search, and status filters. Duplicate tenant-scoped codes return a conflict response. Invalid data returns a validation response. Unknown or cross-tenant references are rejected.

## Authorization

Only organization owners and HR administrators currently have workforce read/manage permissions. Other roles cannot enumerate employee directories by default. This intentionally conservative boundary can be expanded later with team-scoped department-manager and assessor permissions after scoped authorization rules are implemented and tested.

## Validation and boundaries

- Employee status is `active`, `on_leave`, or `inactive`.
- Employee codes, team codes, job-role codes, and skill codes are unique within one organization.
- Team/job-role assignment must reference an active record in the same organization.
- No employee password/account is created; the registry does not silently create login access.
- No inferred skills, hidden employee ranking, automated employment decisions, or unverified credentials are produced.
- No file uploads or external HRIS integrations are included in this milestone.

## Verification

CI runs TypeScript typecheck, MongoDB-backed integration tests, and build. The workforce integration test covers record creation, paginated listing, duplicate skill code rejection, cross-tenant invisibility, and denial of workforce access to a non-HR member.
