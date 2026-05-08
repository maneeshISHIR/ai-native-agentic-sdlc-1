// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the supabase module before importing the route
vi.mock('@/lib/supabase', () => ({
  supabase: {
    schema: vi.fn(),
  },
}));

import { PATCH } from './route';
import { supabase } from '@/lib/supabase';
import type { Task } from '@/lib/database.types';

const mockSupabase = supabase as unknown as {
  schema: ReturnType<typeof vi.fn>;
};

function buildPatchChain(result: { data: Task | null; error: unknown }): unknown {
  const chain = {
    from: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
  return chain;
}

function makeParams(id: string): { params: { id: string } } {
  return { params: { id } };
}

beforeEach(() => {
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// PATCH /api/tasks/[id]
// ---------------------------------------------------------------------------

describe('PATCH /api/tasks/[id]', () => {
  it('returns 200 with the updated task when a valid id is provided', async () => {
    const updatedTask: Task = {
      id: 'abc-123',
      title: 'My task',
      description: null,
      status: 'done',
      created_at: '2026-05-08T10:00:00Z',
      created_by: null,
      assigned_to: null,
      updated_at: '2026-05-08T10:00:00Z',
    };
    const chain = buildPatchChain({ data: updatedTask, error: null });
    mockSupabase.schema.mockReturnValue(chain);

    const request = new Request('http://localhost/api/tasks/abc-123', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'done' }),
    });

    const response = await PATCH(request, makeParams('abc-123'));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual(updatedTask);
    expect(body.status).toBe('done');
  });

  it('returns 404 with error body when the task id does not exist', async () => {
    // Supabase returns no rows — single() with PGRST116 or data: null
    const chain = buildPatchChain({
      data: null,
      error: { code: 'PGRST116', message: 'Row not found' },
    });
    mockSupabase.schema.mockReturnValue(chain);

    const request = new Request('http://localhost/api/tasks/nonexistent-uuid', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'done' }),
    });

    const response = await PATCH(request, makeParams('nonexistent-uuid'));

    expect(response.status).toBe(404);
    const body = await response.json();
    expect(body).toEqual({ error: 'Task not found' });
  });

  it('returns 500 when Supabase returns a non-404 error', async () => {
    const chain = buildPatchChain({
      data: null,
      error: { code: 'PGRST500', message: 'Internal DB error' },
    });
    mockSupabase.schema.mockReturnValue(chain);

    const request = new Request('http://localhost/api/tasks/abc-123', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'done' }),
    });

    const response = await PATCH(request, makeParams('abc-123'));

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: 'Internal server error' });
  });

  it('applies only status: done and ignores all other body fields', async () => {
    const updatedTask: Task = {
      id: 'abc-123',
      title: 'My task',
      description: null,
      status: 'done',
      created_at: '2026-05-08T10:00:00Z',
      created_by: null,
      assigned_to: null,
      updated_at: '2026-05-08T10:00:00Z',
    };
    const chain = buildPatchChain({ data: updatedTask, error: null }) as {
      from: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      eq: ReturnType<typeof vi.fn>;
      select: ReturnType<typeof vi.fn>;
      single: ReturnType<typeof vi.fn>;
    };
    mockSupabase.schema.mockReturnValue(chain);

    const request = new Request('http://localhost/api/tasks/abc-123', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'done', title: 'hacked title', description: 'injected' }),
    });

    await PATCH(request, makeParams('abc-123'));

    // Only status: 'done' should be passed to update — no other fields
    const updateArg = chain.update.mock.calls[0][0];
    expect(updateArg).toEqual({ status: 'done' });
    expect(updateArg.title).toBeUndefined();
    expect(updateArg.description).toBeUndefined();
  });

  it('calls supabase with correct schema, table, id, and update payload', async () => {
    const updatedTask: Task = {
      id: 'task-id-999',
      title: 'Check query',
      description: null,
      status: 'done',
      created_at: '2026-05-08T10:00:00Z',
      created_by: null,
      assigned_to: null,
      updated_at: '2026-05-08T10:00:00Z',
    };
    const chain = buildPatchChain({ data: updatedTask, error: null }) as {
      from: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      eq: ReturnType<typeof vi.fn>;
      select: ReturnType<typeof vi.fn>;
      single: ReturnType<typeof vi.fn>;
    };
    mockSupabase.schema.mockReturnValue(chain);

    const request = new Request('http://localhost/api/tasks/task-id-999', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'done' }),
    });

    await PATCH(request, makeParams('task-id-999'));

    expect(mockSupabase.schema).toHaveBeenCalledWith('taskmanager');
    expect(chain.from).toHaveBeenCalledWith('tasks');
    expect(chain.update).toHaveBeenCalledWith({ status: 'done' });
    expect(chain.eq).toHaveBeenCalledWith('id', 'task-id-999');
    expect(chain.select).toHaveBeenCalledWith('*');
    expect(chain.single).toHaveBeenCalled();
  });
});
