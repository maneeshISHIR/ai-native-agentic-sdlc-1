// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Use vi.hoisted so mock functions are available before vi.mock factory hoisting
const { mockGetUser, mockListUsers } = vi.hoisted(() => ({
  mockGetUser: vi.fn(),
  mockListUsers: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: vi.fn().mockResolvedValue({
    auth: { getUser: mockGetUser },
  }),
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(() => ({
    auth: { admin: { listUsers: mockListUsers } },
  })),
}));

import { GET } from './route';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('GET /api/users', () => {
  it('returns 401 with { error: "Unauthorized" } when there is no session', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const response = await GET();

    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body).toEqual({ error: 'Unauthorized' });
    // listUsers must NOT be called when unauthenticated
    expect(mockListUsers).not.toHaveBeenCalled();
  });

  it('returns 200 with array of { id, email } objects when session is valid', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'alice@example.com' } },
      error: null,
    });

    mockListUsers.mockResolvedValue({
      data: {
        users: [
          {
            id: 'user-1',
            email: 'alice@example.com',
            aud: 'authenticated',
            role: 'authenticated',
            created_at: '2026-01-01T00:00:00Z',
            app_metadata: {},
            user_metadata: {},
            identities: [],
          },
          {
            id: 'user-2',
            email: 'bob@example.com',
            aud: 'authenticated',
            role: 'authenticated',
            created_at: '2026-01-02T00:00:00Z',
            app_metadata: {},
            user_metadata: {},
            identities: [],
          },
        ],
      },
      error: null,
    });

    const response = await GET();

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual([
      { id: 'user-1', email: 'alice@example.com' },
      { id: 'user-2', email: 'bob@example.com' },
    ]);
    // Ensure no sensitive fields are present
    body.forEach((user: Record<string, unknown>) => {
      expect(Object.keys(user)).toEqual(['id', 'email']);
    });
  });

  it('returns 500 when listUsers fails', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'alice@example.com' } },
      error: null,
    });

    mockListUsers.mockResolvedValue({
      data: null,
      error: { message: 'Admin API error' },
    });

    const response = await GET();

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: 'Failed to fetch users' });
  });
});
