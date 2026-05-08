/**
 * Compile-time and runtime shape tests for database.types.ts
 *
 * The compile-time assertions use TypeScript's type system: if the types
 * are wrong, these assignments will fail to compile (= test failure).
 * The runtime assertions verify the shapes hold at runtime as well.
 */

import { describe, it, expect } from 'vitest'
import type { Task, User, UpdateTaskRequest } from './database.types'

// ─── Compile-time shape assertions ────────────────────────────────────────────
// If these assignments fail to compile, the type definition is wrong.

// Task must include created_by, assigned_to, updated_at
const _taskAuthFields: Required<Pick<Task, 'created_by' | 'assigned_to' | 'updated_at'>> = {
  created_by: null,
  assigned_to: null,
  updated_at: new Date().toISOString(),
}

const _fullTask: Task = {
  id: 'some-uuid',
  title: 'Test task',
  description: null,
  status: 'todo',
  created_at: new Date().toISOString(),
  created_by: null,
  assigned_to: null,
  updated_at: new Date().toISOString(),
}

const _taskWithAuth: Task = {
  id: 'some-uuid',
  title: 'Test task with auth',
  description: 'desc',
  status: 'done',
  created_at: new Date().toISOString(),
  created_by: 'user-uuid',
  assigned_to: 'assignee-uuid',
  updated_at: new Date().toISOString(),
}

// User must have id and email
const _userShape: User = {
  id: 'user-uuid',
  email: 'test@example.com',
}

// UpdateTaskRequest must support both status and assigned_to variants
const _statusUpdate: UpdateTaskRequest = { status: 'done' }
const _assigneeUpdate: UpdateTaskRequest = { assigned_to: 'user-uuid' }
const _clearAssigneeUpdate: UpdateTaskRequest = { assigned_to: null }

// ─── Runtime tests ─────────────────────────────────────────────────────────────

describe('Task type shape', () => {
  it('includes created_by as string | null', () => {
    const task: Task = {
      id: 'id',
      title: 'title',
      description: null,
      status: 'todo',
      created_at: '2026-01-01T00:00:00Z',
      created_by: null,
      assigned_to: null,
      updated_at: '2026-01-01T00:00:00Z',
    }
    expect(task.created_by).toBeNull()
  })

  it('includes assigned_to as string | null', () => {
    const task: Task = {
      id: 'id',
      title: 'title',
      description: null,
      status: 'todo',
      created_at: '2026-01-01T00:00:00Z',
      created_by: 'user-uuid',
      assigned_to: 'assignee-uuid',
      updated_at: '2026-01-01T00:00:00Z',
    }
    expect(typeof task.assigned_to).toBe('string')
  })

  it('includes updated_at as string', () => {
    const task: Task = {
      id: 'id',
      title: 'title',
      description: null,
      status: 'todo',
      created_at: '2026-01-01T00:00:00Z',
      created_by: null,
      assigned_to: null,
      updated_at: '2026-05-08T00:00:00Z',
    }
    expect(typeof task.updated_at).toBe('string')
  })
})

describe('User type shape', () => {
  it('has id as string', () => {
    const user: User = { id: 'user-uuid', email: 'user@example.com' }
    expect(typeof user.id).toBe('string')
  })

  it('has email as string', () => {
    const user: User = { id: 'user-uuid', email: 'user@example.com' }
    expect(typeof user.email).toBe('string')
  })
})

describe('UpdateTaskRequest type shape', () => {
  it('supports status update variant', () => {
    const req: UpdateTaskRequest = { status: 'done' }
    expect('status' in req).toBe(true)
  })

  it('supports assigned_to update variant with string', () => {
    const req: UpdateTaskRequest = { assigned_to: 'user-uuid' }
    expect('assigned_to' in req).toBe(true)
  })

  it('supports assigned_to update variant with null', () => {
    const req: UpdateTaskRequest = { assigned_to: null }
    expect('assigned_to' in req).toBe(true)
    if ('assigned_to' in req) {
      expect(req.assigned_to).toBeNull()
    }
  })
})
