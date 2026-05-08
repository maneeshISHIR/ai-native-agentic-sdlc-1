'use client'

import type { Task, User } from '@/lib/database.types'
import { TaskItem } from './TaskItem'

interface TaskSectionProps {
  title: string
  tasks: Task[]
  users?: User[]
  onComplete?: (id: string) => void
  onReassign?: (id: string, assignedTo: string | null) => void
}

export function TaskSection({ title, tasks, users = [], onComplete, onReassign }: TaskSectionProps): React.JSX.Element {
  return (
    <section className="mb-6">
      <h2 className="text-lg font-semibold mb-2">{title}</h2>
      {tasks.length === 0 ? (
        <p className="text-sm text-gray-500">No tasks in this section.</p>
      ) : (
        <ul className="divide-y divide-gray-200">
          {tasks.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              users={users}
              onComplete={
                onComplete !== undefined ? () => onComplete(task.id) : undefined
              }
              onReassign={onReassign}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
