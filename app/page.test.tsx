import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, test, expect, vi, afterEach, beforeEach } from 'vitest'
import Home from './page'
import type { Task } from '@/lib/database.types'

const todoTask: Task = {
  id: 'task-1',
  title: 'A todo task',
  description: null,
  status: 'todo',
  created_at: '2026-01-02T00:00:00Z',
  created_by: null,
  assigned_to: null,
  updated_at: '2026-01-02T00:00:00Z',
}

function makeJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status })
}

describe('Home page', () => {
  beforeEach(() => {
    // Default: all fetches return a fresh empty-list response
    // (must use mockImplementation, not mockResolvedValue, to avoid reusing
    // the same Response instance across parallel fetches — Response bodies can
    // only be consumed once)
    vi.spyOn(global, 'fetch').mockImplementation(() =>
      Promise.resolve(makeJsonResponse([]))
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('renders both components', () => {
    test('renders the Create Task form submit button', async () => {
      render(<Home />)

      // CreateTaskForm is rendered inside TaskList after data loads
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /create task/i })).toBeInTheDocument()
      })
    })

    test('renders the task list Todo section heading after data loads', async () => {
      render(<Home />)

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /todo/i })).toBeInTheDocument()
      })
    })

    test('renders the task list Done section heading after data loads', async () => {
      render(<Home />)

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /done/i })).toBeInTheDocument()
      })
    })
  })

  describe('no auth gate', () => {
    test('does not render a login button', async () => {
      render(<Home />)

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /todo/i })).toBeInTheDocument()
      })

      expect(screen.queryByRole('button', { name: /log ?in/i })).not.toBeInTheDocument()
    })

    test('does not render a sign-in prompt', async () => {
      render(<Home />)

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /todo/i })).toBeInTheDocument()
      })

      expect(screen.queryByText(/sign in/i)).not.toBeInTheDocument()
    })
  })

  describe('task creation triggers TaskList re-fetch', () => {
    test('task created via the form appears in the Todo section after re-fetch', async () => {
      // Fetch sequence:
      //   1. GET /api/tasks (initial mount) → []
      //   2. GET /api/users (initial mount) → []
      //   3. POST /api/tasks (form submit) → 201 todoTask
      //   4. GET /api/tasks (re-fetch after onTaskCreated) → [todoTask]
      //   5. GET /api/users (re-fetch) → []
      vi.mocked(global.fetch)
        .mockResolvedValueOnce(makeJsonResponse([]))        // GET /api/tasks (mount)
        .mockResolvedValueOnce(makeJsonResponse([]))        // GET /api/users (mount)
        .mockResolvedValueOnce(makeJsonResponse(todoTask, 201))  // POST /api/tasks
        .mockResolvedValueOnce(makeJsonResponse([todoTask])) // GET /api/tasks (re-fetch)
        .mockResolvedValueOnce(makeJsonResponse([]))        // GET /api/users (re-fetch)

      render(<Home />)

      // Wait for the initial fetch to settle (form + sections appear)
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /create task/i })).toBeInTheDocument()
      })

      // Type a title and submit the form
      const user = userEvent.setup()
      await user.type(screen.getByLabelText(/title/i), 'A todo task')
      await user.click(screen.getByRole('button', { name: /create task/i }))

      // The new task should appear in the Todo section after the re-fetch
      await waitFor(() => {
        expect(screen.getByText('A todo task')).toBeInTheDocument()
      })
    })
  })
})
