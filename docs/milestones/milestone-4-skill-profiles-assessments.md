# Milestone 4 — Skill Profiles and Assessment Workflows

## Delivered scope
- Tenant-scoped employee skill profiles with proficiency levels 1–5, declared source (self/manager/assessment), notes and last-assessed timestamp.
- Assessment templates with version snapshots, rating/text questions, required flags, skill mapping and deterministic weights.
- Draft assessment assignment to active employees using published templates; response editing is draft-only.
- Required-question validation at submission; submitted response sets are locked; reviewer decision and comment.
- Explainable weighted mean across rating questions, rounded to two decimals. Accepted reviews update mapped skill profiles.
- Evidence metadata references (filename, MIME type, byte size, SHA-256, provider and storage key); no binary upload or public URL handling.

## Security
Routes require authenticated active tenant membership. Reads require workforce:read; mutations require workforce:manage. Employee, skill, template and assessment queries are tenant-scoped. Reviewer identity comes from the authenticated actor, never request input.

## API
- GET/POST /skill-profiles (GET requires employeeId)
- GET/POST /assessment-templates; POST /assessment-templates/:templateId/publish
- GET/POST /assessments
- PATCH /assessments/:assessmentId/responses
- POST /assessments/:assessmentId/submit
- POST /assessments/:assessmentId/review

## Boundaries
No automatic employment decisions, hidden ranking, inferred skills, external HRIS/LMS integrations, credential verification, file upload, malware scanning, or evidence retrieval. Storage keys are references only and require a separately secured storage service.
