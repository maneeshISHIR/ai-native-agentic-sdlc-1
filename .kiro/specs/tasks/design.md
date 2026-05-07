# Design Document: tasks

## Overview

The Task Manager feature delivers a shared, global task board to any visitor of the application without requiring authentication. Users can create tasks with a title and optional description, view them organized into Todo and Done sections, and mark tasks complete in a single, one-way action. This is the foundational data feature for the application — all future sprints (auth, assignment, labels) will extend the table schema and API contracts defined here.

The feature uses a three-tier architecture: React client components in the browser communicate exclusively with Next.js API routes, which are the only layer that queries Supabase. Client components never access Supabase directly.

### Goals
- Deliver a working, demo-ready shared task board covering Create, View, and Complete flows
- Establish the `taskmanager.tasks` schema and API contracts that Sprint 2 will extend with authentication
- Keep the implementation minimal — no abstractions beyond what Sprint 1 requires

### Non-Goals
- User authentication or session management (Sprint 2)
- Task assignment to specific users (Sprint 2)
- Task editing, deletion, or archiving
- Labels, due dates, priority, or sort controls
- Pagination or infinite scroll
- Real-time cross-browser updates (page load / re-fetch after mutation is sufficient)

---

## Boundary Commitments

### This Spec Owns
- The `taskmanager.tasks` table schema, migration file, and RLS configuration
- `lib/supabase.ts` — Supabase server client initialization
- `lib/database.types.ts` — TypeScript types for the tasks domain
- `GET /api/tasks`, `POST /api/tasks`, `PATCH /api/tasks/[id]` — request/response contracts and Supabase queries
- `app/page.tsx` — root page layout
- All task UI components: `TaskList`, `TaskSection`, `TaskItem`, `CreateTaskForm`
- Client-side state for loading, error, and task list (no global store)

### Out of Boundary
- Authentication, authorization, or session tokens (Sprint 2)
- Per-user task filtering (Sprint 2 adds `user_id` FK and query filter)
- Any task mutation beyond create and `status → 'done'`
- Email or notification side-effects

### Allowed Dependencies
- `@supabase/supabase-js` — Supabase JS client (server-side in API routes only)
- Next.js 14 App Router — pages, layouts, API route handlers
- React built-in hooks (`useState`, `useEffect`) — client-side state and data fetching
- Tailwind CSS — styling only, no logic

### Revalidation Triggers
- Schema change on `taskmanager.tasks` (e.g., Sprint 2 adds `user_id`) — API route handlers and `database.types.ts` must be updated
- Change to `lib/supabase.ts` client initialization — all API routes that import it are affected
- Change to the `Task` response shape from the API — all client components that parse task responses must be reviewed

---

## Architecture

### Architecture Pattern & Boundary Map

```mermaid
graph TB
    Browser[Browser - React Client Components]
    APILayer[Next.js API Routes]
    SupabaseDB[Supabase - taskmanager schema]

    Browser -->|HTTP fetch| APILayer
    APILayer -->|supabase-js server client| SupabaseDB
```

**Pattern**: BFF (Backend for Frontend). API routes are the exclusive entry point to Supabase. Client components never import or call `supabase-js` directly.

**Dependency direction**: `database.types.ts` → `lib/supabase.ts` → API routes → UI components. No layer imports from a layer to its right.

### Technology Stack

| Layer | Choice | Role in Feature |
|-------|--------|-----------------|
| Frontend | Next.js 14 App Router, React client components | Task list page, create form, task items |
| Backend | Next.js API Routes (Node.js runtime) | BFF: input validation, Supabase queries, JSON responses |
| Data | Supabase PostgreSQL, `taskmanager` schema | Single source of truth for tasks |
| Styling | Tailwind CSS | Layout, button states, section labels |
| Testing | Vitest + React Testing Library | Unit and integration tests |

---

## File Structure Plan

```
app/
  page.tsx                              # Root page — renders CreateTaskForm + TaskList
  api/
    tasks/
      route.ts                          # GET /api/tasks, POST /api/tasks handlers
      [id]/
        route.ts                        # PATCH /api/tasks/[id] handler
components/
  TaskList.tsx                          # Fetches tasks, manages loading/error state, triggers re-fetch
  TaskSection.tsx                       # Labelled section header + TaskItem list or empty state
  TaskItem.tsx                          # One task row: title, description, complete button (Todo only)
  CreateTaskForm.tsx                    # Controlled form: title (required) + description (optional)
lib/
  supabase.ts                           # Supabase server client (service role key, server-only)
  database.types.ts                     # Task, TaskStatus, CreateTaskRequest, UpdateTaskRequest types
supabase/
  migrations/
    20260508000000_create_tasks_table.sql  # Creates taskmanager.tasks with RLS enabled
```

