'use client'

import { useState, type FormEvent } from 'react'
import type { CreateTaskRequest, User } from '@/lib/database.types'

interface CreateTaskFormProps {
  onTaskCreated: () => void
  users?: User[]
}

interface FormState {
  title: string
  description: string
  assignedTo: string
  submitting: boolean
  error: string | null
}

export function CreateTaskForm({ onTaskCreated, users = [] }: CreateTaskFormProps): JSX.Element {
  const [state, setState] = useState<FormState>({
    title: '',
    description: '',
    assignedTo: '',
    submitting: false,
    error: null,
  })

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()

    if (state.title.trim() === '') {
      setState((prev) => ({ ...prev, error: 'Title is required' }))
      return
    }

    setState((prev) => ({ ...prev, submitting: true, error: null }))

    const body: CreateTaskRequest = {
      title: state.title,
      ...(state.description ? { description: state.description } : {}),
      ...(state.assignedTo ? { assigned_to: state.assignedTo } : {}),
    }

    try {
      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (response.status === 201) {
        setState({ title: '', description: '', assignedTo: '', submitting: false, error: null })
        onTaskCreated()
      } else {
        setState((prev) => ({
          ...prev,
          submitting: false,
          error: 'Failed to create task. Please try again.',
        }))
      }
    } catch {
      setState((prev) => ({
        ...prev,
        submitting: false,
        error: 'Failed to create task. Please try again.',
      }))
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div>
        <label htmlFor="task-title">Title</label>
        <input
          id="task-title"
          type="text"
          value={state.title}
          onChange={(e) => setState((prev) => ({ ...prev, title: e.target.value }))}
          disabled={state.submitting}
        />
      </div>
      <div>
        <label htmlFor="task-description">Description</label>
        <textarea
          id="task-description"
          value={state.description}
          onChange={(e) => setState((prev) => ({ ...prev, description: e.target.value }))}
          disabled={state.submitting}
        />
      </div>
      {users.length > 0 && (
        <div>
          <label htmlFor="task-assignee">Assignee</label>
          <select
            id="task-assignee"
            value={state.assignedTo}
            onChange={(e) => setState((prev) => ({ ...prev, assignedTo: e.target.value }))}
            disabled={state.submitting}
          >
            <option value="">Unassigned</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.email}
              </option>
            ))}
          </select>
        </div>
      )}
      {state.error !== null && (
        <div role="alert">{state.error}</div>
      )}
      <button type="submit" disabled={state.submitting}>
        Create Task
      </button>
    </form>
  )
}
