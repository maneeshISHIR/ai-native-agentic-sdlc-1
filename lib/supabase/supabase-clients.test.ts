import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';

// Mock environment variables
vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://test.supabase.co');
vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'test-anon-key');
vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service-role-key');

// Capture the cookies config passed to @supabase/ssr's createServerClient
let capturedCookiesConfig: {
  getAll: () => Array<{ name: string; value: string }>;
  setAll: (
    cookies: Array<{
      name: string;
      value: string;
      options: Record<string, unknown>;
    }>,
  ) => void;
} | null = null;

// Mock @supabase/ssr at module level (hoisted) to capture cookies config
vi.mock('@supabase/ssr', () => ({
  createBrowserClient: vi.fn(
    () =>
      ({
        from: vi.fn(),
        auth: { onAuthStateChange: vi.fn() },
      }) as unknown as SupabaseClient,
  ),
  createServerClient: vi.fn(
    (
      _url: string,
      _key: string,
      opts: {
        cookies: {
          getAll: () => Array<{ name: string; value: string }>;
          setAll: (
            cookies: Array<{
              name: string;
              value: string;
              options: Record<string, unknown>;
            }>,
          ) => void;
        };
      },
    ) => {
      capturedCookiesConfig = opts.cookies;
      return {
        from: vi.fn(),
        auth: { onAuthStateChange: vi.fn() },
      } as unknown as SupabaseClient;
    },
  ),
}));

// Mock next/headers for server client tests
vi.mock('next/headers', () => ({
  cookies: vi.fn().mockResolvedValue({
    getAll: vi.fn().mockReturnValue([]),
    set: vi.fn(),
  }),
}));

describe('createAdminClient', () => {
  it('returns a supabase client with a .from() method', async () => {
    const { createAdminClient } = await import('./admin');
    const client = createAdminClient();
    expect(typeof client.from).toBe('function');
  });

  it('returns a client with .auth property', async () => {
    const { createAdminClient } = await import('./admin');
    const client = createAdminClient();
    expect(client.auth).toBeDefined();
  });
});

describe('createBrowserClient', () => {
  it('returns a supabase client with a .from() method', async () => {
    const { createBrowserClient } = await import('./client');
    const client = createBrowserClient();
    expect(typeof client.from).toBe('function');
  });

  it('returns a client with .auth property', async () => {
    const { createBrowserClient } = await import('./client');
    const client = createBrowserClient();
    expect(client.auth).toBeDefined();
  });
});

describe('createServerClient', () => {
  beforeEach(() => {
    capturedCookiesConfig = null;
  });

  it('returns a supabase client with a .from() method', async () => {
    const { cookies } = await import('next/headers');
    vi.mocked(cookies).mockResolvedValue({
      getAll: vi.fn().mockReturnValue([]),
      set: vi.fn(),
    } as never);

    const { createServerClient } = await import('./server');
    const client = await createServerClient();
    expect(typeof client.from).toBe('function');
    expect(capturedCookiesConfig).not.toBeNull();
  });

  it('returns a client with .auth property', async () => {
    const { cookies } = await import('next/headers');
    vi.mocked(cookies).mockResolvedValue({
      getAll: vi.fn().mockReturnValue([]),
      set: vi.fn(),
    } as never);

    const { createServerClient } = await import('./server');
    const client = await createServerClient();
    expect(client.auth).toBeDefined();
  });

  it('setAll calls cookieStore.set for each cookie', async () => {
    const mockSet = vi.fn();
    const { cookies } = await import('next/headers');
    vi.mocked(cookies).mockResolvedValue({
      getAll: vi.fn().mockReturnValue([]),
      set: mockSet,
    } as never);

    const { createServerClient } = await import('./server');
    await createServerClient();

    // Directly invoke the captured setAll to exercise the function body
    capturedCookiesConfig!.setAll([
      { name: 'sb-token', value: 'abc', options: { httpOnly: true } },
    ]);

    expect(mockSet).toHaveBeenCalledWith('sb-token', 'abc', { httpOnly: true });
  });

  it('setAll silently catches errors from read-only Server Components', async () => {
    const mockSet = vi
      .fn()
      .mockImplementation(() => {
        throw new Error('Cannot set cookies in Server Component');
      });
    const { cookies } = await import('next/headers');
    vi.mocked(cookies).mockResolvedValue({
      getAll: vi.fn().mockReturnValue([]),
      set: mockSet,
    } as never);

    const { createServerClient } = await import('./server');
    await createServerClient();

    // Should NOT throw even though cookieStore.set throws inside setAll
    expect(() =>
      capturedCookiesConfig!.setAll([{ name: 'sb', value: 'x', options: {} }]),
    ).not.toThrow();
  });

  it('getAll delegates to cookieStore.getAll', async () => {
    const mockGetAll = vi
      .fn()
      .mockReturnValue([{ name: 'session', value: 'token123' }]);
    const { cookies } = await import('next/headers');
    vi.mocked(cookies).mockResolvedValue({
      getAll: mockGetAll,
      set: vi.fn(),
    } as never);

    const { createServerClient } = await import('./server');
    await createServerClient();

    const result = capturedCookiesConfig!.getAll();
    expect(mockGetAll).toHaveBeenCalled();
    expect(result).toEqual([{ name: 'session', value: 'token123' }]);
  });
});

describe('supabase singleton (lib/supabase.ts)', () => {
  it('exports a supabase client with a .from() method', async () => {
    const { supabase } = await import('../supabase');
    expect(typeof supabase.from).toBe('function');
  });
});
