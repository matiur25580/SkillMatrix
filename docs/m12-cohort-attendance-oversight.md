# M12 — Cohort attendance oversight

## Purpose
Provide an operational view of attendance evidence coverage for a single tenant-owned learning cohort. The summary helps HR operators identify missing records and distinguish attended, partial, absent and excused entries.

## API
- `GET /api/v1/organizations/:organizationId/workforce/learning-cohorts/:cohortId/attendance/oversight`
- Requires the existing authenticated organization-scoped workforce read permission.
- The organization and cohort are verified server-side. Aggregation filters by the organization and cohort identifiers derived from the route and authorized membership context.
- Returns active enrolled headcount, recorded attendance totals by status, missing records, record coverage and attended/partial participation percentages.
- Percentages are null when there are no active enrollments and are capped at 100%.

## Dashboard
The attendance workspace displays active enrollments, record coverage, attended/partial participation, and missing-record count alongside absent and excused totals. Values refresh after attendance is recorded.

## Definitions and boundaries
- Record coverage = recorded attendance entries divided by active enrolled headcount.
- Participation = attended plus partial entries divided by active enrolled headcount.
- Missing = active enrolled headcount minus recorded attendance entries, floored at zero.
- These are administrative evidence measures, not proof of physical presence, learning completion, proficiency, credential eligibility or employee performance.
- No biometric or location collection, employee ranking, automated HR decision or external LMS integration is introduced.