---

## System Flows

### Create Task Flow

```mermaid
sequenceDiagram
    participant User
    participant Form as CreateTaskForm
    participant API as POST /api/tasks
    participant DB as taskmanager.tasks
    participant List as TaskList

    User->>Form: Submit (title, description)
    Form->>Form: Validate title non-empty
    alt title empty or whitespace
        Form-->>User: Inline validation error, no fetch
    else title valid
        Form->>API: POST {title, description}
        API->>DB: INSERT INTO taskmanager.tasks
        alt insert succeeds
            DB-->>API: Task row
            API-->>Form: 201 Task
            Form->>Form: Clear fields
            Form->>List: onTaskCreated callback
            List->>API: GET /api/tasks
            API-->>List: Task[]
            List-->>User: New task in Todo section
        else insert fails
            DB-->>API: Error
            API-->>Form: 500 error body
            Form-->>User: Error message, form preserved
        end
    end
```

Key decisions: validation happens client-side first (fast feedback) and again server-side (defense in depth). Re-fetch after mutation ensures the list stays consistent with DB state without optimistic update complexity.

---

## Requirements Traceability

| Requirement | Summary | Components | API / DB |
|-------------|---------|------------|----------|
| 1.1 | Valid submit → task in Todo, no full reload | CreateTaskForm, TaskList | POST /api/tasks |
| 1.2 | Clear form on success | CreateTaskForm | — |
| 1.3 | Empty title → validation error, no submit | CreateTaskForm | POST 400 (defense in depth) |
| 1.4 | Description optional | CreateTaskForm | tasks.description NULLABLE |
| 1.5 | Server error → show error, preserve form fields | CreateTaskForm error state | POST 500 |
| 2.1 | Todo tasks in Todo section | TaskList, TaskSection | GET /api/tasks (client splits) |
| 2.2 | Done tasks in Done section | TaskList, TaskSection | GET /api/tasks (client splits) |
| 2.3 | Title on every entry | TaskItem | — |
| 2.4 | Description shown when present | TaskItem | — |
| 2.5 | Newest-first within each section | TaskList | GET ORDER BY created_at DESC |
| 2.6 | No login required | app/page.tsx (no middleware) | — |
| 2.7 | Empty state per section when no tasks | TaskSection | — |
| 2.8 | Loading indicator while fetching | TaskList | — |
| 3.1 | Complete → task moves to Done, no full reload | TaskItem, TaskList | PATCH /api/tasks/[id] |
| 3.2 | Persists completion across reloads | — | PATCH updates status in DB |
| 3.3 | No undo (Done → Todo not available) | TaskItem (Done variant has no button) | — |
| 3.4 | Server error on complete → stay in Todo | TaskList error handler | PATCH 500 |
| 4.1 | Same list to all visitors | All components | Supabase single source of truth |
| 4.2 | Created task visible to all subsequent visitors | — | POST INSERT persisted |
| 4.3 | Completed task visible to all subsequent visitors | — | PATCH UPDATE persisted |

---

## Components and Interfaces

### Summary Table

| Component | Layer | Intent | Req Coverage | Key Dependencies |
|-----------|-------|--------|--------------|-----------------|
| TaskList | Client UI | Fetches tasks, manages state, renders sections | 2.1, 2.2, 2.5, 2.8, 3.1, 3.4, 4.1 | TaskSection (P0), GET+PATCH routes (P0) |
| TaskSection | Client UI | Labelled section + items or empty state | 2.1, 2.2, 2.7 | TaskItem (P0) |
| TaskItem | Client UI | Single task row + conditional complete button | 2.3, 2.4, 3.1, 3.3, 3.4 | TaskList callback (P0) |
| CreateTaskForm | Client UI | Controlled form with client-side validation | 1.1, 1.2, 1.3, 1.4, 1.5 | TaskList callback (P0) |
| GET /api/tasks | API | List all tasks newest-first | 2.5, 4.1 | lib/supabase.ts (P0) |
| POST /api/tasks | API | Create task, validate title server-side | 1.1, 1.4, 1.5, 4.2 | lib/supabase.ts (P0) |
| PATCH /api/tasks/[id] | API | Set task status to done | 3.1, 3.2, 4.3 | lib/supabase.ts (P0) |
| lib/supabase.ts | Lib | Server-side Supabase client (service role) | — | @supabase/supabase-js (P0) |

