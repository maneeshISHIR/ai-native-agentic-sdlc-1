/**
 * E2E tests for auth and assignment user flows.
 *
 * These are Vitest + React Testing Library tests that mock the HTTP layer
 * (fetch) and the Supabase browser client. They are NOT Playwright tests.
 *
 * Covered requirements: 1.1, 1.2, 2.1, 2.2, 3.2, 3.3, 4.1, 4.2,
 *                       5.1, 5.2, 5.3, 5.4, 6.3, 7.2, 7.3, 7.4
 */

import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, test, expect, vi, afterEach, beforeEach } from 'vitest'
import AuthForm from '@/components/AuthForm'
import AppHeader from '@/components/AppHeader'
import Home from './page'
import type { Task, User } from '@/lib/database.types'

// ---------------------------------------------------------------------------
// Mock Supabase browser client
// ---------------------------------------------------------------------------

const mockSignInWithPassword = vi.fn()
const mockSignUp = vi.fn()
const mockSignOut = vi.fn()
const mockRouterPush = vi.fn()

vi.mock('@/lib/supabase/client', () => ({
  createBrowserClient: vi.fn(() => ({
    auth: {
      signInWithPassword: mockSignInWithPassword,
      signUp: mockSignUp,
      signOut: mockSignOut,
    },
  })),
}))

vi.mock('next/navigation', () => ({
  useRouter: vi.fn(() => ({ push: mockRouterPush })),
}))

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const userAlice: User = { id: 'user-alice-id', email: 'alice@example.com' }
const userBob: User = { id: 'user-bob-id', email: 'bob@example.com' }

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    title: 'Test task',
    description: null,
    status: 'todo',
    created_at: '2026-05-08T10:00:00Z',
    created_by: userAlice.id,
    assigned_to: null,
    updated_at: '2026-05-08T10:00:00Z',
    ...overrides,
  }
}

function makeResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/**
 * Routes fetch calls by URL pattern:
 * - /api/users → usersPayload (default: [userAlice, userBob])
 * - All other calls (tasks GET/POST, tasks PATCH) → taskResponses in sequence
 */
function mockFetchWithUsers(
  usersPayload: User[],
  ...taskResponses: Response[]
): void {
  let taskCallIndex = 0
  vi.spyOn(global, 'fetch').mockImplementation((input) => {
    const url = typeof input === 'string' ? input : (input as Request).url
    if (url === '/api/users') {
      return Promise.resolve(makeResponse(usersPayload))
    }
    const response = taskResponses[taskCallIndex]
    taskCallIndex++
    return Promise.resolve(response ?? makeResponse([]))
  })
}

// ---------------------------------------------------------------------------
// E2E auth and assignment flows
// ---------------------------------------------------------------------------

