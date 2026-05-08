# Project Constitution

## Stack
- Frontend: Next.js 14 (App Router, TypeScript)
- Backend: Next.js API Routes (TypeScript)
- Database: Supabase (PostgreSQL) — schema: `taskmanager`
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
- /supabase/migrations — all database migrations

## Database Rules
- Always use schema: `taskmanager` — never use `public`
- All queries must explicitly reference `taskmanager` schema
- Row Level Security (RLS) must be enabled on all tables
- Migrations live in `/supabase/migrations/`

## Supabase Workflow
- Local development: `npx supabase start` — starts local Supabase instance
- Migrations: `npx supabase migration new <name>` — creates new migration file
- Apply migrations locally: `npx supabase db reset`
- Push to production: `npx supabase db push`
- Generate TypeScript types: `npx supabase gen types typescript --linked > lib/database.types.ts`
- Always run `supabase gen types` after every migration so types stay in sync
- Link project (run once): `npx supabase link --project-ref xmwoirydqtovevnbvgwf`

## Git Rules
- Branch per feature: feature/<linear-ticket-id>-<short-name>
- Commit messages must reference the Linear ticket ID (e.g. ENG-12)
- Never commit directly to main

## Deployment
- Hosting: Vercel (auto-deploy on merge to main)
- Database: Supabase (hosted Postgres)
- Preview URLs: auto-generated per PR by Vercel
- Environment variables managed in Vercel dashboard
- Never hardcode secrets — always use process.env

---

# Agentic SDLC — Linear-Driven Workflow

## The Golden Rule
**Linear is the source of truth. Tickets drive the work — not the other way around.**

## Linear Project
- Project name: `ai-enabled-sdlc`
- Every spec task becomes a Linear ticket BEFORE implementation begins
- Agent picks up tickets from Linear, marks In Progress, implements, marks Done

## Full Workflow (per sprint)

### Phase 0 — Steering (run once at project start)
- `/kiro-steering` — generates product.md, tech.md, structure.md

### Phase 1 — Spec (human-gated, one sprint at a time)
- `/kiro-discovery "idea"` — always start here
- `/kiro-spec-requirements {feature}`
- `/kiro-spec-design {feature}`
- `/kiro-spec-tasks {feature}`

### Phase 2 — Linear Ticket Creation (before any coding)
After `/kiro-spec-tasks` completes:
- Create one Linear ticket per task in project `ai-enabled-sdlc`
- Ticket title = task title from tasks.md
- Ticket description = task details from tasks.md
- All tickets start in `Todo` state

### Phase 3 — Implementation (fully autonomous)
- `/kiro-impl {feature}` — for each task:
  - Pull ticket from Linear → mark as `In Progress`
  - Write tests first (TDD)
  - Implement code
  - Run tests — must pass before moving on
  - Mark Linear ticket as `Done`

### Phase 4 — Ship
After all tickets are marked Done:
- Run `npx supabase db push` — apply migrations to production
- Run `npx supabase gen types typescript --linked > lib/database.types.ts` — sync types
- Create branch: `feature/<first-ticket-id>-<feature-name>`
- Commit: `feat(<ticket-ids>): <feature description>`
- Push to GitHub → PR opens automatically
- Vercel generates preview URL
- Add preview URL as comment on all Linear tickets

## Agent Rules
- 3-phase approval: Requirements → Design → Tasks → Implementation
- Human reviews each phase before proceeding
- Act autonomously within scope — ask only when critically missing information
- If there is even a 1% chance a skill applies, invoke it
- All spec files written in English
- Always check `.kiro/specs/` for active specs before starting new work

## Spec-Driven Development Paths
- Steering: `.kiro/steering/` — project-wide persistent rules
- Specs: `.kiro/specs/` — per-feature specifications
- Skills: `.claude/skills/kiro-*/SKILL.md`

## Built-in Sub-Skills
- `kiro-review` — adversarial review per task
- `kiro-debug` — root-cause-first debug protocol
- `kiro-verify-completion` — evidence gate before any completion claim