### Client UI Layer

#### TaskList

| Field | Detail |
|-------|--------|
| Intent | Fetches all tasks on mount and after any mutation; manages loading and error state; splits tasks by status; renders two TaskSection components |
| Requirements | 2.1, 2.2, 2.5, 2.8, 3.1, 3.4, 4.1 |

**Contracts**: State [x]

##### State Management
- State model: `{ tasks: Task[]; loading: boolean; error: string | null }`
- On mount: `fetch('/api/tasks')` → set tasks (already ordered newest-first)
- While in-flight: `loading: true` → renders loading indicator (req 2.8)
- On success: split by status (`status === 'todo'` vs `'done'`), pass each list to a `TaskSection`
- On error: render error message in place of sections
- `onTaskCreated` and `onTaskCompleted` — both trigger a full re-fetch (no optimistic update)

**Implementation Notes**
- Passes `onComplete` callback to Todo `TaskSection` → `TaskItem`; Done `TaskSection` receives no callback (req 3.3)
- Passes `onTaskCreated` to `CreateTaskForm` on the parent page; or accepts it as a prop if `CreateTaskForm` is a sibling

#### TaskSection

| Field | Detail |
|-------|--------|
| Intent | Presentational section: renders section label, a list of TaskItem, or an empty state message |
| Requirements | 2.1, 2.2, 2.7 |

**Implementation Note**: Props are `{ title: string; tasks: Task[]; onComplete?: (id: string) => void }`. When `tasks.length === 0`, renders the empty state message instead of the list. Passes `onComplete` down to each `TaskItem`.

#### TaskItem

| Field | Detail |
|-------|--------|
| Intent | Renders one task: title, optional description, and a complete button only when `onComplete` is provided |
| Requirements | 2.3, 2.4, 3.1, 3.3, 3.4 |

**Implementation Notes**
- Props: `{ task: Task; onComplete?: () => void }`
- Complete button only renders when `onComplete` is defined — Done section omits it (req 3.3)
- On button click: `PATCH /api/tasks/{task.id}` with `{ status: 'done' }`, then calls `onComplete()` on success
- On PATCH failure: show inline error; `onComplete` is not called, so task stays in Todo (req 3.4)

#### CreateTaskForm

| Field | Detail |
|-------|--------|
| Intent | Controlled form with title (required) and description (optional); validates before submit; clears on success; preserves on error |
| Requirements | 1.1, 1.2, 1.3, 1.4, 1.5 |

**Contracts**: State [x]

##### State Management
- State model: `{ title: string; description: string; submitting: boolean; error: string | null }`
- Client-side guard: if `title.trim() === ''`, set inline error and return without fetching (req 1.3)
- On 201 success: reset `title` and `description` to `''`, clear error, call `onTaskCreated()` (req 1.2)
- On 4xx/5xx: set `error` message, leave `title` and `description` unchanged (req 1.5)

### API Layer

#### GET /api/tasks

| Field | Detail |
|-------|--------|
| Intent | Return all tasks ordered by `created_at DESC` — client handles status split |
| Requirements | 2.5, 4.1 |

**Contracts**: API [x]

##### API Contract

| Method | Endpoint | Request | Response | Errors |
|--------|----------|---------|----------|--------|
| GET | /api/tasks | — | `Task[]` (200) | 500 |

- Query: `supabase.schema('taskmanager').from('tasks').select('*').order('created_at', { ascending: false })`
- Returns all tasks unsegmented — client splits by status client-side (single request, simpler API)

#### POST /api/tasks

| Field | Detail |
|-------|--------|
| Intent | Create a new task; validate title server-side; return created row |
| Requirements | 1.1, 1.4, 1.5, 4.2 |

**Contracts**: API [x]

##### API Contract

| Method | Endpoint | Request Body | Response | Errors |
|--------|----------|-------------|----------|--------|
| POST | /api/tasks | `{ title: string; description?: string }` | `Task` (201) | 400 (empty title), 500 |

