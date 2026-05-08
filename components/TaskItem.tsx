'use client'

import { useState } from 'react'
import type { Task, User } from '@/lib/database.types'

interface TaskItemProps {
  task: Task
  users?: User[]
  onComplete?: () => void
  onReassign?: (id: string, assignedTo: string | null) => void
}

export function TaskItem({ task, users = [], onComplete, onReassign }: TaskItemProps): React.JSX.Element {
  const [error, setError] = useState<string | null>(null)
  const [currentAssignee, setCurrentAssignee] = useState<string | null>(task.assigned_to)

  const assigneeEmail =
    currentAssignee !== null
      ? (users.find((u) => u.id === currentAssignee)?.email ?? currentAssignee)
      : null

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

  async function handleReassign(event: React.ChangeEvent<HTMLSelectElement>): Promise<void> {
    const selectedValue = event.target.value
    const newAssignee: string | null = selectedValue === '' ? null : selectedValue

    setError(null)
    try {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assigned_to: newAssignee }),
      })

      if (!response.ok) {
        setError('Failed to reassign task. Please try again.')
        return
      }

      setCurrentAssignee(newAssignee)

      if (onReassign) {
        onReassign(task.id, newAssignee)
      }
    } catch {
      setError('Failed to reassign task. Please try again.')
    }
  }

  return (
    <li className="flex flex-col gap-1 py-2">
      <div className="flex items-center gap-2">
        <span className="font-medium">{task.title}</span>
        <span className="text-sm text-gray-500" data-testid="task-assignee">
          {assigneeEmail !== null ? assigneeEmail : 'Unassigned'}
        </span>
      </div>
      {task.description !== null && (
        <span className="text-sm text-gray-600" data-testid="task-description">
          {task.description}
        </span>
      )}
      {error !== null && (
        <span className="text-sm text-red-600">{error}</span>
      )}
      {onReassign !== undefined && (
        <select
          value={currentAssignee ?? ''}
          onChange={handleReassign}
          className="self-start mt-1 px-2 py-1 text-sm border border-gray-300 rounded"
        >
          <option value="">Unassigned</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.email}
            </option>
          ))}
        </select>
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
