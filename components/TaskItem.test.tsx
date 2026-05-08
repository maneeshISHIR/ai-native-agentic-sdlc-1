import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { TaskItem } from './TaskItem'
import type { Task } from '@/lib/database.types'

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

describe('TaskItem', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('rendering', () => {
    test('renders task title', () => {
      render(<TaskItem task={mockTask} />)
      expect(screen.getByText('Build the feature')).toBeInTheDocument()
    })

    test('does not render description when description is null', () => {
      render(<TaskItem task={mockTask} />)
      // No description element should be in DOM
      expect(screen.queryByTestId('task-description')).not.toBeInTheDocument()
    })

    test('renders task description when description is provided', () => {
      render(<TaskItem task={mockTaskWithDescription} />)
      expect(screen.getByText('This is a description of what needs to be done')).toBeInTheDocument()
    })

    test('does not render complete button when onComplete is undefined', () => {
      render(<TaskItem task={mockTask} />)
      expect(screen.queryByRole('button', { name: /complete/i })).not.toBeInTheDocument()
    })

    test('renders complete button when onComplete is provided', () => {
      render(<TaskItem task={mockTask} onComplete={vi.fn()} />)
      expect(screen.getByRole('button', { name: /complete/i })).toBeInTheDocument()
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
      render(<TaskItem task={mockTask} onComplete={onComplete} />)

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
      render(<TaskItem task={mockTask} onComplete={onComplete} />)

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
      render(<TaskItem task={mockTask} onComplete={onComplete} />)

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
      render(<TaskItem task={mockTask} onComplete={vi.fn()} />)

      fireEvent.click(screen.getByRole('button', { name: /complete/i }))

      await waitFor(() => {
        expect(screen.getByText(/failed to complete task/i)).toBeInTheDocument()
      })
    })

    test('shows inline error message when fetch throws a network error', async () => {
      vi.mocked(global.fetch).mockRejectedValueOnce(new Error('Network error'))
      render(<TaskItem task={mockTask} onComplete={vi.fn()} />)

      fireEvent.click(screen.getByRole('button', { name: /complete/i }))

      await waitFor(() => {
        expect(screen.getByText(/failed to complete task/i)).toBeInTheDocument()
      })
    })

    test('does not call onComplete when fetch throws a network error', async () => {
      vi.mocked(global.fetch).mockRejectedValueOnce(new Error('Network error'))
      const onComplete = vi.fn()
      render(<TaskItem task={mockTask} onComplete={onComplete} />)

      fireEvent.click(screen.getByRole('button', { name: /complete/i }))

      await waitFor(() => {
        expect(screen.getByText(/failed to complete task/i)).toBeInTheDocument()
      })
      expect(onComplete).not.toHaveBeenCalled()
    })
  })
})