- Validates `title.trim().length > 0`; returns `400 { error: 'Title is required' }` if not
- Inserts with `status: 'todo'` — not accepted from client body
- Returns the inserted row

#### PATCH /api/tasks/[id]

| Field | Detail |
|-------|--------|
| Intent | Set an existing task's status to `'done'` |
| Requirements | 3.1, 3.2, 4.3 |

**Contracts**: API [x]

##### API Contract

| Method | Endpoint | Request Body | Response | Errors |
|--------|----------|-------------|----------|--------|
| PATCH | /api/tasks/[id] | `{ status: 'done' }` | `Task` (200) | 404, 400, 500 |

- Only `status: 'done'` is applied — route ignores any other fields in the body
- Returns 404 if `id` not found
- Sprint 2 will add auth check before the Supabase update

---

## Data Models

### Domain Model

Single aggregate: **Task**

| Field | Type | Rules |
|-------|------|-------|
| id | UUID | System-generated, immutable |
| title | string | Required, non-empty after trimming, immutable after creation |
| description | string \| null | Optional, no length limit in Sprint 1 |
| status | `'todo' \| 'done'` | Defaults to `'todo'`; one-way transition to `'done'` only |
| created_at | timestamp | Set on insert, immutable |

### Physical Data Model

```sql
CREATE SCHEMA IF NOT EXISTS taskmanager;

CREATE TABLE taskmanager.tasks (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  title       TEXT        NOT NULL CHECK (char_length(trim(title)) > 0),
  description TEXT,
  status      TEXT        NOT NULL DEFAULT 'todo'
                          CHECK (status IN ('todo', 'done')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE taskmanager.tasks ENABLE ROW LEVEL SECURITY;
```

No explicit index on `created_at` needed at Sprint 1 volume; the default B-tree scan is sufficient.

### Data Contracts & Integration

**TypeScript types** (`lib/database.types.ts`):

```typescript
export type TaskStatus = 'todo' | 'done';

export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  created_at: string;
}

export interface CreateTaskRequest {
  title: string;
  description?: string;
}

export interface UpdateTaskRequest {
  status: 'done';
}
```

---

## Error Handling

### Error Strategy
Validate at the client boundary first (fast, zero-latency feedback); validate again at the API boundary (defense in depth against direct API calls). Return structured JSON error bodies. Render error messages in the component closest to the failure.

### Error Categories and Responses

**User Errors (4xx)**
- `POST /api/tasks` with empty title → 400 `{ error: 'Title is required' }` — component shows inline message (req 1.3 caught client-side first)
- `PATCH /api/tasks/[id]` with unknown id → 404 `{ error: 'Task not found' }` — component shows inline error, task stays in Todo

**System Errors (5xx)**
- Supabase query failure on any route → 500 `{ error: 'Internal server error' }` — for create: form preserved (req 1.5); for complete: task stays in Todo (req 3.4)

**Client-side pre-validation**
- `title.trim() === ''`: caught in `CreateTaskForm` before `fetch()` — no API call made, instant feedback

---

## Testing Strategy

### Unit Tests
1. `CreateTaskForm` — empty title: submitting `''` or `'   '` renders validation error and does not call `fetch`
2. `CreateTaskForm` — success: after mocked 201 POST, title and description inputs are empty and `onTaskCreated` is called
3. `CreateTaskForm` — server error: after mocked 500 POST, error message shown, fields retain values
4. `TaskSection` — empty state: renders the empty state message element when `tasks=[]`
5. `TaskItem` — no complete button in Done context: rendered without `onComplete` prop has no button element

### Integration Tests
1. `GET /api/tasks` — returns all tasks ordered by `created_at DESC` (insert two tasks, assert order)
2. `POST /api/tasks` — creates task; response has `status: 'todo'` and matches inserted fields
3. `POST /api/tasks` — returns 400 for empty title body
4. `PATCH /api/tasks/[id]` — updates status from `'todo'` to `'done'` and returns updated row
5. `PATCH /api/tasks/[id]` — returns 404 for a non-existent UUID

### E2E Tests
1. **Create task**: Fill title + description, submit → task appears in Todo section without full page reload; form clears
2. **Complete task**: Click complete on a Todo task → task moves to Done section
3. **Empty title**: Submit with blank title → validation error visible; task count unchanged
4. **Empty state**: Fresh database → both Todo and Done sections show empty state messages
5. **Persistence**: Create a task, reload page → task still present in Todo section
