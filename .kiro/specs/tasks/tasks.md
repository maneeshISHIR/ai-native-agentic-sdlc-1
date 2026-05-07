# Implementation Plan

## Task 1: Foundation — database schema and Supabase infrastructure

- [x] 1.1 Create the tasks table database migration
  - Create the migration file at `supabase/migrations/20260508000000_create_tasks_table.sql`
  - Define `taskmanager.tasks` with columns: `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`, `title TEXT NOT NULL CHECK (char_length(trim(title)) > 0)`, `description TEXT`, `status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'done'))`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
  - Add `ALTER TABLE taskmanager.tasks ENABLE ROW LEVEL SECURITY`
  - Create the `taskmanager` schema if it does not already exist
  - Observable: migration file exists and applies cleanly to a Supabase instance; `taskmanager.tasks` schema matches the Physical Data Model in `design.md`
  - _Requirements: 1.4, 2.5, 4.1, 4.2, 4.3_

- [x] 1.2 Set up the Supabase server client and TypeScript types
  - Create `.env.local` with `SUPABASE_SERVICE_ROLE_KEY` and `NEXT_PUBLIC_SUPABASE_URL`; confirm neither key uses `NEXT_PUBLIC_` for the service role (required to prevent client-side exposure)
  - Create `lib/supabase.ts` exporting a Supabase server-side client using `SUPABASE_SERVICE_ROLE_KEY`
  - Create `lib/database.types.ts` exporting `TaskStatus`, `Task`, `CreateTaskRequest`, and `UpdateTaskRequest` types as defined in the Data Contracts section of `design.md`
  - Observable: `lib/supabase.ts` exports a usable client; `lib/database.types.ts` exports all four types with no TypeScript errors; importing `lib/supabase.ts` in a client component is blocked by the build (no `NEXT_PUBLIC_` prefix on the service role key)
  - _Requirements: 1.1, 2.1, 3.2, 4.1_

---

## Task 2: API layer — task CRUD endpoints

- [x] 2.1 Implement GET and POST handlers for /api/tasks
  - Write Vitest integration tests first: GET returns all tasks as `Task[]` ordered by `created_at DESC`; test with zero tasks and multiple tasks; POST with valid title returns `201 Task` with `status: 'todo'`; POST with empty title returns `400 { error: 'Title is required' }`; POST server failure returns `500`
  - Implement the GET handler in `app/api/tasks/route.ts`: query `supabase.schema('taskmanager').from('tasks').select('*').order('created_at', { ascending: false })`; return `200 Task[]`
  - Implement the POST handler in the same `route.ts`: validate `title.trim().length > 0`; insert with `status: 'todo'` hardcoded (not from client body); return `201` with the inserted `Task` row; return `500 { error: 'Internal server error' }` on Supabase failure
  - Observable: `GET /api/tasks` returns a JSON array of all tasks ordered newest-first; `POST /api/tasks` with a valid title creates a task with `status: 'todo'`; all integration tests pass
  - _Requirements: 1.1, 1.3, 1.4, 1.5, 2.5, 4.1, 4.2_

- [x] 2.2 (P) Implement PATCH handler for /api/tasks/[id]
  - Write Vitest integration tests first: valid task `id` updates `status` to `'done'` and returns the updated `Task`; unknown `id` returns `404 { error: 'Task not found' }`
  - Implement PATCH handler in `app/api/tasks/[id]/route.ts`; apply only `status: 'done'` (ignore any other body fields); return `200` updated `Task`; return `404` if the row is not found; return `500` on Supabase failure
  - Observable: `PATCH /api/tasks/{id}` sets `status` to `'done'` and returns the updated task; returns `404` for a non-existent UUID; integration tests pass
  - _Depends: 1.2_
  - _Boundary: PATCH /api/tasks/[id] route_
  - _Requirements: 3.1, 3.2, 4.3_

---

## Task 3: UI components — task display and interaction

> Task 3 can begin once Task 1 is complete. Sub-tasks 3.1 and 3.2 do not depend on Task 2 API routes being deployed — unit tests mock the fetch calls.

- [x] 3.1 Implement TaskSection and TaskItem display components
  - Write render tests first: `TaskSection` renders the empty state message element when `tasks=[]`; `TaskItem` rendered without an `onComplete` prop has no button element
  - Implement `components/TaskSection.tsx`: accepts `title: string`, `tasks: Task[]`, and optional `onComplete?: (id: string) => void`; renders a labelled section header, a list of `TaskItem` when tasks exist, or an empty state message when `tasks.length === 0`; passes `onComplete` down to each `TaskItem`
  - Implement `components/TaskItem.tsx`: renders `task.title`; renders `task.description` when not null; renders a complete button only when `onComplete` is provided; on button click calls `PATCH /api/tasks/{task.id}` with `{ status: 'done' }`; on success calls `onComplete`; on PATCH failure shows an inline error message
  - Observable: `TaskSection` with an empty array shows the empty state message and no list items; `TaskItem` in a Done-section context (no `onComplete`) renders no button; render tests pass
  - _Depends: 1.2_
  - _Requirements: 2.3, 2.4, 2.7, 3.1, 3.3, 3.4_

