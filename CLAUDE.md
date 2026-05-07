# Project Constitution

## Stack
- Frontend: Next.js 14 (App Router, TypeScript)
- Backend: Next.js API Routes (TypeScript)
- Database: Supabase (PostgreSQL)
- Styling: Tailwind CSS
- Testing: Vitest + React Testing Library
- Package manager: npm

## Coding Standards
- TypeScript strict mode — no `any` types
- All functions must have explicit return types
- Error handling required on all async operations
- No console.logs in production code

## Testing Rules
- Test-driven development: write tests BEFORE implementation
- Minimum 80% coverage on all new files
- Every API route must have at least one integration test
- Every component must have at least one render test

## Architecture
- /app — Next.js pages and layouts
- /components — Reusable UI components
- /lib — Shared utilities and Supabase client
- /api — API route handlers

## Git Rules
- Branch per feature: feature/<ticket-id>-<short-name>
- Commit messages must reference the Linear ticket ID (e.g. ENG-12)
- Never commit directly to main

## Deployment
- Hosting: Vercel (auto-deploy on merge to main)
- Database: Supabase (hosted Postgres)
- Preview URLs: auto-generated per PR by Vercel
- Environment variables managed in Vercel dashboard
- Never hardcode secrets — always use process.env

---

# Spec-Driven Development (cc-sdd / Kiro Skills)

## Key Paths
- Steering: `.kiro/steering/` — project-wide persistent rules
- Specs: `.kiro/specs/` — per-feature specifications
- Skills: `.claude/skills/kiro-*/SKILL.md`

## Steering vs Specs
- **Steering** — project-wide rules, tech decisions, patterns (set once, updated rarely)
- **Specs** — per-feature requirements, design, tasks (created per feature)

## Workflow (in order)

### Phase 0 — Steering (run once at project start)
- `/kiro-steering` — generates product.md, tech.md, structure.md
- `/kiro-steering-custom` — add custom steering docs if needed

### Phase 1 — Discovery + Spec (per feature)
- `/kiro-discovery "idea"` — always start here, routes to correct path
- `/kiro-spec-requirements {feature}`
- `/kiro-spec-design {feature}`
- `/kiro-spec-tasks {feature}`

### Phase 2 — Implementation
- `/kiro-impl {feature}` — autonomous mode (subagent per task + reviewer)
- `/kiro-impl {feature} [task numbers]` — manual mode for specific tasks
- `/kiro-spec-status {feature}` — check progress anytime

## Agent Rules
- 3-phase approval: Requirements → Design → Tasks → Implementation
- Human reviews each phase before proceeding; use `-y` only to fast-track intentionally
- Act autonomously within scope — ask only when information is critically missing
- If there is even a 1% chance a skill applies to the current task, invoke it
- All spec files written in English
- Always check `.kiro/specs/` for active specs before starting new work

## Built-in Sub-Skills
- `kiro-review` — adversarial review run by reviewer subagents per task
- `kiro-debug` — root-cause-first debug protocol
- `kiro-verify-completion` — evidence gate before any completion claim