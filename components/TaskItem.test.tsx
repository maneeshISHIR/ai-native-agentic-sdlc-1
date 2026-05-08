import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { TaskItem } from './TaskItem'
import type { Task, User } from '@/lib/database.types'

const mockTask: Task = {
  id: 'abc-123',
  title: 'Build the feature',
  description: null,
  status: 'todo',
  created_at: '2026-01-01T00:00:00Z',
  created_by: null,
  assigned_to: null,
  updated_at: '2026-01-01T00:00:00Z',
}

const mockTaskWithDescription: Task = {
  id: 'abc-456',
  title: 'Task with description',
  description: 'This is a description of what needs to be done',
  status: 'todo',
  created_at: '2026-01-02T00:00:00Z',
  created_by: null,
  assigned_to: null,
  updated_at: '2026-01-02T00:00:00Z',
}

const mockUsers: User[] = [
  { id: 'user-1', email: 'alice@example.com' },
  { id: 'user-2', email: 'bob@example.com' },
]

const mockTaskAssigned: Task = {
  ...mockTask,
  id: 'abc-789',
  assigned_to: 'user-1',
}

describe('TaskItem', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('rendering', () => {
    test('renders task title', () => {
      render(<TaskItem task={mockTask} users={[]} />)
      expect(screen.getByText('Build the feature')).toBeInTheDocument()
    })

    test('does not render description when description is null', () => {
      render(<TaskItem task={mockTask} users={[]} />)
      // No description element should be in DOM
      expect(screen.queryByTestId('task-description')).not.toBeInTheDocument()
    })

    test('renders task description when description is provided', () => {
      render(<TaskItem task={mockTaskWithDescription} users={[]} />)
      expect(screen.getByText('This is a description of what needs to be done')).toBeInTheDocument()
    })

    test('does not render complete button when onComplete is undefined', () => {
      render(<TaskItem task={mockTask} users={[]} />)
      expect(screen.queryByRole('button', { name: /complete/i })).not.toBeInTheDocument()
    })

    test('renders complete button when onComplete is provided', () => {
      render(<TaskItem task={mockTask} users={[]} onComplete={vi.fn()} />)
      expect(screen.getByRole('button', { name: /complete/i })).toBeInTheDocument()
    })
  })

  describe('assignee display', () => {
    test('shows assignee email when assigned_to is set', () => {
      render(<TaskItem task={mockTaskAssigned} users={mockUsers} />)
      expect(screen.getByText('alice@example.com')).toBeInTheDocument()
    })

    test('shows "Unassigned" when assigned_to is null', () => {
      render(<TaskItem task={mockTask} users={mockUsers} />)
      expect(screen.getByText('Unassigned')).toBeInTheDocument()
    })

    test('shows "Unassigned" when users list is empty and assigned_to is null', () => {
      render(<TaskItem task={mockTask} users={[]} />)
      expect(screen.getByText('Unassigned')).toBeInTheDocument()
    })
  })

  describe('reassign select', () => {
    beforeEach(() => {
      vi.spyOn(global, 'fetch')
    })

    test('renders reassign select pre-filled with current assignee', () => {
      render(<TaskItem task={mockTaskAssigned} users={mockUsers} onReassign={vi.fn()} />)
      const select = screen.getByRole('combobox')
      expect((select as HTMLSelectElement).value).toBe('user-1')
    })

    test('renders reassign select pre-filled with empty string when unassigned', () => {
      render(<TaskItem task={mockTask} users={mockUsers} onReassign={vi.fn()} />)
      const select = screen.getByRole('combobox')
      expect((select as HTMLSelectElement).value).toBe('')
    })

    test('renders "Unassigned" option in the select', () => {
      render(<TaskItem task={mockTask} users={mockUsers} onReassign={vi.fn()} />)
      expect(screen.getByRole('option', { name: 'Unassigned' })).toBeInTheDocument()
    })

    test('renders all user options in the select', () => {
      render(<TaskItem task={mockTask} users={mockUsers} onReassign={vi.fn()} />)
      expect(screen.getByRole('option', { name: 'alice@example.com' })).toBeInTheDocument()
      expect(screen.getByRole('option', { name: 'bob@example.com' })).toBeInTheDocument()
    })

    test('selecting a new assignee triggers PATCH with correct body', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ ...mockTaskAssigned, assigned_to: 'user-2' }), { status: 200 })
      )
      const onReassign = vi.fn()
      render(<TaskItem task={mockTaskAssigned} users={mockUsers} onReassign={onReassign} />)

      const select = screen.getByRole('combobox')
      fireEvent.change(select, { target: { value: 'user-2' } })

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          '/api/tasks/abc-789',
          expect.objectContaining({
            method: 'PATCH',
            headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ assigned_to: 'user-2' }),
          })
        )
      })
    })

    test('selecting "Unassigned" sends { assigned_to: null } in the PATCH body', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ ...mockTaskAssigned, assigned_to: null }), { status: 200 })
      )
      const onReassign = vi.fn()
      render(<TaskItem task={mockTaskAssigned} users={mockUsers} onReassign={onReassign} />)

      const select = screen.getByRole('combobox')
      fireEvent.change(select, { target: { value: '' } })

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          '/api/tasks/abc-789',
          expect.objectContaining({
            method: 'PATCH',
            headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ assigned_to: null }),
          })
        )
      })
    })

    test('onReassign is called with id and new assignee on success', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ ...mockTaskAssigned, assigned_to: 'user-2' }), { status: 200 })
      )
      const onReassign = vi.fn()
      render(<TaskItem task={mockTaskAssigned} users={mockUsers} onReassign={onReassign} />)

      const select = screen.getByRole('combobox')
      fireEvent.change(select, { target: { value: 'user-2' } })

      await waitFor(() => {
        expect(onReassign).toHaveBeenCalledWith('abc-789', 'user-2')
      })
    })

    test('onReassign is called with null when unassigned on success', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ ...mockTaskAssigned, assigned_to: null }), { status: 200 })
      )
      const onReassign = vi.fn()
      render(<TaskItem task={mockTaskAssigned} users={mockUsers} onReassign={onReassign} />)

      const select = screen.getByRole('combobox')
      fireEvent.change(select, { target: { value: '' } })

      await waitFor(() => {
        expect(onReassign).toHaveBeenCalledWith('abc-789', null)
      })
    })

    test('error message is shown and assignment unchanged on 500 response', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500 })
      )
      const onReassign = vi.fn()
      render(<TaskItem task={mockTaskAssigned} users={mockUsers} onReassign={onReassign} />)

      const select = screen.getByRole('combobox') as HTMLSelectElement
      fireEvent.change(select, { target: { value: 'user-2' } })

      await waitFor(() => {
        expect(screen.getByText(/failed to reassign task/i)).toBeInTheDocument()
      })

      // Assignment remains unchanged (still user-1)
      expect(select.value).toBe('user-1')
      expect(onReassign).not.toHaveBeenCalled()
    })

    test('does not render reassign select when onReassign is not provided', () => {
      render(<TaskItem task={mockTask} users={mockUsers} />)
      expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    })
  })

  describe('complete button behavior', () => {
    beforeEach(() => {
      vi.spyOn(global, 'fetch')
    })

    test('calls PATCH /api/tasks/{id} with status done on button click', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ ...mockTask, status: 'done' }), { status: 200 })
      )
      const onComplete = vi.fn()
      render(<TaskItem task={mockTask} users={[]} onComplete={onComplete} />)

      fireEvent.click(screen.getByRole('button', { name: /complete/i }))

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          '/api/tasks/abc-123',
          expect.objectContaining({
            method: 'PATCH',
            headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ status: 'done' }),
          })
        )
      })
    })

    test('calls onComplete callback after successful PATCH', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ ...mockTask, status: 'done' }), { status: 200 })
      )
      const onComplete = vi.fn()
      render(<TaskItem task={mockTask} users={[]} onComplete={onComplete} />)

      fireEvent.click(screen.getByRole('button', { name: /complete/i }))

      await waitFor(() => {
        expect(onComplete).toHaveBeenCalledTimes(1)
      })
    })

    test('does not call onComplete when PATCH returns non-ok response', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500 })
      )
      const onComplete = vi.fn()
      render(<TaskItem task={mockTask} users={[]} onComplete={onComplete} />)

      fireEvent.click(screen.getByRole('button', { name: /complete/i }))

      await waitFor(() => {
        expect(screen.getByText(/failed to complete task/i)).toBeInTheDocument()
      })
      expect(onComplete).not.toHaveBeenCalled()
    })

    test('shows inline error message when PATCH fails', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500 })
      )
      render(<TaskItem task={mockTask} users={[]} onComplete={vi.fn()} />)

      fireEvent.click(screen.getByRole('button', { name: /complete/i }))

      await waitFor(() => {
        expect(screen.getByText(/failed to complete task/i)).toBeInTheDocument()
      })
    })

    test('shows inline error message when fetch throws a network error', async () => {
      vi.mocked(global.fetch).mockRejectedValueOnce(new Error('Network error'))
      render(<TaskItem task={mockTask} users={[]} onComplete={vi.fn()} />)

      fireEvent.click(screen.getByRole('button', { name: /complete/i }))

      await waitFor(() => {
        expect(screen.getByText(/failed to complete task/i)).toBeInTheDocument()
      })
    })

    test('does not call onComplete when fetch throws a network error', async () => {
      vi.mocked(global.fetch).mockRejectedValueOnce(new Error('Network error'))
      const onComplete = vi.fn()
      render(<TaskItem task={mockTask} users={[]} onComplete={onComplete} />)

      fireEvent.click(screen.getByRole('button', { name: /complete/i }))

      await waitFor(() => {
        expect(screen.getByText(/failed to complete task/i)).toBeInTheDocument()
      })
      expect(onComplete).not.toHaveBeenCalled()
    })
  })
})
