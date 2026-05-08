# Implementation Plan

- [ ] 1. Foundation — Supabase client library

- [x] 1.1 Install @supabase/ssr and create three Supabase client factories
  - Run `npm install @supabase/ssr` and verify it appears in `package.json` and `package-lock.json`
  - Create `lib/supabase/client.ts` exporting `createBrowserClient()` using `@supabase/ssr` with `NEXT_PUBLIC_SUPABASE_ANON_KEY` — for use in Client Components only
  - Create `lib/supabase/server.ts` exporting async `createServerClient()` using `@supabase/ssr` with a cookie adapter from `next/headers` — for use in Server Components and API routes
  - Create `lib/supabase/admin.ts` exporting `createAdminClient()` using raw `createClient` with `SUPABASE_SERVICE_ROLE_KEY` and `persistSession: false` — for server-only admin operations
  - Refactor `lib/supabase.ts` to re-export `createAdminClient` from `lib/supabase/admin.ts` so existing Sprint 1 imports remain valid without modification
  - Observable: all four files compile under TypeScript strict mode; `import { createBrowserClient } from '@/lib/supabase/client'`, `import { createServerClient } from '@/lib/supabase/server'`, and `import { createAdminClient } from '@/lib/supabase/admin'` each resolve without errors

- [x] 1.2 Implement Next.js middleware for session refresh and route protection
  - Create `lib/supabase/middleware.ts` exporting `updateSession(request: NextRequest)` that calls `supabase.auth.getUser()` — never `getSession()` — to validate the JWT server-side
  - If no authenticated user and the request path is not `/login` or starting with `/auth`, redirect to `/login` with a 302; this is the sole mechanism for page-route protection — API routes independently return 401 (see Tasks 4.1–4.3)
  - Refresh session cookies in the response on every request; set `Cache-Control: private, no-store` on every response
  - Create root `middleware.ts` that calls `updateSession` and exports a `config.matcher` that excludes `_next/static`, `_next/image`, `favicon.ico`, and image file extensions
  - Observable: navigating to `/` in a browser without a session redirects to `/login`; requests with a valid session pass through to the page without redirect

---

- [ ] 2. Foundation — Database migration and TypeScript types

- [ ] 2.1 Write migration adding auth columns, indexes, and RLS policies to taskmanager.tasks
  - Create `supabase/migrations/20260508000001_add_auth_fields_to_tasks.sql`
  - Add `created_by UUID REFERENCES auth.users(id)` (nullable — NULL means Sprint 1 legacy task) and `assigned_to UUID REFERENCES auth.users(id)` (nullable) and `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()` to `taskmanager.tasks`
  - Create indexes: `tasks_created_by_idx ON taskmanager.tasks(created_by)` and `tasks_assigned_to_idx ON taskmanager.tasks(assigned_to)`
  - RLS SELECT policy for `authenticated` role: `(SELECT auth.uid()) = created_by OR (SELECT auth.uid()) = assigned_to OR created_by IS NULL`
  - RLS INSERT policy for `authenticated` role: `WITH CHECK ((SELECT auth.uid()) = created_by)`
  - RLS UPDATE policy for `authenticated` role: same USING and WITH CHECK condition as SELECT
  - Observable: `npx supabase db reset` completes without errors; Sprint 1 task rows remain with `created_by = NULL` and `assigned_to = NULL`

- [ ] 2.2 Apply migration locally and update TypeScript types
  - Run `npx supabase db reset` to apply the migration to the local Supabase instance
  - Run `npx supabase gen types typescript --linked > lib/database.types.ts` to regenerate types from the updated schema
  - Verify the generated `Task` type includes `created_by: string | null`, `assigned_to: string | null`, and `updated_at: string`
  - Add `User` type to `lib/database.types.ts`: `export type User = { id: string; email: string }`
  - Observable: `lib/database.types.ts` contains the three new Task fields and the User type; the project compiles under TypeScript strict mode with no errors

---

- [ ] 3. Core — Authentication UI

- [ ] 3.1 (P) Implement AuthForm component with sign-in and register modes
  - Create `components/AuthForm.tsx` as a `'use client'` component with `mode: 'signin' | 'register'` state toggling between modes
  - Render email and password fields; client-side validation blocks submission for empty fields or passwords under 8 characters with per-field error messages; toggling mode clears all fields and errors
  - Sign-in mode calls `supabase.auth.signInWithPassword`; register mode calls `supabase.auth.signUp`; both use `createBrowserClient()` from `lib/supabase/client.ts` — never the server or admin client
  - On success: `router.push('/')` for both modes (registration auto signs in)
  - On error: maps Supabase `AuthError` to a user-visible message; field values are preserved
  - Write `components/AuthForm.test.tsx`: renders sign-in mode by default; toggling mode clears fields; empty password shows validation error without calling Supabase; valid sign-in credentials call `signInWithPassword`; auth errors display as messages; register mode calls `signUp`
  - Observable: all AuthForm tests pass; submitting with an empty password never calls the Supabase SDK
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2, 2.3, 2.4_
  - _Boundary: AuthForm component_

