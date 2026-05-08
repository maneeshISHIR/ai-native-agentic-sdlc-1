'use client'

import { useState, useEffect } from 'react'
import type { Task, User } from '@/lib/database.types'
import { TaskSection } from './TaskSection'
import { CreateTaskForm } from './CreateTaskForm'

interface TaskListState {
  tasks: Task[]
  users: User[]
  loading: boolean
  error: string | null
}

interface TaskListProps {
  /** Increment this value to trigger a re-fetch (e.g. after a task is created). */
  refreshKey?: number
}

export function TaskList({ refreshKey = 0 }: TaskListProps): React.JSX.Element {
  const [state, setState] = useState<TaskListState>({
    tasks: [],
    users: [],
    loading: true,
    error: null,
  })

  useEffect(() => {
    let cancelled = false

    async function fetchData(): Promise<void> {
      setState((prev) => ({ ...prev, loading: true, error: null }))

      try {
        const [tasksResponse, usersResponse] = await Promise.all([
          fetch('/api/tasks'),
          fetch('/api/users'),
        ])

        if (!tasksResponse.ok) {
          if (!cancelled) {
            setState({ tasks: [], users: [], loading: false, error: 'Failed to load tasks. Please refresh.' })
          }
          return
        }

        const tasks = (await tasksResponse.json()) as Task[]
        const users: User[] = usersResponse.ok ? ((await usersResponse.json()) as User[]) : []

        if (!cancelled) {
          setState({ tasks, users, loading: false, error: null })
        }
      } catch {
        if (!cancelled) {
          setState({ tasks: [], users: [], loading: false, error: 'Failed to load tasks. Please refresh.' })
        }
      }
    }

    void fetchData()

    return () => {
      cancelled = true
    }
  }, [refreshKey])

  function refetchTasks(): void {
    setState((prev) => ({ ...prev, loading: true, error: null }))

    Promise.all([
      fetch('/api/tasks'),
      fetch('/api/users'),
    ])
      .then(async ([tasksResponse, usersResponse]) => {
        if (!tasksResponse.ok) {
          setState({ tasks: [], users: [], loading: false, error: 'Failed to load tasks. Please refresh.' })
          return
        }
        const tasks = (await tasksResponse.json()) as Task[]
        const users: User[] = usersResponse.ok ? ((await usersResponse.json()) as User[]) : []
        setState({ tasks, users, loading: false, error: null })
      })
      .catch(() => {
        setState({ tasks: [], users: [], loading: false, error: 'Failed to load tasks. Please refresh.' })
      })
  }

  function handleTaskCompleted(): void {
    refetchTasks()
  }

  function handleReassign(_id: string, _assignedTo: string | null): void {
    refetchTasks()
  }

  const { tasks, users, loading, error } = state

  if (loading) {
    return (
      <div role="status" aria-label="Loading tasks" className="py-4 text-center text-gray-500">
        Loading tasks…
      </div>
    )
  }

  if (error !== null) {
    return (
      <div role="alert" className="py-4 text-center text-red-600">
        {error}
      </div>
    )
  }

  const todoTasks = tasks.filter((t) => t.status === 'todo')
  const doneTasks = tasks.filter((t) => t.status === 'done')

  return (
    <div>
      <CreateTaskForm onTaskCreated={handleTaskCompleted} users={users} />
      <TaskSection
        title="Todo"
        tasks={todoTasks}
        users={users}
        onComplete={handleTaskCompleted}
        onReassign={handleReassign}
      />
      <TaskSection
        title="Done"
        tasks={doneTasks}
        users={users}
      />
    </div>
  )
}
