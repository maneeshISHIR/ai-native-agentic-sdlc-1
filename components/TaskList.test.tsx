import { render, screen, waitFor } from '@testing-library/react'
import { describe, test, expect, vi, afterEach } from 'vitest'
import { TaskList } from './TaskList'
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

const doneTask: Task = {
  id: 'task-2',
  title: 'A done task',
  description: null,
  status: 'done',
  created_at: '2026-01-01T00:00:00Z',
  created_by: null,
  assigned_to: null,
  updated_at: '2026-01-01T00:00:00Z',
}

function makeFetchResponse(tasks: Task[], status = 200): Response {
  return new Response(JSON.stringify(tasks), { status })
}

describe('TaskList', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('loading state', () => {
    test('shows loading indicator while fetch is in-flight', async () => {
      // fetch never resolves during this test
      vi.spyOn(global, 'fetch').mockReturnValue(new Promise(() => undefined))

      render(<TaskList />)

      expect(screen.getByRole('status')).toBeInTheDocument()
    })

    test('loading indicator is not visible after data arrives', async () => {
      vi.spyOn(global, 'fetch').mockResolvedValueOnce(makeFetchResponse([todoTask]))

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.queryByRole('status')).not.toBeInTheDocument()
      })
    })
  })

  describe('successful fetch', () => {
    test('renders Todo section heading', async () => {
      vi.spyOn(global, 'fetch').mockResolvedValueOnce(makeFetchResponse([todoTask]))

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /todo/i })).toBeInTheDocument()
      })
    })

    test('renders Done section heading', async () => {
      vi.spyOn(global, 'fetch').mockResolvedValueOnce(makeFetchResponse([doneTask]))

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /done/i })).toBeInTheDocument()
      })
    })

    test('places todo tasks in the Todo section (complete button present)', async () => {
      vi.spyOn(global, 'fetch').mockResolvedValueOnce(
        makeFetchResponse([todoTask, doneTask])
      )

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByText('A todo task')).toBeInTheDocument()
      })
      // Todo task has a complete button
      expect(screen.getByRole('button', { name: /complete/i })).toBeInTheDocument()
    })

    test('done tasks have no complete button', async () => {
      vi.spyOn(global, 'fetch').mockResolvedValueOnce(
        makeFetchResponse([doneTask])
      )

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByText('A done task')).toBeInTheDocument()
      })
      expect(screen.queryByRole('button', { name: /complete/i })).not.toBeInTheDocument()
    })

    test('only one complete button when one todo and one done task', async () => {
      vi.spyOn(global, 'fetch').mockResolvedValueOnce(
        makeFetchResponse([todoTask, doneTask])
      )

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByText('A todo task')).toBeInTheDocument()
        expect(screen.getByText('A done task')).toBeInTheDocument()
      })

      const completeButtons = screen.getAllByRole('button', { name: /complete/i })
      expect(completeButtons).toHaveLength(1)
    })

    test('calls GET /api/tasks on mount', async () => {
      const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValueOnce(
        makeFetchResponse([])
      )

      render(<TaskList />)

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith('/api/tasks')
      })
    })
  })

  describe('error state', () => {
    test('shows error message when fetch returns non-ok response', async () => {
      vi.spyOn(global, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500 })
      )

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument()
      })
    })

    test('shows error message when fetch throws a network error', async () => {
      vi.spyOn(global, 'fetch').mockRejectedValueOnce(new Error('Network error'))

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument()
      })
    })

    test('does not show loading indicator after error', async () => {
      vi.spyOn(global, 'fetch').mockRejectedValueOnce(new Error('Network error'))

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument()
      })
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    })
  })

  describe('re-fetch via refreshKey prop', () => {
    test('re-fetches when refreshKey prop changes', async () => {
      const fetchSpy = vi
        .spyOn(global, 'fetch')
        .mockResolvedValueOnce(makeFetchResponse([]))
        .mockResolvedValueOnce(makeFetchResponse([todoTask]))

      const { rerender } = render(<TaskList refreshKey={0} />)

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledTimes(1)
      })

      rerender(<TaskList refreshKey={1} />)

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledTimes(2)
      })
    })

    test('shows new task after re-fetch triggered by refreshKey change', async () => {
      vi.spyOn(global, 'fetch')
        .mockResolvedValueOnce(makeFetchResponse([]))
        .mockResolvedValueOnce(makeFetchResponse([todoTask]))

      const { rerender } = render(<TaskList refreshKey={0} />)

      await waitFor(() => {
        expect(screen.queryByText('A todo task')).not.toBeInTheDocument()
      })

      rerender(<TaskList refreshKey={1} />)

      await waitFor(() => {
        expect(screen.getByText('A todo task')).toBeInTheDocument()
      })
    })
  })
})
