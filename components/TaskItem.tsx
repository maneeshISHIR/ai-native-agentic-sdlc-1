'use client'

import { useState } from 'react'
import type { Task } from '@/lib/database.types'

interface TaskItemProps {
  task: Task
  onComplete?: () => void
}

export function TaskItem({ task, onComplete }: TaskItemProps): React.JSX.Element {
  const [error, setError] = useState<string | null>(null)

  async function handleComplete(): Promise<void> {
    setError(null)
    try {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'done' }),
      })

      if (!response.ok) {
        setError('Failed to complete task. Please try again.')
        return
      }

      if (onComplete) {
        onComplete()
      }
    } catch {
      setError('Failed to complete task. Please try again.')
    }
  }

  return (
    <li className="flex flex-col gap-1 py-2">
      <span className="font-medium">{task.title}</span>
      {task.description !== null && (
        <span className="text-sm text-gray-600" data-testid="task-description">
          {task.description}
        </span>
      )}
      {error !== null && (
        <span className="text-sm text-red-600">{error}</span>
      )}
      {onComplete !== undefined && (
        <button
          type="button"
          onClick={handleComplete}
          className="self-start mt-1 px-3 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-700"
        >
          Complete
        </button>
      )}
    </li>
  )
}
