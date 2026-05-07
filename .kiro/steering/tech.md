# Technology Stack

## Architecture

Full-stack Next.js monorepo. Frontend and backend live in the same repository. API routes handle server-side logic; the App Router handles all page rendering and layouts.

## Core Technologies

- **Language**: TypeScript (strict mode, no `any`)
- **Framework**: Next.js 14 (App Router)
- **Runtime**: Node.js
- **Database**: Supabase (hosted PostgreSQL)
- **Styling**: Tailwind CSS
- **Testing**: Vitest + React Testing Library
- **Package manager**: npm

## Development Standards

### Type Safety
TypeScript strict mode is mandatory. All functions must have explicit return types. No `any` types — use `unknown` and narrow where needed.

### Code Quality
- No `console.log` in production code
- Error handling required on all async operations (no unhandled promise rejections)
- Functions are pure where possible; side effects are explicit

### Testing
- **TDD**: tests are written before implementation
- Minimum 80% coverage on all new files
- Every API route requires at least one integration test
- Every component requires at least one render test
- Test runner: Vitest

## Development Environment

### Common Commands
```bash
# Dev: npm run dev
# Build: npm run build
# Test: npm test
```

## Key Technical Decisions

- **Next.js App Router** over Pages Router: enables React Server Components and cleaner layout nesting
- **Supabase** for database: managed Postgres with built-in auth and row-level security
- **Vitest** over Jest: faster HMR-aware test runner that matches the Vite ecosystem
- **No secrets in code**: all environment variables via `process.env`, managed in Vercel dashboard


## Database Schema
- Supabase project: shared instance
- Schema: `taskmanager` (never use `public` schema)
- All tables must be created under the `taskmanager` schema
- All queries must explicitly reference `taskmanager` schema
- Row Level Security (RLS) must be enabled on all tables
- Never create tables in the `public` schema

---

_Document standards and patterns, not every dependency_
