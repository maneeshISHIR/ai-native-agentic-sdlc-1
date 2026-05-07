'use client'

import { useState, useEffect } from 'react'
import type { Task } from '@/lib/database.types'
import { TaskSection } from './TaskSection'

interface TaskListState {
  tasks: Task[]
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
    loading: true,
    error: null,
  })

  useEffect(() => {
    let cancelled = false

    async function fetchTasks(): Promise<void> {
      setState((prev) => ({ ...prev, loading: true, error: null }))

      try {
        const response = await fetch('/api/tasks')

        if (!response.ok) {
          if (!cancelled) {
            setState({ tasks: [], loading: false, error: 'Failed to load tasks. Please refresh.' })
          }
          return
        }

        const tasks = (await response.json()) as Task[]

        if (!cancelled) {
          setState({ tasks, loading: false, error: null })
        }
      } catch {
        if (!cancelled) {
          setState({ tasks: [], loading: false, error: 'Failed to load tasks. Please refresh.' })
        }
      }
    }

    void fetchTasks()

    return () => {
      cancelled = true
    }
  }, [refreshKey])

  function handleTaskCompleted(): void {
    setState((prev) => ({ ...prev, loading: true, error: null }))

    fetch('/api/tasks')
      .then((response) => {
        if (!response.ok) {
          setState({ tasks: [], loading: false, error: 'Failed to load tasks. Please refresh.' })
          return
        }
        return response.json() as Promise<Task[]>
      })
      .then((tasks) => {
        if (tasks !== undefined) {
          setState({ tasks, loading: false, error: null })
        }
      })
      .catch(() => {
        setState({ tasks: [], loading: false, error: 'Failed to load tasks. Please refresh.' })
      })
  }

  const { tasks, loading, error } = state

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
      <TaskSection
        title="Todo"
        tasks={todoTasks}
        onComplete={handleTaskCompleted}
      />
      <TaskSection
        title="Done"
        tasks={doneTasks}
      />
    </div>
  )
}
