# Brief: tasks

## Problem
Teams have no shared place to track work items. There is currently no task management functionality in the application.

## Current State
Empty Next.js project with steering documents but no implemented features. No database tables exist yet.

## Desired Outcome
Users can:
- Create a task with a title and optional description
- View all tasks split into a **Todo** section and a **Done** section
- Mark a task complete, moving it from Todo to Done

## Approach
Next.js API routes act as a BFF (Backend for Frontend). All Supabase queries run server-side inside API route handlers. React client components call those routes via `fetch()`. Supabase credentials never reach the browser.

## Scope
- **In**:
  - Supabase table: `taskmanager.tasks` (id, title, description, status, created_at)
  - `GET /api/tasks` — list all tasks
  - `POST /api/tasks` — create a task
  - `PATCH /api/tasks/[id]` — update status (complete)
  - Task list page (`/`) showing Todo and Done sections
  - Inline create form (title + optional description)
  - Complete button per task (moves to Done section)
  - Row Level Security enabled (no policies needed for Sprint 1, no auth)
- **Out**:
  - User authentication (Sprint 2)
  - Task assignment to users (Sprint 2)
  - Labels, due dates, priority (Sprint 3)
  - Delete / archive tasks
  - Pagination

## Boundary Candidates
- **API layer**: `/app/api/tasks/` route handlers — Supabase queries live here
- **UI layer**: `/components/` — TaskList, TaskItem, CreateTaskForm
- **DB layer**: Supabase migration for `taskmanager.tasks` table

## Out of Boundary
- Auth middleware (Sprint 2 adds `user_id` to tasks)
- Any multi-user or permission logic
- Email / notification side-effects

## Upstream / Downstream
- **Upstream**: None — greenfield, no existing features
- **Downstream**: Sprint 2 auth will add `user_id` FK to the tasks table; API routes will gain auth middleware

## Existing Spec Touchpoints
- **Extends**: None
- **Adjacent**: None (first spec)

## Constraints
- All tables under `taskmanager` schema, never `public`
- RLS must be enabled on `taskmanager.tasks`
- TypeScript strict mode — no `any`
- TDD: tests written before implementation
- Minimum 80% coverage on new files
- Every API route needs at least one integration test
- Every component needs at least one render test
