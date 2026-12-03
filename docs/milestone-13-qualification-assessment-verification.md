# M13 — Qualification Assessment & Competency Verification

## Outcome
Add structured, reviewable assessments to determine whether recorded evidence supports a worker's role-specific competency status.

## Acceptance criteria
- Define versioned tenant-scoped assessment templates with competency criteria, scoring rules, pass thresholds, and validity periods.
- Create assessment attempts linked to an active worker, competency, role, and applicable template version.
- Capture assessor observations and evidence-reference metadata; validate required criteria and prevent out-of-range scores.
- Require an authorized assessor/reviewer decision with rationale; support pass, fail, and further-evidence outcomes.
- Derive competency status and expiry from approved assessments without overwriting historical qualifications.
- Preserve immutable template versions and append-only assessment events; guard concurrent finalization.
- Add bounded APIs, assessor workflow, competency history view, and tests for scoring determinism, RBAC, tenant boundaries, and template versioning.

## Boundaries
No automated psychometric inference, external credential verification, employment decision, or guarantee of legal/site access eligibility.