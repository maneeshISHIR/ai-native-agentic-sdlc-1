# Research & Design Decisions

## Summary
- **Feature**: `tasks`
- **Discovery Scope**: New Feature (greenfield)
- **Key Findings**:
  - Stack (Next.js 14 + Supabase JS + Vitest) has no known incompatibilities; server-side Supabase via API routes is a well-established pattern
  - Single GET /api/tasks returning all tasks (client splits by status) is simpler and sufficient at Sprint 1 volume — no separate filtered endpoints needed
  - No additional libraries required: native `useState`/`useEffect`/`fetch()` covers all data-fetching needs for Sprint 1

## Architecture Pattern Evaluation

| Option | Description | Strengths | Risks / Limitations | Decision |
|--------|-------------|-----------|---------------------|----------|
| BFF via Next.js API routes | Client components call /api/* routes; only routes talk to Supabase | Credentials server-side, independently testable, aligns with CLAUDE.md architecture | Slightly more boilerplate than direct client access | **Selected** |
| Supabase JS in browser | Client components use anon key directly | Less code | Bypasses /api layer, harder to add auth middleware in Sprint 2, credentials in browser | Rejected |
| Server Actions + RSC | Mutations via Server Actions, reads via RSC | Modern Next.js 14 pattern | Harder to integration-test (CLAUDE.md requires integration tests per route), less community precedent | Rejected |

## Design Decisions

### Decision: Single GET endpoint, client-side status split
- **Context**: Requirements need Todo and Done sections (req 2.1, 2.2). Could use `GET /api/tasks?status=todo` + `GET /api/tasks?status=done`, or a single `GET /api/tasks` returning all tasks.
- **Alternatives Considered**:
  1. Two filtered requests — separate GET calls per status
  2. One request, all tasks — client splits by `status` field
- **Selected Approach**: Single `GET /api/tasks` returning all tasks; `TaskList` component splits into `todos` and `dones` arrays client-side
- **Rationale**: At Sprint 1 volume (no pagination) a single request is faster and simpler. Avoids two round-trips and two loading states. Filtering logic is trivial in JS.
- **Trade-offs**: Returns slightly more data if one section is large; not an issue without pagination
- **Follow-up**: Sprint 3 (pagination) may require adding `status` query param to the API

### Decision: No optimistic updates
- **Context**: After creating or completing a task, the UI needs to reflect the change immediately (req 1.1, 3.1 say "without a full page reload")
- **Alternatives Considered**:
  1. Optimistic update — patch local state immediately, reconcile on response
  2. Re-fetch after mutation — call `GET /api/tasks` again after successful POST/PATCH
- **Selected Approach**: Re-fetch after successful mutation
- **Rationale**: "Without a full page reload" means no browser navigation reload — a re-fetch via `fetch()` that updates component state satisfies the requirement. Optimistic updates add rollback complexity that is not needed for Sprint 1.
- **Trade-offs**: ~100ms additional latency for the second request after mutation; acceptable for a local/demo app

### Decision: No external data-fetching library
- **Context**: Could use SWR or TanStack Query for data fetching and cache invalidation
- **Selected Approach**: Native `useState` + `useEffect` + `fetch()`
- **Rationale**: Sprint 1 has two fetch points (on mount, after mutation). The overhead of adding and configuring a data-fetching library is not justified. CLAUDE.md says "don't add features beyond what the task requires."
- **Follow-up**: If Sprint 3 or 4 introduces real-time updates or complex cache invalidation, adopt SWR at that point

### Decision: Validation at both client and server
- **Context**: Req 1.3 requires the client to show a validation error for empty title; req 1.5 covers server errors
- **Selected Approach**: `CreateTaskForm` validates `title.trim() === ''` before `fetch()`; POST handler validates again server-side
- **Rationale**: Defense in depth — direct API calls (e.g., from curl) must also be rejected. Client-side gives instant feedback; server-side is the authoritative gate.

## Risks & Mitigations
- **RLS without policies (Sprint 1)**: RLS is enabled with no policies defined, so no rows are visible to the anon role. The server-side Supabase client uses the service role key which bypasses RLS — this is intentional and safe as long as the service role key stays server-side (API routes only). Risk: if a developer accidentally imports `lib/supabase.ts` in a client component, the key leaks. Mitigation: `lib/supabase.ts` must use `SUPABASE_SERVICE_ROLE_KEY` (not `NEXT_PUBLIC_*`) so Next.js will refuse to bundle it into client code.
- **Sprint 2 schema migration**: Adding `user_id` to `taskmanager.tasks` will require updating `database.types.ts`, GET/PATCH handlers, and potentially `TaskList`. The `Revalidation Triggers` section in `design.md` calls this out explicitly.

## References
- Supabase JS server-side usage: https://supabase.com/docs/reference/javascript/initializing
- Next.js App Router API routes: https://nextjs.org/docs/app/building-your-application/routing/route-handlers
- CLAUDE.md: architecture layer rules (`/api` for all DB access)
- tech.md: `supabase.schema('taskmanager').from('table_name')` pattern
