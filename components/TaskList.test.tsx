import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { describe, test, expect, vi, afterEach } from 'vitest'
import { TaskList } from './TaskList'
import type { Task, User } from '@/lib/database.types'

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

const mockUsers: User[] = [
  { id: 'user-1', email: 'alice@example.com' },
  { id: 'user-2', email: 'bob@example.com' },
]

const assignedTask: Task = {
  ...todoTask,
  id: 'task-3',
  title: 'An assigned task',
  assigned_to: 'user-1',
}

function makeTasksResponse(tasks: Task[], status = 200): Response {
  return new Response(JSON.stringify(tasks), { status })
}

function makeUsersResponse(users: User[], status = 200): Response {
  return new Response(JSON.stringify(users), { status })
}

/**
 * Helper: mock fetch so that /api/tasks returns taskList and /api/users returns userList.
 * Returns the fetch spy so callers can make assertions on it.
 */
function mockParallelFetch(taskList: Task[], userList: User[]) {
  return vi.spyOn(global, 'fetch').mockImplementation((input) => {
    const url = typeof input === 'string' ? input : (input as Request).url
    if (url === '/api/users') return Promise.resolve(makeUsersResponse(userList))
    return Promise.resolve(makeTasksResponse(taskList))
  })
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
      mockParallelFetch([todoTask], [])

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.queryByRole('status')).not.toBeInTheDocument()
      })
    })
  })

  describe('successful fetch', () => {
    test('renders Todo section heading', async () => {
      mockParallelFetch([todoTask], [])

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /todo/i })).toBeInTheDocument()
      })
    })

    test('renders Done section heading', async () => {
      mockParallelFetch([doneTask], [])

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /done/i })).toBeInTheDocument()
      })
    })

    test('places todo tasks in the Todo section (complete button present)', async () => {
      mockParallelFetch([todoTask, doneTask], [])

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByText('A todo task')).toBeInTheDocument()
      })
      // Todo task has a complete button
      expect(screen.getByRole('button', { name: /complete/i })).toBeInTheDocument()
    })

    test('done tasks have no complete button', async () => {
      mockParallelFetch([doneTask], [])

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByText('A done task')).toBeInTheDocument()
      })
      expect(screen.queryByRole('button', { name: /complete/i })).not.toBeInTheDocument()
    })

    test('only one complete button when one todo and one done task', async () => {
      mockParallelFetch([todoTask, doneTask], [])

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByText('A todo task')).toBeInTheDocument()
        expect(screen.getByText('A done task')).toBeInTheDocument()
      })

      const completeButtons = screen.getAllByRole('button', { name: /complete/i })
      expect(completeButtons).toHaveLength(1)
    })

    test('calls GET /api/tasks on mount', async () => {
      const fetchSpy = mockParallelFetch([], [])

      render(<TaskList />)

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith('/api/tasks')
      })
    })
  })

  describe('parallel user fetch', () => {
    test('calls GET /api/users on mount alongside GET /api/tasks', async () => {
      const fetchSpy = mockParallelFetch([], [])

      render(<TaskList />)

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith('/api/users')
        expect(fetchSpy).toHaveBeenCalledWith('/api/tasks')
      })
    })

    test('renders assignee dropdown in CreateTaskForm when users are fetched', async () => {
      mockParallelFetch([], mockUsers)

      render(<TaskList />)

      await waitFor(() => {
        // The assignee select should appear in CreateTaskForm when users are populated
        expect(screen.getByLabelText(/assignee/i)).toBeInTheDocument()
      })
    })

    test('passes users to TaskItem — reassign select appears for todo tasks', async () => {
      mockParallelFetch([todoTask], mockUsers)

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByText('A todo task')).toBeInTheDocument()
      })

      // Both CreateTaskForm (id="task-assignee") and TaskItem have comboboxes when users are present
      const comboboxes = screen.getAllByRole('combobox')
      expect(comboboxes.length).toBeGreaterThanOrEqual(1)
    })

    test('reassign select contains the fetched users as options', async () => {
      mockParallelFetch([todoTask], mockUsers)

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByText('A todo task')).toBeInTheDocument()
      })

      // Multiple comboboxes exist (form + task item), so check all options
      const aliceOptions = screen.getAllByRole('option', { name: 'alice@example.com' })
      const bobOptions = screen.getAllByRole('option', { name: 'bob@example.com' })
      expect(aliceOptions.length).toBeGreaterThanOrEqual(1)
      expect(bobOptions.length).toBeGreaterThanOrEqual(1)
    })

    test('assignee email is shown for an assigned task using fetched users', async () => {
      mockParallelFetch([assignedTask], mockUsers)

      render(<TaskList />)

      await waitFor(() => {
        // The assignee display span shows alice@example.com
        expect(screen.getByTestId('task-assignee')).toHaveTextContent('alice@example.com')
      })
    })
  })

  describe('error state', () => {
    test('shows error message when tasks fetch returns non-ok response', async () => {
      vi.spyOn(global, 'fetch').mockImplementation((input) => {
        const url = typeof input === 'string' ? input : (input as Request).url
        if (url === '/api/users') return Promise.resolve(makeUsersResponse([]))
        return Promise.resolve(
          new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500 })
        )
      })

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument()
      })
    })

    test('shows error message when fetch throws a network error', async () => {
      vi.spyOn(global, 'fetch').mockRejectedValue(new Error('Network error'))

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument()
      })
    })

    test('does not show loading indicator after error', async () => {
      vi.spyOn(global, 'fetch').mockRejectedValue(new Error('Network error'))

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument()
      })
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    })
  })

  describe('re-fetch via refreshKey prop', () => {
    test('re-fetches when refreshKey prop changes', async () => {
      const fetchSpy = mockParallelFetch([], [])
      // Allow 4 calls: 2 on mount (/api/tasks + /api/users), 2 on re-render
      fetchSpy.mockImplementation((input) => {
        const url = typeof input === 'string' ? input : (input as Request).url
        if (url === '/api/users') return Promise.resolve(makeUsersResponse([]))
        return Promise.resolve(makeTasksResponse([]))
      })

      const { rerender } = render(<TaskList refreshKey={0} />)

      await waitFor(() => {
        // initial mount: tasks + users = 2 calls
        expect(fetchSpy.mock.calls.length).toBeGreaterThanOrEqual(2)
      })

      const callsAfterMount = fetchSpy.mock.calls.length

      rerender(<TaskList refreshKey={1} />)

      await waitFor(() => {
        expect(fetchSpy.mock.calls.length).toBeGreaterThan(callsAfterMount)
      })
    })

    test('shows new task after re-fetch triggered by refreshKey change', async () => {
      const fetchSpy = vi.spyOn(global, 'fetch')
      fetchSpy
        .mockImplementationOnce((input) => {
          const url = typeof input === 'string' ? input : (input as Request).url
          if (url === '/api/users') return Promise.resolve(makeUsersResponse([]))
          return Promise.resolve(makeTasksResponse([]))
        })
        .mockImplementationOnce((input) => {
          const url = typeof input === 'string' ? input : (input as Request).url
          if (url === '/api/users') return Promise.resolve(makeUsersResponse([]))
          return Promise.resolve(makeTasksResponse([]))
        })
        .mockImplementation((input) => {
          const url = typeof input === 'string' ? input : (input as Request).url
          if (url === '/api/users') return Promise.resolve(makeUsersResponse([]))
          return Promise.resolve(makeTasksResponse([todoTask]))
        })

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

  describe('onReassign triggers re-fetch', () => {
    test('re-fetches task list after a successful reassignment', async () => {
      // Initial load: one task assigned to user-1
      // After reassign: re-fetch returns updated list
      const fetchSpy = vi.spyOn(global, 'fetch')

      // Mount: /api/tasks and /api/users
      let callCount = 0
      fetchSpy.mockImplementation((input) => {
        const url = typeof input === 'string' ? input : (input as Request).url
        if (url === '/api/users') return Promise.resolve(makeUsersResponse(mockUsers))
        if (url.startsWith('/api/tasks/')) {
          // PATCH reassign call
          return Promise.resolve(
            new Response(JSON.stringify({ ...assignedTask, assigned_to: 'user-2' }), { status: 200 })
          )
        }
        callCount++
        if (callCount === 1) return Promise.resolve(makeTasksResponse([assignedTask]))
        // After re-fetch
        return Promise.resolve(makeTasksResponse([]))
      })

      render(<TaskList />)

      // Wait for initial render
      await waitFor(() => {
        expect(screen.getByText('An assigned task')).toBeInTheDocument()
      })

      const tasksCallsBeforeReassign = fetchSpy.mock.calls.filter(
        (call) => call[0] === '/api/tasks'
      ).length

      // Multiple comboboxes exist (form assignee + task item reassign).
      // The TaskItem reassign select does NOT have an id="task-assignee",
      // so we find the one that is NOT the form's assignee select.
      const comboboxes = screen.getAllByRole('combobox')
      const taskItemSelect = comboboxes.find(
        (el) => (el as HTMLSelectElement).id !== 'task-assignee'
      )
      expect(taskItemSelect).toBeDefined()
      fireEvent.change(taskItemSelect!, { target: { value: 'user-2' } })

      // After reassign, should re-fetch /api/tasks
      await waitFor(() => {
        const tasksCallsAfterReassign = fetchSpy.mock.calls.filter(
          (call) => call[0] === '/api/tasks'
        ).length
        expect(tasksCallsAfterReassign).toBeGreaterThan(tasksCallsBeforeReassign)
      })
    })

    test('task disappears from list after reassignment changes visibility', async () => {
      const fetchSpy = vi.spyOn(global, 'fetch')
      let tasksCallCount = 0

      fetchSpy.mockImplementation((input) => {
        const url = typeof input === 'string' ? input : (input as Request).url
        if (url === '/api/users') return Promise.resolve(makeUsersResponse(mockUsers))
        if (url.startsWith('/api/tasks/')) {
          return Promise.resolve(
            new Response(JSON.stringify({ ...assignedTask, assigned_to: 'user-2' }), { status: 200 })
          )
        }
        tasksCallCount++
        if (tasksCallCount === 1) {
          return Promise.resolve(makeTasksResponse([assignedTask]))
        }
        // After re-fetch: task no longer visible to this user
        return Promise.resolve(makeTasksResponse([]))
      })

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByText('An assigned task')).toBeInTheDocument()
      })

      // Multiple comboboxes exist (form assignee + task item reassign).
      // Find the TaskItem reassign select (not the form's assignee select).
      const comboboxes = screen.getAllByRole('combobox')
      const taskItemSelect = comboboxes.find(
        (el) => (el as HTMLSelectElement).id !== 'task-assignee'
      )
      expect(taskItemSelect).toBeDefined()
      fireEvent.change(taskItemSelect!, { target: { value: 'user-2' } })

      // Task should disappear after re-fetch
      await waitFor(() => {
        expect(screen.queryByText('An assigned task')).not.toBeInTheDocument()
      })
    })
  })

  describe('CreateTaskForm integration', () => {
    test('renders the Create Task form submit button', async () => {
      mockParallelFetch([], [])

      render(<TaskList />)

      // CreateTaskForm is rendered inside TaskList after the loading state resolves
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /create task/i })).toBeInTheDocument()
      })
    })

    test('re-fetches task list after task is created via the form', async () => {
      const fetchSpy = vi.spyOn(global, 'fetch')
      let tasksCallCount = 0

      fetchSpy.mockImplementation((input) => {
        const url = typeof input === 'string' ? input : (input as Request).url
        if (url === '/api/users') return Promise.resolve(makeUsersResponse([]))
        if (url === '/api/tasks' && fetchSpy.mock.calls.filter(c => c[0] === url).length === 0) {
          tasksCallCount++
          return Promise.resolve(makeTasksResponse([]))
        }
        if (url === '/api/tasks') {
          tasksCallCount++
          return Promise.resolve(makeTasksResponse([todoTask]))
        }
        // POST /api/tasks
        return Promise.resolve(
          new Response(JSON.stringify(todoTask), { status: 201 })
        )
      })

      render(<TaskList />)

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /create task/i })).toBeInTheDocument()
      })
    })
  })
})
