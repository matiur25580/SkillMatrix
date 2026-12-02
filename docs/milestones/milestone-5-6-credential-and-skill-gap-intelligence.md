# Milestone 5 — Credential Governance

## Delivered scope
- Tenant-scoped employee credential register linked to an active organization employee and skill.
- Issuer, credential reference, issue/expiry dates and credential lifecycle status.
- Evidence metadata includes filename, MIME type, bounded byte size, SHA-256 digest and opaque storage provider/key; no binary upload or public file URL.
- Independent verification decisions (verified/rejected) with authenticated reviewer, timestamp and note.
- Revocation requires a reason. Credential creation, verification and revocation append lifecycle events with actor attribution.
- Organization-unique credential references, employee/status/expiry and event timeline indexes.
- Expiry is presented as an effective status based on the current date; the stored record remains available for audit.

## API
- GET/POST /credentials
- POST /credentials/:credentialId/verification
- POST /credentials/:credentialId/revoke
- GET /credentials/:credentialId/events

## Security
Authenticated active tenant membership is required. Reads require workforce:read; mutations require workforce:manage. Employee and skill references are verified within the tenant. Reviewer and actor identities come from the authenticated principal, never request input.

# Milestone 6 — Role Capability Standards & Skill Gap Intelligence

## Delivered scope
- Organization-defined job-role-to-skill requirements with minimum proficiency (1–5), criticality and weight.
- Tenant-scoped upsert keyed by role and skill; active role and skill references validated.
- Deterministic comparison of active employees' recorded skill profiles against their assigned job-role requirements.
- Missing profiles count as proficiency zero; reports include per-skill gap, coverage percentage, weighted gap score, criticality and generation timestamp.
- Results are bounded to 500 active employees per request and can be filtered by employee or job role.
- No inferred skills, opaque AI ranking, or automatic employment action.

## API
- GET/POST /role-skill-requirements
- GET /skill-gap-analysis

## Boundaries
No credential issuer API integration, blockchain verification, automated expiry reminders, evidence binary upload/download, HRIS/LMS integrations, inferred competency, training recommendations, succession decisions or automated employment decisions. Storage references require a separately secured storage service.
