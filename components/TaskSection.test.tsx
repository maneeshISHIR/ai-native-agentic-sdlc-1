import { render, screen } from '@testing-library/react'
import { describe, test, expect, vi } from 'vitest'
import { TaskSection } from './TaskSection'
import type { Task } from '@/lib/database.types'

const mockTask: Task = {
  id: '1',
  title: 'Test task',
  description: null,
  status: 'todo',
  created_at: '2026-01-01T00:00:00Z',
  created_by: null,
  assigned_to: null,
  updated_at: '2026-01-01T00:00:00Z',
}

const mockTaskWithDescription: Task = {
  id: '2',
  title: 'Task with description',
  description: 'A helpful description',
  status: 'todo',
  created_at: '2026-01-02T00:00:00Z',
  created_by: null,
  assigned_to: null,
  updated_at: '2026-01-02T00:00:00Z',
}

describe('TaskSection', () => {
  test('renders section title', () => {
    render(<TaskSection title="Todo" tasks={[mockTask]} />)
    expect(screen.getByText('Todo')).toBeInTheDocument()
  })

  test('shows empty state message when tasks array is empty', () => {
    render(<TaskSection title="Todo" tasks={[]} />)
    expect(screen.getByText(/no tasks/i)).toBeInTheDocument()
  })

  test('does not render task list items when tasks array is empty', () => {
    render(<TaskSection title="Todo" tasks={[]} />)
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })

  test('renders all task titles when tasks are provided', () => {
    render(<TaskSection title="Todo" tasks={[mockTask, mockTaskWithDescription]} />)
    expect(screen.getByText('Test task')).toBeInTheDocument()
    expect(screen.getByText('Task with description')).toBeInTheDocument()
  })

  test('does not show empty state when tasks are provided', () => {
    render(<TaskSection title="Todo" tasks={[mockTask]} />)
    expect(screen.queryByText(/no tasks/i)).not.toBeInTheDocument()
  })

  test('passes onComplete callback down to TaskItem — complete button is present in Todo section', () => {
    const onComplete = vi.fn()
    render(<TaskSection title="Todo" tasks={[mockTask]} onComplete={onComplete} />)
    expect(screen.getByRole('button', { name: /complete/i })).toBeInTheDocument()
  })

  test('does not render complete button when onComplete is not provided', () => {
    render(<TaskSection title="Done" tasks={[mockTask]} />)
    expect(screen.queryByRole('button', { name: /complete/i })).not.toBeInTheDocument()
  })

  test('renders multiple TaskItems for multiple tasks', () => {
    render(
      <TaskSection
        title="Todo"
        tasks={[mockTask, mockTaskWithDescription]}
        onComplete={vi.fn()}
      />
    )
    const buttons = screen.getAllByRole('button', { name: /complete/i })
    expect(buttons).toHaveLength(2)
  })
})
