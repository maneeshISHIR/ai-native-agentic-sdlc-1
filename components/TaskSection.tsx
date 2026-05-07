'use client'

import type { Task } from '@/lib/database.types'
import { TaskItem } from './TaskItem'

interface TaskSectionProps {
  title: string
  tasks: Task[]
  onComplete?: (id: string) => void
}

export function TaskSection({ title, tasks, onComplete }: TaskSectionProps): React.JSX.Element {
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
              onComplete={
                onComplete !== undefined ? () => onComplete(task.id) : undefined
              }
            />
          ))}
        </ul>
      )}
    </section>
  )
}
