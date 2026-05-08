// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the supabase/server module before importing the route.
// The factory is hoisted — do NOT reference variables declared outside it.
vi.mock('@/lib/supabase/server', () => ({
  createServerClient: vi.fn(),
}));

import { GET, POST } from './route';
import { createServerClient } from '@/lib/supabase/server';
import type { Task } from '@/lib/database.types';

const mockCreateServerClient = createServerClient as ReturnType<typeof vi.fn>;

const MOCK_USER_ID = 'user-uuid-123';

/**
 * Build a mock Supabase query chain that resolves to `result` at the terminal
 * step (.order for SELECT, .single for INSERT).
 */
function buildChain(result: { data: Task[] | Task | null; error: unknown }): {
  from: ReturnType<typeof vi.fn>;
  select: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
  insert: ReturnType<typeof vi.fn>;
  single: ReturnType<typeof vi.fn>;
} {
  const chain = {
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue(result),
    insert: vi.fn().mockReturnThis(),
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
  chain?: ReturnType<typeof buildChain>,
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

beforeEach(() => {
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// GET /api/tasks
// ---------------------------------------------------------------------------

describe('GET /api/tasks', () => {
  it('returns 401 with no session', async () => {
    mockCreateServerClient.mockResolvedValue(buildClient(null));

    const response = await GET();

    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body).toEqual({ error: 'Unauthorized' });
  });

  it('returns 200 with an empty array when there are no tasks', async () => {
    const chain = buildChain({ data: [], error: null });
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }, chain));

    const response = await GET();

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual([]);
  });

  it('returns 200 with tasks ordered by created_at DESC', async () => {
    const tasks: Task[] = [
      { id: '2', title: 'Newer task', description: null, status: 'todo', created_at: '2026-05-08T10:00:00Z', created_by: MOCK_USER_ID, assigned_to: null, updated_at: '2026-05-08T10:00:00Z' },
      { id: '1', title: 'Older task', description: null, status: 'todo', created_at: '2026-05-08T09:00:00Z', created_by: MOCK_USER_ID, assigned_to: null, updated_at: '2026-05-08T09:00:00Z' },
    ];
    const chain = buildChain({ data: tasks, error: null });
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }, chain));

    const response = await GET();

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toHaveLength(2);
    expect(body[0].id).toBe('2');
    expect(body[1].id).toBe('1');
  });

  it('calls supabase with correct schema, table, and order', async () => {
    const chain = buildChain({ data: [], error: null });
    const client = buildClient({ id: MOCK_USER_ID }, chain) as {
      schema: ReturnType<typeof vi.fn>;
    };
    mockCreateServerClient.mockResolvedValue(client);

    await GET();

    expect(client.schema).toHaveBeenCalledWith('taskmanager');
    expect(chain.from).toHaveBeenCalledWith('tasks');
    expect(chain.select).toHaveBeenCalledWith('*');
    expect(chain.order).toHaveBeenCalledWith('created_at', { ascending: false });
  });

  it('returns 500 when Supabase returns an error', async () => {
    const chain = buildChain({ data: null, error: { message: 'DB error' } });
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }, chain));

    const response = await GET();

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: 'Internal server error' });
  });
});

// ---------------------------------------------------------------------------
// POST /api/tasks
// ---------------------------------------------------------------------------

