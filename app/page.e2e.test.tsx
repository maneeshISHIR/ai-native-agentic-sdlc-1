import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, test, expect, vi, afterEach, beforeEach } from 'vitest'
import Home from './page'
import type { Task } from '@/lib/database.types'

// ---------------------------------------------------------------------------
// Shared fixtures
// ---------------------------------------------------------------------------

const todoTask: Task = {
  id: 'task-todo-1',
  title: 'Write unit tests',
  description: 'Cover the happy path and edge cases',
  status: 'todo',
  created_at: '2026-05-08T10:00:00Z',
  created_by: null,
  assigned_to: null,
  updated_at: '2026-05-08T10:00:00Z',
}

const doneTask: Task = {
  id: 'task-done-1',
  title: 'Set up project',
  description: null,
  status: 'done',
  created_at: '2026-05-07T09:00:00Z',
  created_by: null,
  assigned_to: null,
  updated_at: '2026-05-07T09:00:00Z',
}

function makeResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

// ---------------------------------------------------------------------------
// E2E flows
// ---------------------------------------------------------------------------

describe('E2E flows — full page integration', () => {
  beforeEach(() => {
    // Default no-op spy so vi.mocked works; individual tests override as needed
    vi.spyOn(global, 'fetch')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  // -------------------------------------------------------------------------
  // Flow 1 — Create task
  // -------------------------------------------------------------------------
  describe('Flow 1 — Create task', () => {
    test('new task card appears in Todo section without page reload and form inputs are cleared', async () => {
      // Fetch call sequence:
      //   1. GET /api/tasks (initial mount) → []
      //   2. POST /api/tasks (form submit) → 201 todoTask
      //   3. GET /api/tasks (re-fetch after creation) → [todoTask]
      vi.mocked(global.fetch)
        .mockResolvedValueOnce(makeResponse([]))                     // 1 initial GET
        .mockResolvedValueOnce(makeResponse(todoTask, 201))          // 2 POST
        .mockResolvedValueOnce(makeResponse([todoTask]))             // 3 re-fetch GET

      render(<Home />)

      // Wait for the initial empty state to settle (no tasks yet)
      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /todo/i })).toBeInTheDocument()
      })

      const user = userEvent.setup()
      await user.type(screen.getByLabelText(/title/i), 'Write unit tests')
      await user.type(screen.getByLabelText(/description/i), 'Cover the happy path and edge cases')
      await user.click(screen.getByRole('button', { name: /create task/i }))

      // Assert: task card appears in Todo section
      await waitFor(() => {
        expect(screen.getByText('Write unit tests')).toBeInTheDocument()
      })

      // Assert: task card is within the Todo section (h2 "Todo" → parent section)
      const todoHeading = screen.getByRole('heading', { name: /todo/i })
      const todoSection = todoHeading.closest('section')
      expect(todoSection).not.toBeNull()
      expect(within(todoSection!).getByText('Write unit tests')).toBeInTheDocument()

      // Assert: form inputs are cleared
      await waitFor(() => {
        expect(screen.getByLabelText(/title/i)).toHaveValue('')
        expect(screen.getByLabelText(/description/i)).toHaveValue('')
      })
    })
  })

  // -------------------------------------------------------------------------
  // Flow 2 — Complete task
  // -------------------------------------------------------------------------
  describe('Flow 2 — Complete task', () => {
    test('clicking complete moves task from Todo to Done and Done shows no empty state', async () => {
      // Fetch call sequence:
      //   1. GET /api/tasks (initial mount) → [todoTask]
      //   2. PATCH /api/tasks/{id} (complete button) → 200 doneTask
      //   3. GET /api/tasks (re-fetch after complete) → [doneTask]
      const completedTask: Task = { ...todoTask, status: 'done' }

      vi.mocked(global.fetch)
        .mockResolvedValueOnce(makeResponse([todoTask]))             // 1 initial GET
        .mockResolvedValueOnce(makeResponse(completedTask, 200))    // 2 PATCH
        .mockResolvedValueOnce(makeResponse([completedTask]))       // 3 re-fetch GET

      render(<Home />)

      // Wait for the todo task to appear with complete button
      await waitFor(() => {
        expect(screen.getByText('Write unit tests')).toBeInTheDocument()
      })
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /complete/i })).toBeInTheDocument()
      })

      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: /complete/i }))

      // Assert: task appears in Done section
      await waitFor(() => {
        expect(screen.getByText('Write unit tests')).toBeInTheDocument()
      })

      // Assert: Done section no longer shows empty state message
      await waitFor(() => {
        const doneHeading = screen.getByRole('heading', { name: /done/i })
        // The Done section should not show "No tasks" empty state
        const doneSection = doneHeading.closest('section')
        expect(doneSection).not.toBeNull()
        expect(within(doneSection!).queryByText(/no tasks/i)).not.toBeInTheDocument()
      })
    })
  })

  // -------------------------------------------------------------------------
  // Flow 3 — Empty title validation
  // -------------------------------------------------------------------------
  describe('Flow 3 — Empty title validation', () => {
    test('submitting with blank title shows validation error and does not POST', async () => {
      const fetchSpy = vi.mocked(global.fetch)
        .mockResolvedValueOnce(makeResponse([]))                     // 1 initial GET

      render(<Home />)

      // Wait for initial load to settle
      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /todo/i })).toBeInTheDocument()
      })

      const user = userEvent.setup()
      // Submit with completely empty title (do not type anything)
      await user.click(screen.getByRole('button', { name: /create task/i }))

      // Assert: validation error message is visible
      expect(screen.getByRole('alert')).toBeInTheDocument()
      expect(screen.getByRole('alert')).toHaveTextContent(/title is required/i)

      // Assert: POST was never called — only the initial GET was called
      expect(fetchSpy).toHaveBeenCalledTimes(1)
      expect(fetchSpy).not.toHaveBeenCalledWith(
        '/api/tasks',
        expect.objectContaining({ method: 'POST' })
      )
    })

    test('submitting with whitespace-only title shows validation error and does not POST', async () => {
      const fetchSpy = vi.mocked(global.fetch)
        .mockResolvedValueOnce(makeResponse([]))                     // initial GET

      render(<Home />)

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /todo/i })).toBeInTheDocument()
      })

      const user = userEvent.setup()
      await user.type(screen.getByLabelText(/title/i), '   ')
      await user.click(screen.getByRole('button', { name: /create task/i }))

      expect(screen.getByRole('alert')).toBeInTheDocument()
      // Only the initial GET — no POST
      expect(fetchSpy).toHaveBeenCalledTimes(1)
    })
  })

  // -------------------------------------------------------------------------
  // Flow 4 — Persistence across reload
  // -------------------------------------------------------------------------
  describe('Flow 4 — Persistence across reload', () => {
    test('task appears in Todo section after simulated page reload (fetch returns persisted data)', async () => {
      // Simulates: a task was created in a previous session, the page is hard-reloaded,
      // and GET /api/tasks returns the persisted task from the database.
      vi.mocked(global.fetch)
        .mockResolvedValueOnce(makeResponse([todoTask]))             // GET on load

      render(<Home />)

      // Assert: the previously-created task is visible in the Todo section
      await waitFor(() => {
        expect(screen.getByText('Write unit tests')).toBeInTheDocument()
      })

      // Assert: it has a complete button (it's in Todo)
      expect(screen.getByRole('button', { name: /complete/i })).toBeInTheDocument()

      // Assert: Todo section heading is present
      expect(screen.getByRole('heading', { name: /todo/i })).toBeInTheDocument()
    })
  })

  // -------------------------------------------------------------------------
  // Flow 5 — No undo (done tasks have no complete button)
  // -------------------------------------------------------------------------
  describe('Flow 5 — No undo', () => {
    test('tasks in the Done section have no complete button', async () => {
      vi.mocked(global.fetch)
        .mockResolvedValueOnce(makeResponse([doneTask]))             // GET returns done task

      render(<Home />)

      // Wait for the done task to appear
      await waitFor(() => {
        expect(screen.getByText('Set up project')).toBeInTheDocument()
      })

      // Assert: no complete button is rendered anywhere
      expect(screen.queryByRole('button', { name: /complete/i })).not.toBeInTheDocument()

      // Assert: task is in the Done section
      const doneHeading = screen.getByRole('heading', { name: /done/i })
      const doneSection = doneHeading.closest('section')
      expect(doneSection).not.toBeNull()
      expect(within(doneSection!).getByText('Set up project')).toBeInTheDocument()
    })
  })

  // -------------------------------------------------------------------------
  // Flow 6 — Empty state
  // -------------------------------------------------------------------------
  describe('Flow 6 — Empty state', () => {
    test('both Todo and Done sections display empty state messages when no tasks exist', async () => {
      vi.mocked(global.fetch)
        .mockResolvedValueOnce(makeResponse([]))                     // GET returns empty list

      render(<Home />)

      // Wait for sections to render
      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /todo/i })).toBeInTheDocument()
        expect(screen.getByRole('heading', { name: /done/i })).toBeInTheDocument()
      })

      // Assert: both sections show their empty state messages
      const todoHeading = screen.getByRole('heading', { name: /todo/i })
      const todoSection = todoHeading.closest('section')
      expect(todoSection).not.toBeNull()
      expect(within(todoSection!).getByText(/no tasks/i)).toBeInTheDocument()

      const doneHeading = screen.getByRole('heading', { name: /done/i })
      const doneSection = doneHeading.closest('section')
      expect(doneSection).not.toBeNull()
      expect(within(doneSection!).getByText(/no tasks/i)).toBeInTheDocument()
    })
  })
})
