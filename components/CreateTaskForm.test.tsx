import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, test, expect, vi, afterEach } from 'vitest'
import type { User } from '@/lib/database.types'
import { CreateTaskForm } from './CreateTaskForm'

const mockUsers: User[] = [
  { id: 'user-uuid-1', email: 'alice@example.com' },
  { id: 'user-uuid-2', email: 'bob@example.com' },
]

describe('CreateTaskForm', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('rendering', () => {
    test('renders title input', () => {
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={[]} />)
      expect(screen.getByLabelText(/title/i)).toBeInTheDocument()
    })

    test('renders description input', () => {
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={[]} />)
      expect(screen.getByLabelText(/description/i)).toBeInTheDocument()
    })

    test('renders submit button', () => {
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={[]} />)
      expect(screen.getByRole('button', { name: /create task/i })).toBeInTheDocument()
    })

    test('does not render assignee dropdown when users is empty', () => {
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={[]} />)
      expect(screen.queryByLabelText(/assignee/i)).not.toBeInTheDocument()
    })

    test('renders assignee dropdown when users is non-empty', () => {
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={mockUsers} />)
      expect(screen.getByLabelText(/assignee/i)).toBeInTheDocument()
    })

    test('renders "Unassigned" as the default option in the assignee dropdown', () => {
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={mockUsers} />)
      expect(screen.getByRole('option', { name: /unassigned/i })).toBeInTheDocument()
    })

    test('renders one option per user in the assignee dropdown', () => {
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={mockUsers} />)
      expect(screen.getByRole('option', { name: 'alice@example.com' })).toBeInTheDocument()
      expect(screen.getByRole('option', { name: 'bob@example.com' })).toBeInTheDocument()
    })
  })

  describe('validation — empty title', () => {
    test('shows validation error when title is empty and fetch is not called', async () => {
      const fetchSpy = vi.spyOn(global, 'fetch')
      const user = userEvent.setup()
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={[]} />)

      await user.click(screen.getByRole('button', { name: /create task/i }))

      expect(screen.getByRole('alert')).toBeInTheDocument()
      expect(fetchSpy).not.toHaveBeenCalled()
    })

    test('shows validation error when title is whitespace-only and fetch is not called', async () => {
      const fetchSpy = vi.spyOn(global, 'fetch')
      const user = userEvent.setup()
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={[]} />)

      await user.type(screen.getByLabelText(/title/i), '   ')
      await user.click(screen.getByRole('button', { name: /create task/i }))

      expect(screen.getByRole('alert')).toBeInTheDocument()
      expect(fetchSpy).not.toHaveBeenCalled()
    })

    test('validation error contains descriptive text', async () => {
      const user = userEvent.setup()
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={[]} />)

      await user.click(screen.getByRole('button', { name: /create task/i }))

      expect(screen.getByRole('alert')).toHaveTextContent(/title is required/i)
    })
  })

  describe('successful submission', () => {
    test('clears title and description inputs after successful POST', async () => {
      vi.spyOn(global, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'new-task-id',
            title: 'New Task',
            description: 'A description',
            status: 'todo',
            created_at: '2026-01-01T00:00:00Z',
          }),
          { status: 201 }
        )
      )

      const user = userEvent.setup()
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={[]} />)

      await user.type(screen.getByLabelText(/title/i), 'New Task')
      await user.type(screen.getByLabelText(/description/i), 'A description')
      await user.click(screen.getByRole('button', { name: /create task/i }))

      await waitFor(() => {
        expect(screen.getByLabelText(/title/i)).toHaveValue('')
        expect(screen.getByLabelText(/description/i)).toHaveValue('')
      })
    })

    test('calls onTaskCreated callback after successful POST', async () => {
      vi.spyOn(global, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'new-task-id',
            title: 'New Task',
            description: null,
            status: 'todo',
            created_at: '2026-01-01T00:00:00Z',
          }),
          { status: 201 }
        )
      )

      const onTaskCreated = vi.fn()
      const user = userEvent.setup()
      render(<CreateTaskForm onTaskCreated={onTaskCreated} users={[]} />)

      await user.type(screen.getByLabelText(/title/i), 'New Task')
      await user.click(screen.getByRole('button', { name: /create task/i }))

      await waitFor(() => {
        expect(onTaskCreated).toHaveBeenCalledTimes(1)
      })
    })

    test('posts to /api/tasks with title and description', async () => {
      const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'new-task-id',
            title: 'My Task',
            description: 'My description',
            status: 'todo',
            created_at: '2026-01-01T00:00:00Z',
          }),
          { status: 201 }
        )
      )

      const user = userEvent.setup()
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={[]} />)

      await user.type(screen.getByLabelText(/title/i), 'My Task')
      await user.type(screen.getByLabelText(/description/i), 'My description')
      await user.click(screen.getByRole('button', { name: /create task/i }))

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/tasks',
          expect.objectContaining({
            method: 'POST',
            headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ title: 'My Task', description: 'My description' }),
          })
        )
      })
    })

    test('posts without description field when description is empty', async () => {
      const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'new-task-id',
            title: 'My Task',
            description: null,
            status: 'todo',
            created_at: '2026-01-01T00:00:00Z',
          }),
          { status: 201 }
        )
      )

      const user = userEvent.setup()
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={[]} />)

      await user.type(screen.getByLabelText(/title/i), 'My Task')
      await user.click(screen.getByRole('button', { name: /create task/i }))

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/tasks',
          expect.objectContaining({
            body: JSON.stringify({ title: 'My Task' }),
          })
        )
      })
    })

    test('includes assigned_to in POST body when a user is selected', async () => {
      const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'new-task-id',
            title: 'My Task',
            description: null,
            status: 'todo',
            created_at: '2026-01-01T00:00:00Z',
          }),
          { status: 201 }
        )
      )

      const user = userEvent.setup()
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={mockUsers} />)

      await user.type(screen.getByLabelText(/title/i), 'My Task')
      await user.selectOptions(screen.getByLabelText(/assignee/i), 'user-uuid-1')
      await user.click(screen.getByRole('button', { name: /create task/i }))

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/tasks',
          expect.objectContaining({
            body: JSON.stringify({ title: 'My Task', assigned_to: 'user-uuid-1' }),
          })
        )
      })
    })

    test('omits assigned_to from POST body when Unassigned is selected', async () => {
      const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'new-task-id',
            title: 'My Task',
            description: null,
            status: 'todo',
            created_at: '2026-01-01T00:00:00Z',
          }),
          { status: 201 }
        )
      )

      const user = userEvent.setup()
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={mockUsers} />)

      await user.type(screen.getByLabelText(/title/i), 'My Task')
      // Assignee select defaults to "Unassigned" — no explicit selection needed
      await user.click(screen.getByRole('button', { name: /create task/i }))

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/tasks',
          expect.objectContaining({
            body: JSON.stringify({ title: 'My Task' }),
          })
        )
      })
    })

    test('resets assignee select to Unassigned after successful POST', async () => {
      vi.spyOn(global, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'new-task-id',
            title: 'My Task',
            description: null,
            status: 'todo',
            created_at: '2026-01-01T00:00:00Z',
          }),
          { status: 201 }
        )
      )

      const user = userEvent.setup()
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={mockUsers} />)

      await user.type(screen.getByLabelText(/title/i), 'My Task')
      await user.selectOptions(screen.getByLabelText(/assignee/i), 'user-uuid-1')
      await user.click(screen.getByRole('button', { name: /create task/i }))

      await waitFor(() => {
        expect(screen.getByLabelText(/assignee/i)).toHaveValue('')
      })
    })
  })

  describe('server error handling', () => {
    test('shows error message when POST returns 500', async () => {
      vi.spyOn(global, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500 })
      )

      const user = userEvent.setup()
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={[]} />)

      await user.type(screen.getByLabelText(/title/i), 'My Task')
      await user.type(screen.getByLabelText(/description/i), 'My description')
      await user.click(screen.getByRole('button', { name: /create task/i }))

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument()
      })
    })

    test('preserves title field value when POST returns 500', async () => {
      vi.spyOn(global, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500 })
      )

      const user = userEvent.setup()
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={[]} />)

      await user.type(screen.getByLabelText(/title/i), 'My Task')
      await user.type(screen.getByLabelText(/description/i), 'My description')
      await user.click(screen.getByRole('button', { name: /create task/i }))

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument()
      })
      expect(screen.getByLabelText(/title/i)).toHaveValue('My Task')
    })

    test('preserves description field value when POST returns 500', async () => {
      vi.spyOn(global, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500 })
      )

      const user = userEvent.setup()
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={[]} />)

      await user.type(screen.getByLabelText(/title/i), 'My Task')
      await user.type(screen.getByLabelText(/description/i), 'My description')
      await user.click(screen.getByRole('button', { name: /create task/i }))

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument()
      })
      expect(screen.getByLabelText(/description/i)).toHaveValue('My description')
    })

    test('does not call onTaskCreated when POST returns 500', async () => {
      vi.spyOn(global, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500 })
      )

      const onTaskCreated = vi.fn()
      const user = userEvent.setup()
      render(<CreateTaskForm onTaskCreated={onTaskCreated} users={[]} />)

      await user.type(screen.getByLabelText(/title/i), 'My Task')
      await user.click(screen.getByRole('button', { name: /create task/i }))

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument()
      })
      expect(onTaskCreated).not.toHaveBeenCalled()
    })

    test('shows error message when fetch throws a network error', async () => {
      vi.spyOn(global, 'fetch').mockRejectedValueOnce(new Error('Network error'))

      const user = userEvent.setup()
      render(<CreateTaskForm onTaskCreated={vi.fn()} users={[]} />)

      await user.type(screen.getByLabelText(/title/i), 'My Task')
      await user.click(screen.getByRole('button', { name: /create task/i }))

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument()
      })
    })
  })
})
