// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the supabase module before importing the route
vi.mock('@/lib/supabase', () => ({
  supabase: {
    schema: vi.fn(),
  },
}));

import { GET, POST } from './route';
import { supabase } from '@/lib/supabase';
import type { Task } from '@/lib/database.types';

const mockSupabase = supabase as unknown as {
  schema: ReturnType<typeof vi.fn>;
};

function buildChain(result: { data: Task[] | Task | null; error: unknown }): unknown {
  const chain = {
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue(result),
    insert: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
  return chain;
}

beforeEach(() => {
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// GET /api/tasks
// ---------------------------------------------------------------------------

describe('GET /api/tasks', () => {
  it('returns 200 with an empty array when there are no tasks', async () => {
    const chain = buildChain({ data: [], error: null });
    mockSupabase.schema.mockReturnValue(chain);

    const response = await GET(new Request('http://localhost/api/tasks'));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual([]);
  });

  it('returns 200 with tasks ordered by created_at DESC', async () => {
    const tasks: Task[] = [
      { id: '2', title: 'Newer task', description: null, status: 'todo', created_at: '2026-05-08T10:00:00Z', created_by: null, assigned_to: null, updated_at: '2026-05-08T10:00:00Z' },
      { id: '1', title: 'Older task', description: null, status: 'todo', created_at: '2026-05-08T09:00:00Z', created_by: null, assigned_to: null, updated_at: '2026-05-08T09:00:00Z' },
    ];
    const chain = buildChain({ data: tasks, error: null });
    mockSupabase.schema.mockReturnValue(chain);

    const response = await GET(new Request('http://localhost/api/tasks'));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toHaveLength(2);
    expect(body[0].id).toBe('2');
    expect(body[1].id).toBe('1');
  });

  it('calls supabase with correct schema, table, and order', async () => {
    const chain = buildChain({ data: [], error: null }) as {
      from: ReturnType<typeof vi.fn>;
      select: ReturnType<typeof vi.fn>;
      order: ReturnType<typeof vi.fn>;
    };
    mockSupabase.schema.mockReturnValue(chain);

    await GET(new Request('http://localhost/api/tasks'));

    expect(mockSupabase.schema).toHaveBeenCalledWith('taskmanager');
    expect(chain.from).toHaveBeenCalledWith('tasks');
    expect(chain.select).toHaveBeenCalledWith('*');
    expect(chain.order).toHaveBeenCalledWith('created_at', { ascending: false });
  });

  it('returns 500 when Supabase returns an error', async () => {
    const chain = buildChain({ data: null, error: { message: 'DB error' } });
    mockSupabase.schema.mockReturnValue(chain);

    const response = await GET(new Request('http://localhost/api/tasks'));

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: 'Internal server error' });
  });
});

// ---------------------------------------------------------------------------
// POST /api/tasks
// ---------------------------------------------------------------------------

describe('POST /api/tasks', () => {
  it('returns 201 with the created task when title is valid', async () => {
    const createdTask: Task = {
      id: 'abc-123',
      title: 'My new task',
      description: null,
      status: 'todo',
      created_at: '2026-05-08T10:00:00Z',
      created_by: null,
      assigned_to: null,
      updated_at: '2026-05-08T10:00:00Z',
    };
    const chain = buildChain({ data: createdTask, error: null });
    mockSupabase.schema.mockReturnValue(chain);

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

  it('hardcodes status as todo and does not accept status from client body', async () => {
    const createdTask: Task = {
      id: 'abc-456',
      title: 'Forced todo task',
      description: null,
      status: 'todo',
      created_at: '2026-05-08T10:00:00Z',
      created_by: null,
      assigned_to: null,
      updated_at: '2026-05-08T10:00:00Z',
    };
    const chain = buildChain({ data: createdTask, error: null }) as {
      from: ReturnType<typeof vi.fn>;
      insert: ReturnType<typeof vi.fn>;
      select: ReturnType<typeof vi.fn>;
      single: ReturnType<typeof vi.fn>;
    };
    mockSupabase.schema.mockReturnValue(chain);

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
      created_by: null,
      assigned_to: null,
      updated_at: '2026-05-08T10:00:00Z',
    };
    const chain = buildChain({ data: createdTask, error: null });
    mockSupabase.schema.mockReturnValue(chain);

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

  it('does not call supabase when title validation fails', async () => {
    const request = new Request('http://localhost/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '' }),
    });

    await POST(request);

    expect(mockSupabase.schema).not.toHaveBeenCalled();
  });

  it('returns 500 when Supabase insert fails', async () => {
    const chain = buildChain({ data: null, error: { message: 'Insert failed' } });
    mockSupabase.schema.mockReturnValue(chain);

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
