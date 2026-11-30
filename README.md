# SkillMatrix

**Enterprise Workforce Skills & Competency Intelligence Platform**

SkillMatrix helps HR teams, department leaders, and learning & development teams maintain a structured view of workforce skills, proficiency, certifications, assessments, and capability gaps.

## Monorepo

- `apps/api` — Express + TypeScript API, MongoDB/Mongoose connection, Zod environment validation, Helmet/CORS, health endpoint and centralized errors.
- `apps/web` — React + TypeScript + Vite workspace shell.
- `docs/` — product and milestone engineering plans.

## Requirements

- Node.js 20+
- npm 10+
- Docker (optional, for local MongoDB)

## Local development

```bash
cp .env.example .env
npm install
docker compose up -d mongo
npm run dev
```

API health: http://localhost:4000/health  
Web app: http://localhost:5173

## Quality commands

```bash
npm run typecheck
npm test
npm run build
```

## Milestones

1. Monorepo foundation, CI, configuration, API and frontend shells
2. Authentication, organizations, memberships, and RBAC
3. Employee, team, job-role, and skills taxonomy registry
4. Skill profiles, assessment templates, evidence, and review workflows
5. Gap analysis, learning plans, certifications, and mobility workflows
6. Analytics, audit, security review, and operational hardening

## Product boundaries

Skill scores are transparent decision-support signals, not automated employment decisions. No hidden employee ranking, inferred sensitive traits, or unsupported certification verification is included.

## Security note

Milestone 1 provides infrastructure scaffolding only. Authentication, authorization and tenant isolation are not yet implemented; they are scoped to Milestone 2.
