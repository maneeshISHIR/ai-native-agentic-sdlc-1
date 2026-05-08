'use client'

import { TaskList } from '@/components/TaskList'

export default function Home(): React.JSX.Element {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">Task Manager</h1>
      <TaskList />
    </main>
  )
}
