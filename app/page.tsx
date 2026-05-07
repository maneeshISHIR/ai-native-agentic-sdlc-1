'use client'

import { useState } from 'react'
import { CreateTaskForm } from '@/components/CreateTaskForm'
import { TaskList } from '@/components/TaskList'

export default function Home(): React.JSX.Element {
  const [refreshKey, setRefreshKey] = useState(0)

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">Task Manager</h1>
      <CreateTaskForm onTaskCreated={() => setRefreshKey((k) => k + 1)} />
      <TaskList refreshKey={refreshKey} />
    </main>
  )
}