- [ ] 3.2 Implement the login page
  - Create `app/login/page.tsx` as a server component that renders `AuthForm`
  - Page is accessible to unauthenticated visitors (middleware excludes `/login` from redirect)
  - Observable: navigating to `/login` without a session renders the AuthForm with email and password fields
  - _Requirements: 1.1, 1.2, 2.1, 4.1_
  - _Depends: 3.1_

- [ ] 3.3 (P) Implement AppHeader component
  - Create `components/AppHeader.tsx` as a `'use client'` component accepting `userEmail: string` prop
  - Render the signed-in user's email and a sign-out button; clicking sign-out calls `supabase.auth.signOut()` from `createBrowserClient()` then `router.push('/login')`
  - Write `components/AppHeader.test.tsx`: renders the user email prop; sign-out button triggers `signOut` and redirects to `/login`
  - Observable: both AppHeader tests pass; email prop is visible in the rendered output
  - _Requirements: 3.2, 3.4_
  - _Boundary: AppHeader component_

---

- [ ] 4. (P) Core — Auth-aware API routes
  - _Depends: 2.1, 2.2_

- [ ] 4.1 (P) Implement GET /api/users route
  - Create `app/api/users/route.ts` with a `GET` handler
  - Verify caller authentication via `(await createServerClient()).auth.getUser()`; return `{ error: 'Unauthorized' }` with status 401 if no user — this 401 is independent of middleware, which only protects page routes
  - Use `createAdminClient().auth.admin.listUsers({ page: 1, perPage: 1000 })` to list all registered users; return 500 on error
  - Map response to `{ id: string, email: string }[]` — strip all other fields from `auth.users`
  - Write integration tests: returns 401 with no session; returns array of `{ id, email }` objects with a valid session
  - Observable: both integration tests pass; no sensitive auth fields appear in the response
  - _Requirements: 6.1, 7.1_
  - _Boundary: API users route_

- [ ] 4.2 (P) Update GET /api/tasks and POST /api/tasks for authentication
  - Update `app/api/tasks/route.ts` to use `createServerClient()` instead of the admin client for all queries, enabling RLS enforcement
  - Both handlers: call `getUser()` and return 401 if no session — API routes enforce 401 independently from middleware page redirects
  - `GET /api/tasks`: remove any explicit user filtering; RLS SELECT policy automatically returns only visible tasks
  - `POST /api/tasks`: extract `user.id` from the session and set `created_by = user.id` server-side (never trust this from the request body); accept optional `assigned_to: string | null` in the request body; validate `assigned_to` is a non-empty string or null if provided
  - Update tests: GET returns 401 with no session; GET returns RLS-filtered tasks for authenticated user; POST returns 401 with no session; POST creates task with `created_by` from session; POST with `assigned_to` includes it in the insert; all existing Sprint 1 test cases continue to pass
  - Observable: all updated and new test cases pass; `created_by` is set on inserted tasks
  - _Requirements: 4.3, 5.1, 5.2, 5.3, 5.4, 6.2, 6.3, 6.4_
  - _Boundary: API tasks route_

- [ ] 4.3 (P) Update PATCH /api/tasks/[id] for authentication and assigned_to support
  - Update `app/api/tasks/[id]/route.ts` to use `createServerClient()`
  - Add auth check: return 401 if no session — independent from middleware
  - Extend accepted body to a discriminated union: `{ status: 'done' } | { assigned_to: string | null }`; detect which branch by checking which field is present; reject a body containing neither or both
  - RLS UPDATE policy means a task not visible to the caller returns PGRST116 → map to 404 (no existence leak)
  - Update tests: returns 401 with no session; updates `assigned_to` to a UUID; updates `assigned_to` to null; returns 404 for tasks not visible to the caller; `{ status: 'done' }` still works (backward compatibility)
  - Observable: all updated and new test cases pass; Sprint 1 `{ status: 'done' }` flow is unbroken
  - _Requirements: 4.3, 7.2, 7.3, 7.5_
  - _Boundary: API tasks/[id] route_

---

- [ ] 5. Core — Task component auth extensions