describe('POST /api/tasks', () => {
  it('returns 401 with no session', async () => {
    mockCreateServerClient.mockResolvedValue(buildClient(null));

    const request = new Request('http://localhost/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Some task' }),
    });

    const response = await POST(request);

    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body).toEqual({ error: 'Unauthorized' });
  });

  it('returns 201 with the created task when title is valid', async () => {
    const createdTask: Task = {
      id: 'abc-123',
      title: 'My new task',
      description: null,
      status: 'todo',
      created_at: '2026-05-08T10:00:00Z',
      created_by: MOCK_USER_ID,
      assigned_to: null,
      updated_at: '2026-05-08T10:00:00Z',
    };
    const chain = buildChain({ data: createdTask, error: null });
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }, chain));

    const request = new Request('http://localhost/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'My new task' }),
    });

    const response = await POST(request);

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body).toEqual(createdTask);
    expect(body.status).toBe('todo');
  });

  it('creates task with created_by from session (not from request body)', async () => {
    const createdTask: Task = {
      id: 'abc-safe',
      title: 'Safe task',
      description: null,
      status: 'todo',
      created_at: '2026-05-08T10:00:00Z',
      created_by: MOCK_USER_ID,
      assigned_to: null,
      updated_at: '2026-05-08T10:00:00Z',
    };
    const chain = buildChain({ data: createdTask, error: null });
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }, chain));

    const request = new Request('http://localhost/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Attempt to pass a different created_by from the body — must be ignored
      body: JSON.stringify({ title: 'Safe task', created_by: 'attacker-uuid' }),
    });

    await POST(request);

    const insertArg = chain.insert.mock.calls[0][0];
    expect(insertArg.created_by).toBe(MOCK_USER_ID);
    expect(insertArg.created_by).not.toBe('attacker-uuid');
  });

  it('POST with assigned_to includes it in the insert', async () => {
    const ASSIGNEE_ID = 'assignee-uuid-456';
    const createdTask: Task = {
      id: 'abc-assigned',
      title: 'Assigned task',
      description: null,
      status: 'todo',
      created_at: '2026-05-08T10:00:00Z',
      created_by: MOCK_USER_ID,
      assigned_to: ASSIGNEE_ID,
      updated_at: '2026-05-08T10:00:00Z',
    };
    const chain = buildChain({ data: createdTask, error: null });
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }, chain));

    const request = new Request('http://localhost/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Assigned task', assigned_to: ASSIGNEE_ID }),
    });

    const response = await POST(request);

    expect(response.status).toBe(201);
    const insertArg = chain.insert.mock.calls[0][0];
    expect(insertArg.assigned_to).toBe(ASSIGNEE_ID);
    expect(insertArg.created_by).toBe(MOCK_USER_ID);
  });

  it('POST with assigned_to: null includes it in the insert as null', async () => {
    const createdTask: Task = {
      id: 'abc-unassigned',
      title: 'Unassigned task',
      description: null,
      status: 'todo',
      created_at: '2026-05-08T10:00:00Z',
      created_by: MOCK_USER_ID,
      assigned_to: null,
      updated_at: '2026-05-08T10:00:00Z',
    };
    const chain = buildChain({ data: createdTask, error: null });
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }, chain));

    const request = new Request('http://localhost/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Unassigned task', assigned_to: null }),
    });

    const response = await POST(request);

    expect(response.status).toBe(201);
    const insertArg = chain.insert.mock.calls[0][0];
    expect(insertArg.assigned_to).toBeNull();
  });

  it('hardcodes status as todo and does not accept status from client body', async () => {
    const createdTask: Task = {
      id: 'abc-456',
      title: 'Forced todo task',
      description: null,
      status: 'todo',
      created_at: '2026-05-08T10:00:00Z',
      created_by: MOCK_USER_ID,
      assigned_to: null,
      updated_at: '2026-05-08T10:00:00Z',
    };
    const chain = buildChain({ data: createdTask, error: null });
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }, chain));

    const request = new Request('http://localhost/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Forced todo task', status: 'done' }),
    });

    await POST(request);

    // The insert call must NOT include status: 'done' from client
    const insertArg = chain.insert.mock.calls[0][0];
    expect(insertArg.status).toBe('todo');
  });

  it('returns 201 with the created task when title and description are provided', async () => {
    const createdTask: Task = {
      id: 'abc-789',
      title: 'Task with description',
      description: 'Some details here',
      status: 'todo',
      created_at: '2026-05-08T10:00:00Z',
      created_by: MOCK_USER_ID,
      assigned_to: null,
      updated_at: '2026-05-08T10:00:00Z',
    };
    const chain = buildChain({ data: createdTask, error: null });
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }, chain));

    const request = new Request('http://localhost/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Task with description', description: 'Some details here' }),
    });

    const response = await POST(request);

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.description).toBe('Some details here');
  });

  it('returns 400 with error message when title is empty', async () => {
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }));

    const request = new Request('http://localhost/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '' }),
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body).toEqual({ error: 'Title is required' });
  });

  it('returns 400 with error message when title is whitespace only', async () => {
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }));

    const request = new Request('http://localhost/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '   ' }),
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body).toEqual({ error: 'Title is required' });
  });

  it('does not call supabase schema when title validation fails', async () => {
    const client = buildClient({ id: MOCK_USER_ID }) as { schema: ReturnType<typeof vi.fn> };
    mockCreateServerClient.mockResolvedValue(client);

    const request = new Request('http://localhost/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '' }),
    });

    await POST(request);

    expect(client.schema).not.toHaveBeenCalled();
  });

  it('returns 500 when Supabase insert fails', async () => {
    const chain = buildChain({ data: null, error: { message: 'Insert failed' } });
    mockCreateServerClient.mockResolvedValue(buildClient({ id: MOCK_USER_ID }, chain));

    const request = new Request('http://localhost/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Valid title' }),
    });

    const response = await POST(request);

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: 'Internal server error' });
  });
});