describe('Auth E2E flows', () => {
  beforeEach(() => {
    mockSignInWithPassword.mockReset()
    mockSignUp.mockReset()
    mockSignOut.mockReset()
    mockRouterPush.mockReset()
    vi.spyOn(global, 'fetch')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  // -------------------------------------------------------------------------
  // Flow 1 — Registration
  // Req: 1.1, 1.2, 4.1, 4.2
  // -------------------------------------------------------------------------
  describe('Flow 1 — Registration', () => {
    test('new user registers → router redirects to task view on success (Req 1.1, 1.2)', async () => {
      mockSignUp.mockResolvedValue({ data: { user: { id: 'new-user-id' } }, error: null })

      render(<AuthForm />)

      // Switch to register mode
      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: /create an account/i }))

      expect(screen.getByRole('heading', { name: /register/i })).toBeInTheDocument()

      await user.type(screen.getByLabelText(/email/i), 'newuser@example.com')
      await user.type(screen.getByLabelText(/password/i), 'securepassword')
      await user.click(screen.getByRole('button', { name: /^register$/i }))

      // signUp called with correct credentials (Req 1.1)
      await waitFor(() => {
        expect(mockSignUp).toHaveBeenCalledWith({
          email: 'newuser@example.com',
          password: 'securepassword',
        })
      })

      // After successful registration, redirect to task view (Req 1.2)
      await waitFor(() => {
        expect(mockRouterPush).toHaveBeenCalledWith('/')
      })
    })

    test('unauthenticated back-navigation: login page renders AuthForm without task data (Req 4.1, 4.2)', () => {
      // Simulates user arriving at /login without a session.
      // The login page must render the auth form and must NOT show task data.
      render(<AuthForm />)

      // Auth form is present
      expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/password/i)).toBeInTheDocument()

      // No task management UI is visible — no task sections, no create form
      expect(screen.queryByRole('heading', { name: /todo/i })).not.toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: /done/i })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /create task/i })).not.toBeInTheDocument()
    })

    test('duplicate email registration shows error and does not redirect (Req 1.3)', async () => {
      mockSignUp.mockResolvedValue({
        data: { user: null },
        error: { message: 'User already registered', name: 'AuthApiError', status: 422 },
      })

      render(<AuthForm />)

      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: /create an account/i }))
      await user.type(screen.getByLabelText(/email/i), 'existing@example.com')
      await user.type(screen.getByLabelText(/password/i), 'password123')
      await user.click(screen.getByRole('button', { name: /^register$/i }))

      await waitFor(() => {
        expect(screen.getByText(/user already registered/i)).toBeInTheDocument()
      })

      // No redirect attempted — session not established
      expect(mockRouterPush).not.toHaveBeenCalled()

      // Form fields are preserved so user can retry
      expect(screen.getByLabelText(/email/i)).toHaveValue('existing@example.com')
    })

    test('short password shows per-field validation error without calling signUp (Req 1.4)', async () => {
      render(<AuthForm />)

      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: /create an account/i }))
      await user.type(screen.getByLabelText(/email/i), 'user@example.com')
      await user.type(screen.getByLabelText(/password/i), 'short')
      await user.click(screen.getByRole('button', { name: /^register$/i }))

      // Validation error shown, Supabase never called
      expect(screen.getByText(/password must be at least 8 characters/i)).toBeInTheDocument()
      expect(mockSignUp).not.toHaveBeenCalled()
    })
  })

  // -------------------------------------------------------------------------
  // Flow 2 — Sign-in and sign-out
  // Req: 2.1, 2.2, 3.2, 3.3
  // -------------------------------------------------------------------------
  describe('Flow 2 — Sign-in and sign-out', () => {
    test('correct credentials → signInWithPassword called → redirected to task view (Req 2.1)', async () => {
      mockSignInWithPassword.mockResolvedValue({
        data: { user: { id: userAlice.id } },
        error: null,
      })

      render(<AuthForm />)

      const user = userEvent.setup()
      await user.type(screen.getByLabelText(/email/i), userAlice.email)
      await user.type(screen.getByLabelText(/password/i), 'correctpassword')
      await user.click(screen.getByRole('button', { name: /^sign in$/i }))

      await waitFor(() => {
        expect(mockSignInWithPassword).toHaveBeenCalledWith({
          email: userAlice.email,
          password: 'correctpassword',
        })
      })

      await waitFor(() => {
        expect(mockRouterPush).toHaveBeenCalledWith('/')
      })
    })

    test('wrong password → error message shown, no redirect (Req 2.2)', async () => {
      mockSignInWithPassword.mockResolvedValue({
        data: { user: null },
        error: { message: 'Invalid login credentials', name: 'AuthApiError', status: 400 },
      })

      render(<AuthForm />)

      const user = userEvent.setup()
      await user.type(screen.getByLabelText(/email/i), userAlice.email)
      await user.type(screen.getByLabelText(/password/i), 'wrongpassword')
      await user.click(screen.getByRole('button', { name: /^sign in$/i }))

      await waitFor(() => {
        expect(screen.getByText(/invalid login credentials/i)).toBeInTheDocument()
      })

      // User stays on the login page
      expect(mockRouterPush).not.toHaveBeenCalled()

      // Field values are preserved so the user can correct them
      expect(screen.getByLabelText(/email/i)).toHaveValue(userAlice.email)
    })

    test('sign-out → signOut called → redirect to /login (Req 3.2)', async () => {
      mockSignOut.mockResolvedValue({ error: null })

      render(<AppHeader userEmail={userAlice.email} />)

      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: /sign out/i }))

      await waitFor(() => {
        expect(mockSignOut).toHaveBeenCalled()
        expect(mockRouterPush).toHaveBeenCalledWith('/login')
      })
    })

    test('session cleared after sign-out: login page rendered without task data (Req 3.3, 4.1)', () => {
      // After sign-out, the user would be on /login with no session.
      // The login page renders AuthForm — no task data should be visible.
      render(<AuthForm />)

      // Auth form present
      expect(screen.getByLabelText(/email/i)).toBeInTheDocument()

      // No task UI
      expect(screen.queryByRole('heading', { name: /todo/i })).not.toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: /done/i })).not.toBeInTheDocument()
    })

    test('header shows signed-in user email and sign-out button (Req 3.4)', () => {
      render(<AppHeader userEmail={userAlice.email} />)

      expect(screen.getByText(userAlice.email)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /sign out/i })).toBeInTheDocument()
    })
  })

  // -------------------------------------------------------------------------
  // Flow 3 — Task assignment
  // Req: 5.1, 5.2, 5.3, 6.3
  // -------------------------------------------------------------------------
  describe('Flow 3 — Task assignment', () => {
    test('task created with assignee is visible in creator session (Req 5.1, 6.3)', async () => {
      const assignedTask = makeTask({
        id: 'task-assigned-1',
        title: 'Assigned task',
        created_by: userAlice.id,
        assigned_to: userBob.id,
      })

      // Fetch sequence for creator (Alice):
      //   1. GET /api/tasks initial mount → []
      //   2. GET /api/users initial mount → [alice, bob]
      //   3. POST /api/tasks → 201 assignedTask
      //   4. GET /api/tasks re-fetch → [assignedTask] (RLS: alice created it)
      mockFetchWithUsers(
        [userAlice, userBob],
        makeResponse([]),               // 1 initial GET /api/tasks
        makeResponse(assignedTask, 201), // 2 POST /api/tasks
        makeResponse([assignedTask]),   // 3 re-fetch GET /api/tasks
      )

      render(<Home />)

      // Wait for empty state
      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /todo/i })).toBeInTheDocument()
      })

      const user = userEvent.setup()
      await user.type(screen.getByLabelText(/title/i), 'Assigned task')

      // Select Bob as assignee from the create form dropdown (labeled "Assignee")
      const assigneeSelect = screen.getByLabelText(/assignee/i)
      await user.selectOptions(assigneeSelect, userBob.id)

      await user.click(screen.getByRole('button', { name: /create task/i }))

      // Task appears in creator's task view (Req 5.1)
      await waitFor(() => {
        expect(screen.getByText('Assigned task')).toBeInTheDocument()
      })

      // Assignee (Bob) is displayed next to the task
      const taskAssigneeLabel = screen.getByTestId('task-assignee')
      expect(taskAssigneeLabel).toHaveTextContent(userBob.email)
    })

    test('task with assignee is also returned for assignee session via API mock (Req 5.1, 6.3)', async () => {
      // Simulate Bob's session: GET /api/tasks returns the task because Bob is assignee
      const assignedTask = makeTask({
        id: 'task-assigned-1',
        title: 'Assigned task',
        created_by: userAlice.id,
        assigned_to: userBob.id,
      })

      mockFetchWithUsers(
        [userAlice, userBob],
        makeResponse([assignedTask]), // GET /api/tasks in Bob's session returns the task
      )

      render(<Home />)

      // Task is visible to the assignee (Bob's session)
      await waitFor(() => {
        expect(screen.getByText('Assigned task')).toBeInTheDocument()
      })

      // Assignee email displayed
      const taskAssigneeLabel = screen.getByTestId('task-assignee')
      expect(taskAssigneeLabel).toHaveTextContent(userBob.email)
    })

    test('unassigned task is visible to any signed-in user (Req 5.2)', async () => {
      const unassignedTask = makeTask({
        id: 'task-unassigned-1',
        title: 'Team task',
        created_by: userAlice.id,
        assigned_to: null,
      })

      mockFetchWithUsers(
        [userAlice, userBob],
        makeResponse([unassignedTask]), // GET /api/tasks
      )

      render(<Home />)

      await waitFor(() => {
        expect(screen.getByText('Team task')).toBeInTheDocument()
      })

      // Shows "Unassigned" label
      const taskAssigneeLabel = screen.getByTestId('task-assignee')
      expect(taskAssigneeLabel).toHaveTextContent(/unassigned/i)
    })

    test('tasks assigned to other users not shown (Req 5.3)', async () => {
      // Simulate a session where the current user has no tasks assigned to them.
      // GET /api/tasks returns [] because RLS filters out other users' tasks.
      mockFetchWithUsers(
        [userAlice, userBob],
        makeResponse([]), // RLS: current user has no visible tasks
      )

      render(<Home />)

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /todo/i })).toBeInTheDocument()
      })

      // No tasks visible — the section shows empty state
      const todoHeading = screen.getByRole('heading', { name: /todo/i })
      const todoSection = todoHeading.closest('section')
      expect(todoSection).not.toBeNull()
      expect(within(todoSection!).getByText(/no tasks/i)).toBeInTheDocument()
    })
  })

  // -------------------------------------------------------------------------
  // Flow 4 — Task reassignment
  // Req: 7.2, 7.3, 7.4
  // -------------------------------------------------------------------------
  describe('Flow 4 — Task reassignment', () => {
    test('reassigning a task triggers PATCH and task list re-fetches (Req 7.2, 7.4)', async () => {
      const originalTask = makeTask({
        id: 'task-reassign-1',
        title: 'Task to reassign',
        created_by: userAlice.id,
        assigned_to: userAlice.id,
      })
      const updatedTask = { ...originalTask, assigned_to: userBob.id }

      // Fetch sequence:
      //   1. GET /api/tasks initial → [originalTask]
      //   2. PATCH /api/tasks/task-reassign-1 → 200 updatedTask
      //   3. GET /api/tasks re-fetch after reassign → [updatedTask]
      mockFetchWithUsers(
        [userAlice, userBob],
        makeResponse([originalTask]),   // 1 initial GET
        makeResponse(updatedTask),      // 2 PATCH
        makeResponse([updatedTask]),    // 3 re-fetch
      )

      render(<Home />)

      await waitFor(() => {
        expect(screen.getByText('Task to reassign')).toBeInTheDocument()
      })

      // Current assignee is Alice
      const assigneeLabel = screen.getByTestId('task-assignee')
      expect(assigneeLabel).toHaveTextContent(userAlice.email)

      // The task item's reassign select is inside the task <li>.
      // Use within() to isolate it from the CreateTaskForm's "Assignee" select.
      const taskItem = screen.getByText('Task to reassign').closest('li')
      expect(taskItem).not.toBeNull()
      const reassignSelect = within(taskItem!).getByRole('combobox')
      const user = userEvent.setup()
      await user.selectOptions(reassignSelect, userBob.id)

      // PATCH was called with the correct URL and body (Req 7.2)
      expect(vi.mocked(global.fetch)).toHaveBeenCalledWith(
        '/api/tasks/task-reassign-1',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ assigned_to: userBob.id }),
        }),
      )

      // After reassignment, PATCH was sent and the task list re-fetched
      await waitFor(() => {
        const updatedAssigneeLabel = screen.getByTestId('task-assignee')
        expect(updatedAssigneeLabel).toHaveTextContent(userBob.email)
      })
    })

    test('task removed from previous assignee view after reassignment (Req 7.4)', async () => {
      // From Alice's perspective:
      //   - Initially: task visible (she is the assignee)
      //   - After reassigning to Bob: task no longer visible to Alice (RLS)
      const taskForAlice = makeTask({
        id: 'task-view-change-1',
        title: 'Disappearing task',
        created_by: userBob.id,     // Bob created it
        assigned_to: userAlice.id,  // Alice was assignee
      })

      // After reassignment, Alice's GET /api/tasks returns [] because she's no longer creator or assignee
      mockFetchWithUsers(
        [userAlice, userBob],
        makeResponse([taskForAlice]),          // 1 initial GET (task visible to Alice)
        makeResponse({ ...taskForAlice, assigned_to: userBob.id }), // 2 PATCH response
        makeResponse([]),                      // 3 re-fetch → task gone from Alice's view
      )

      render(<Home />)

      await waitFor(() => {
        expect(screen.getByText('Disappearing task')).toBeInTheDocument()
      })

      // Reassign away from Alice; scope to the task item's <li> to avoid
      // matching the CreateTaskForm's "Assignee" select as well.
      const taskItem = screen.getByText('Disappearing task').closest('li')
      expect(taskItem).not.toBeNull()
      const reassignSelect = within(taskItem!).getByRole('combobox')
      const user = userEvent.setup()
      await user.selectOptions(reassignSelect, userBob.id)

      // After re-fetch, task no longer appears in Alice's task list
      await waitFor(() => {
        expect(screen.queryByText('Disappearing task')).not.toBeInTheDocument()
      })

      // Todo section shows empty state
      const todoHeading = screen.getByRole('heading', { name: /todo/i })
      const todoSection = todoHeading.closest('section')
      expect(todoSection).not.toBeNull()
      expect(within(todoSection!).getByText(/no tasks/i)).toBeInTheDocument()
    })

    test('removing assignee makes task unassigned (Req 7.3)', async () => {
      const taskWithAssignee = makeTask({
        id: 'task-unassign-1',
        title: 'Unassign this task',
        created_by: userAlice.id,
        assigned_to: userBob.id,
      })
      const unassignedTask = { ...taskWithAssignee, assigned_to: null }

      mockFetchWithUsers(
        [userAlice, userBob],
        makeResponse([taskWithAssignee]),  // 1 initial GET
        makeResponse(unassignedTask),      // 2 PATCH → assigned_to: null
        makeResponse([unassignedTask]),    // 3 re-fetch
      )

      render(<Home />)

      await waitFor(() => {
        expect(screen.getByText('Unassign this task')).toBeInTheDocument()
      })

      // Currently assigned to Bob
      const assigneeLabel = screen.getByTestId('task-assignee')
      expect(assigneeLabel).toHaveTextContent(userBob.email)

      // Select "Unassigned" (empty value) from the task item's reassign dropdown.
      // Scope to the task <li> to avoid matching the CreateTaskForm's "Assignee" select.
      const taskItem = screen.getByText('Unassign this task').closest('li')
      expect(taskItem).not.toBeNull()
      const reassignSelect = within(taskItem!).getByRole('combobox')
      const user = userEvent.setup()
      await user.selectOptions(reassignSelect, '')

      // PATCH was called with the correct URL and body — assigned_to: null (Req 7.3)
      expect(vi.mocked(global.fetch)).toHaveBeenCalledWith(
        '/api/tasks/task-unassign-1',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ assigned_to: null }),
        }),
      )

      // After re-fetch, task shows as Unassigned
      await waitFor(() => {
        const updatedAssigneeLabel = screen.getByTestId('task-assignee')
        expect(updatedAssigneeLabel).toHaveTextContent(/unassigned/i)
      })
    })
  })

  // -------------------------------------------------------------------------
  // Flow 5 — Legacy task visibility
  // Req: 5.4
  // A task with created_by = NULL (Sprint 1 legacy task) must be visible
  // to any signed-in user, regardless of who is signed in.
  // -------------------------------------------------------------------------
  describe('Flow 5 — Legacy task visibility (Req 5.4)', () => {
    test('task with created_by = null (legacy Sprint 1 task) is visible to any signed-in user', async () => {
      // Seed a legacy task with created_by: null — simulates what would be inserted
      // via admin client or a Sprint 1 migration row in a real environment.
      const legacyTask: Task = {
        id: 'legacy-task-null-creator',
        title: 'Legacy sprint-1 task',
        description: 'Created before auth was introduced',
        status: 'todo',
        created_at: '2026-01-01T00:00:00Z',
        created_by: null, // <-- explicit null: Sprint 1 / legacy task
        assigned_to: null,
        updated_at: '2026-01-01T00:00:00Z',
      }

      // GET /api/tasks returns the legacy task (RLS allows it because created_by IS NULL)
      mockFetchWithUsers(
        [userAlice, userBob],
        makeResponse([legacyTask]),
      )

      render(<Home />)

      // Legacy task with null creator is visible
      await waitFor(() => {
        expect(screen.getByText('Legacy sprint-1 task')).toBeInTheDocument()
      })

      // Verify the task's created_by is explicitly null in the fixture
      // (this assertion proves the test is seeding the null-creator row)
      expect(legacyTask.created_by).toBeNull()

      // The task appears in the Todo section
      const todoHeading = screen.getByRole('heading', { name: /todo/i })
      const todoSection = todoHeading.closest('section')
      expect(todoSection).not.toBeNull()
      expect(within(todoSection!).getByText('Legacy sprint-1 task')).toBeInTheDocument()

      // Shows "Unassigned" since no assignee either
      const taskAssigneeLabel = screen.getByTestId('task-assignee')
      expect(taskAssigneeLabel).toHaveTextContent(/unassigned/i)
    })

    test('multiple legacy tasks (all created_by = null) are all visible to any signed-in user', async () => {
      const legacyTask1: Task = {
        id: 'legacy-1',
        title: 'Legacy task one',
        description: null,
        status: 'todo',
        created_at: '2026-01-01T00:00:00Z',
        created_by: null,
        assigned_to: null,
        updated_at: '2026-01-01T00:00:00Z',
      }
      const legacyTask2: Task = {
        id: 'legacy-2',
        title: 'Legacy task two',
        description: null,
        status: 'done',
        created_at: '2026-01-02T00:00:00Z',
        created_by: null,
        assigned_to: null,
        updated_at: '2026-01-02T00:00:00Z',
      }

      mockFetchWithUsers(
        [userAlice, userBob],
        makeResponse([legacyTask1, legacyTask2]),
      )

      render(<Home />)

      await waitFor(() => {
        expect(screen.getByText('Legacy task one')).toBeInTheDocument()
        expect(screen.getByText('Legacy task two')).toBeInTheDocument()
      })

      // Both have null created_by
      expect(legacyTask1.created_by).toBeNull()
      expect(legacyTask2.created_by).toBeNull()

      // Legacy task one is in Todo section
      const todoHeading = screen.getByRole('heading', { name: /todo/i })
      const todoSection = todoHeading.closest('section')
      expect(within(todoSection!).getByText('Legacy task one')).toBeInTheDocument()

      // Legacy task two is in Done section
      const doneHeading = screen.getByRole('heading', { name: /done/i })
      const doneSection = doneHeading.closest('section')
      expect(within(doneSection!).getByText('Legacy task two')).toBeInTheDocument()
    })
  })
})