- [ ] 5.1 (P) Extend CreateTaskForm with optional assignee dropdown
  - Add `users: User[]` prop to `CreateTaskForm`; render an optional `<select>` with a default "Unassigned" option and one `<option>` per user (value = user UUID)
  - Include `assigned_to` in the POST body when a user is selected; omit it when "Unassigned" is selected
  - Update `components/CreateTaskForm.test.tsx`: renders assignee dropdown when `users` is non-empty; includes `assigned_to` in POST body when a user is selected; omits `assigned_to` when Unassigned is selected; existing validation and submission tests continue to pass
  - Observable: rendering with a non-empty users array shows the assignee select element; all updated tests pass
  - _Requirements: 6.1, 6.2_
  - _Boundary: CreateTaskForm component_

- [ ] 5.2 (P) Extend TaskItem with assignee display and reassignment control
  - Add `users: User[]` and `onReassign?: (id: string, assignedTo: string | null) => void` props to `TaskItem`
  - Display the assignee's email next to the task title when `task.assigned_to` is set; display "Unassigned" when it is null
  - Add a reassign `<select>` pre-filled with the current assignee (or "Unassigned"); on change, call `PATCH /api/tasks/[id]` with `{ assigned_to: selectedValue | null }` then call `onReassign`
  - On PATCH error: display an error message and leave the current assignment unchanged
  - Update `components/TaskItem.test.tsx`: shows assignee email when `assigned_to` is set; shows "Unassigned" when null; selecting a new assignee triggers PATCH with correct body; error message is shown and assignment unchanged on 500 response; `onReassign` is called on success
  - Observable: all updated TaskItem tests pass; selecting "Unassigned" sends `{ assigned_to: null }` in the PATCH body
  - _Requirements: 5.5, 7.1, 7.2, 7.3, 7.5_
  - _Boundary: TaskItem component_

- [ ] 5.3 Extend TaskList to fetch users and wire components
  - Add `users: User[]` state to `TaskList`; fetch `GET /api/users` in parallel with `GET /api/tasks` on mount
  - Pass `users` as a prop to both `CreateTaskForm` and each `TaskItem`
  - Wire `onReassign` callback on `TaskItem` to re-fetch the task list after a successful reassignment, so tasks that are no longer visible to the signed-in user disappear immediately
  - Observable: users array is passed down to child components; after a reassignment the task list re-fetches automatically
  - _Requirements: 5.1, 5.2, 7.4_
  - _Depends: 5.1, 5.2, 4.1_

---

- [ ] 6. Integration — Layout and page wiring

- [ ] 6.1 Wire AppHeader into root layout with server-side session
  - Update `app/layout.tsx` to use `createServerClient()` to read the signed-in user server-side
  - Render `AppHeader` with `userEmail` when a session exists; skip AppHeader rendering on the `/login` route
  - Observable: authenticated users see the header with their email and sign-out button on all pages; the login page shows no header
  - _Requirements: 3.2, 3.4_
  - _Depends: 3.3_

- [ ] 6.2 Verify root page works correctly under auth
  - Confirm `app/page.tsx` serves authenticated users (middleware handles redirect; no auth logic needed in the page component itself)
  - Verify `TaskList` is rendered correctly and receives no server-side user prop — it fetches its own data
  - Run the full test suite (`npm test`) and confirm all Sprint 1 and Sprint 2 tests pass
  - Observable: `npm test` exits with all tests passing; authenticated users see the task view; unauthenticated users are redirected to login

---

- [ ] 7. Validation — E2E tests covering all auth and assignment scenarios

- [ ] 7.1 Write E2E tests for all five user flows
  - **Registration flow**: a new user registers with email + password → automatic sign-in → task view renders; an unauthenticated back-navigation shows the login page
  - **Sign-in and sign-out flow**: correct credentials → task view; wrong password → error message visible; sign-out → redirect to login; session cleared (back button shows login, not task view)
  - **Task assignment flow**: create a task with an assignee selected → task is visible in the creator's session; simulate assignee session (or test via API) → task is also returned for the assignee
  - **Task reassignment flow**: reassign a task to a different member → task is removed from the previous assignee's visible task list; task appears for the new assignee
  - **Legacy task visibility**: seed at least one task with `created_by = NULL` directly via the test database or admin client → verify it appears in the task list for any signed-in user regardless of who created it (covers Req 5.4)
  - Observable: all five E2E scenarios produce passing test assertions; the legacy-task case explicitly seeds and verifies a null-creator row
  - _Requirements: 1.1, 1.2, 2.1, 2.2, 3.2, 3.3, 4.1, 4.2, 5.1, 5.2, 5.3, 5.4, 6.3, 7.2, 7.3, 7.4_