- [x] 3.2 (P) Implement CreateTaskForm with validation
  - Write render tests first: submitting with `title=''` or `title='   '` displays a validation error element and does not call `fetch`; a mocked successful POST clears both inputs and calls `onTaskCreated`; a mocked `500` POST response displays an error message and leaves `title` and `description` values intact
  - Implement `components/CreateTaskForm.tsx`: controlled form with `title` (required) and `description` (optional) inputs; on submit validate `title.trim() !== ''` — show inline error and return if invalid; call `POST /api/tasks`; on `201` reset `title` and `description` to `''` and call `onTaskCreated()`; on non-`2xx` response show error message and preserve field values
  - Observable: submitting blank title shows a visible validation error; a successful submission clears both form inputs; a server error shows the error message and leaves the inputs populated; render tests pass
  - _Depends: 1.2_
  - _Boundary: CreateTaskForm component_
  - _Requirements: 1.2, 1.3, 1.4, 1.5_

- [x] 3.3 Implement TaskList with data fetching and state management
  - Write render tests first with mocked `fetch`: loading indicator is visible while fetch is in-flight; after successful fetch tasks are split into Todo and Done sections; after a simulated fetch error an error message is shown
  - Implement `components/TaskList.tsx`: on mount call `GET /api/tasks` and set `{ tasks: Task[], loading: boolean, error: string | null }` state; render a loading indicator while `loading` is true (req 2.8); on error render an error message; on success split tasks client-side by `status` and pass the two arrays to separate `TaskSection` instances — one with `onComplete` (Todo) and one without (Done)
  - Expose `onTaskCreated()` and `onTaskCompleted()` callbacks to parent; each callback triggers a full re-fetch of `GET /api/tasks`
  - Observable: loading indicator appears on mount before data arrives; tasks with `status:'todo'` appear in the Todo `TaskSection` and tasks with `status:'done'` appear in the Done `TaskSection`; completing a task in the UI triggers a re-fetch and the task moves to Done; a `PATCH` failure leaves the task in Todo with an inline error; render tests with mocked fetch pass
  - _Requirements: 2.1, 2.2, 2.5, 2.6, 2.8, 3.4, 4.1_

---

## Task 4: Page integration and wiring

- [x] 4.1 Assemble the root page and wire component callbacks
  - Implement `app/page.tsx`: render `CreateTaskForm` above `TaskList`; pass `onTaskCreated` from `CreateTaskForm` to `TaskList` so a successful creation triggers a list re-fetch; confirm no auth middleware or route guard is applied to `/`
  - Observable: visiting `/` renders both the create form and the task list with Todo and Done sections; submitting a new task via the form causes it to appear in the Todo section without a full page reload; marking a task complete moves it to the Done section without a full page reload; no login prompt appears at any point
  - _Requirements: 1.1, 2.1, 2.2, 2.6, 3.1_

---

## Task 5: End-to-end validation

- [x] 5.1 Validate all user flows end-to-end
  - **E2E flow 1 — Create task**: fill title + description in the form, submit; assert the new task card appears in the Todo section without a full page reload and the form inputs are cleared
  - **E2E flow 2 — Complete task**: click the complete button on a Todo task; assert the card moves to the Done section and the Done section no longer shows the empty state message
  - **E2E flow 3 — Empty title validation**: submit the form with a blank title; assert a validation error message is visible and the task count in Todo is unchanged
  - **E2E flow 4 — Persistence across reload**: create a task, hard-reload the page; assert the task still appears in the Todo section
  - **E2E flow 5 — No undo**: confirm that tasks in the Done section have no complete button rendered
  - **E2E flow 6 — Empty state**: with a fresh database assert both Todo and Done sections display their empty state messages
  - Confirm all Vitest integration tests from tasks 2.1 and 2.2 still pass (no regression)
  - Observable: all six E2E scenarios above produce the expected visible outcomes; the Vitest integration test suite exits with zero failures
  - _Requirements: 1.1, 1.2, 1.3, 2.7, 3.1, 3.2, 3.3, 4.2_

## Implementation Notes
- TaskList uses `refreshKey: number` prop (not `onTaskCreated` callback) to trigger re-fetch. Parent page must maintain a counter state and increment it when a task is created. Pass `() => setRefreshKey(k => k + 1)` to CreateTaskForm's `onTaskCreated`.
