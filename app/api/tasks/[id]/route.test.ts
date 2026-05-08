// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the supabase/server module before importing the route.
// The factory is hoisted — do NOT reference variables declared outside it.
vi.mock('@/lib/supabase/server', () => ({
  createServerClient: vi.fn(),
}));

import { PATCH } from './route';
import { createServerClient } from '@/lib/supabase/server';
import type { Task } from '@/lib/database.types';

const mockCreateServerClient = createServerClient as ReturnType<typeof vi.fn>;

const MOCK_USER_ID = 'user-uuid-123';
const MOCK_TASK_ID = 'abc-123';

/**
 * Build a mock Supabase PATCH chain that resolves to `result` at .single().
 */
function buildPatchChain(result: { data: Task | null; error: unknown }): {
  from: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  select: ReturnType<typeof vi.fn>;
  single: ReturnType<typeof vi.fn>;
} {
  const chain = {
    from: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
  return chain;
}

/**
 * Return a mock supabase client where getUser resolves with the given user and
 * schema() returns the provided chain.
 */
function buildClient(
  user: { id: string } | null,
  chain?: ReturnType<typeof buildPatchChain>,
): object {
  const mockSchema = chain
    ? vi.fn().mockReturnValue(chain)
    : vi.fn();

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user } }),
    },
    schema: mockSchema,
  };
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
  // -------------------------------------------------------------------------
  // Authentication
  // -------------------------------------------------------------------------

  it('returns 401 with no session', async () => {
    mockCreateServerClient.mockResolvedValue(buildClient(null));

    const request = new Request(`http://localhost/api/tasks/${MOCK_TASK_ID}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'done' }),
    });

    const response = await PATCH(request, makeParams(MOCK_TASK_ID));

    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body).toEqual({ error: 'Unauthorized' });
  });

  // -------------------------------------------------------------------------
  // Sprint 1 backward-compat: { status: 'done' }
  // -------------------------------------------------------------------------

  it('returns 200 with the updated task when a valid id is provided (status: done)', async () => {
    const updatedTask: Task = {
      id: MOCK_TASK_ID,
      title: 'My task',
      description: null,
      status: 'done',
      created_at: '2026-05-08T10:00:00Z',
      created_by: MOCK_USER_ID,
      assigned_to: null,
      updated_at: '2026-05-08T10:00:00Z',
    };
    const chain = buildPatchChain({ data: updatedTask, error: null });
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }, chain));

    const request = new Request(`http://localhost/api/tasks/${MOCK_TASK_ID}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'done' }),
    });

    const response = await PATCH(request, makeParams(MOCK_TASK_ID));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual(updatedTask);
    expect(body.status).toBe('done');
  });

  it('applies only { status: done } as update payload and ignores other body fields', async () => {
    const updatedTask: Task = {
      id: MOCK_TASK_ID,
      title: 'My task',
      description: null,
      status: 'done',
      created_at: '2026-05-08T10:00:00Z',
      created_by: MOCK_USER_ID,
      assigned_to: null,
      updated_at: '2026-05-08T10:00:00Z',
    };
    const chain = buildPatchChain({ data: updatedTask, error: null });
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }, chain));

    const request = new Request(`http://localhost/api/tasks/${MOCK_TASK_ID}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'done', title: 'hacked title', description: 'injected' }),
    });

    await PATCH(request, makeParams(MOCK_TASK_ID));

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
      created_by: MOCK_USER_ID,
      assigned_to: null,
      updated_at: '2026-05-08T10:00:00Z',
    };
    const chain = buildPatchChain({ data: updatedTask, error: null });
    const client = buildClient({ id: MOCK_USER_ID }, chain) as {
      schema: ReturnType<typeof vi.fn>;
    };
    mockCreateServerClient.mockResolvedValue(client);

    const request = new Request('http://localhost/api/tasks/task-id-999', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'done' }),
    });

    await PATCH(request, makeParams('task-id-999'));

    expect(client.schema).toHaveBeenCalledWith('taskmanager');
    expect(chain.from).toHaveBeenCalledWith('tasks');
    expect(chain.update).toHaveBeenCalledWith({ status: 'done' });
    expect(chain.eq).toHaveBeenCalledWith('id', 'task-id-999');
    expect(chain.select).toHaveBeenCalledWith('*');
    expect(chain.single).toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // assigned_to updates (Sprint 2)
  // -------------------------------------------------------------------------

  it('updates assigned_to to a UUID string', async () => {
    const ASSIGNEE_ID = 'assignee-uuid-456';
    const updatedTask: Task = {
      id: MOCK_TASK_ID,
      title: 'My task',
      description: null,
      status: 'todo',
      created_at: '2026-05-08T10:00:00Z',
      created_by: MOCK_USER_ID,
      assigned_to: ASSIGNEE_ID,
      updated_at: '2026-05-08T10:01:00Z',
    };
    const chain = buildPatchChain({ data: updatedTask, error: null });
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }, chain));

    const request = new Request(`http://localhost/api/tasks/${MOCK_TASK_ID}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assigned_to: ASSIGNEE_ID }),
    });

    const response = await PATCH(request, makeParams(MOCK_TASK_ID));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.assigned_to).toBe(ASSIGNEE_ID);

    // Must pass { assigned_to: ASSIGNEE_ID } to update — not { status: 'done' }
    const updateArg = chain.update.mock.calls[0][0];
    expect(updateArg).toEqual({ assigned_to: ASSIGNEE_ID });
    expect(updateArg.status).toBeUndefined();
  });

  it('updates assigned_to to null (remove assignee)', async () => {
    const updatedTask: Task = {
      id: MOCK_TASK_ID,
      title: 'My task',
      description: null,
      status: 'todo',
      created_at: '2026-05-08T10:00:00Z',
      created_by: MOCK_USER_ID,
      assigned_to: null,
      updated_at: '2026-05-08T10:01:00Z',
    };
    const chain = buildPatchChain({ data: updatedTask, error: null });
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }, chain));

    const request = new Request(`http://localhost/api/tasks/${MOCK_TASK_ID}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assigned_to: null }),
    });

    const response = await PATCH(request, makeParams(MOCK_TASK_ID));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.assigned_to).toBeNull();

    // Must pass { assigned_to: null } to update
    const updateArg = chain.update.mock.calls[0][0];
    expect(updateArg).toEqual({ assigned_to: null });
    expect(updateArg.status).toBeUndefined();
  });

  // -------------------------------------------------------------------------
  // Request body validation (discriminated union)
  // -------------------------------------------------------------------------

  it('returns 400 when body contains both status and assigned_to', async () => {
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }));

    const request = new Request(`http://localhost/api/tasks/${MOCK_TASK_ID}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'done', assigned_to: 'some-uuid' }),
    });

    const response = await PATCH(request, makeParams(MOCK_TASK_ID));

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body).toHaveProperty('error');
  });

  it('returns 400 when body contains neither status nor assigned_to', async () => {
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }));

    const request = new Request(`http://localhost/api/tasks/${MOCK_TASK_ID}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'irrelevant field' }),
    });

    const response = await PATCH(request, makeParams(MOCK_TASK_ID));

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body).toHaveProperty('error');
  });

  // -------------------------------------------------------------------------
  // RLS / not-found scenarios
  // -------------------------------------------------------------------------

  it('returns 404 with error body when the task is not visible to caller (PGRST116)', async () => {
    const chain = buildPatchChain({
      data: null,
      error: { code: 'PGRST116', message: 'Row not found' },
    });
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }, chain));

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

  it('returns 500 when Supabase returns a non-PGRST116 error', async () => {
    const chain = buildPatchChain({
      data: null,
      error: { code: 'PGRST500', message: 'Internal DB error' },
    });
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }, chain));

    const request = new Request(`http://localhost/api/tasks/${MOCK_TASK_ID}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'done' }),
    });

    const response = await PATCH(request, makeParams(MOCK_TASK_ID));

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: 'Internal server error' });
  });
});
