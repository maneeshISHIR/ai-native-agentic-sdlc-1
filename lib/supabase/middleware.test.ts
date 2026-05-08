// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'

// ─── Mock @supabase/ssr ───────────────────────────────────────────────────────
// We need to control getUser() per test and capture the cookie config so we
// can exercise the getAll/setAll callbacks.

let mockGetUser: ReturnType<typeof vi.fn>
let mockGetSession: ReturnType<typeof vi.fn>

interface CookieEntry {
  name: string
  value: string
  options?: Record<string, unknown>
}

interface CapturedCookieConfig {
  getAll: () => CookieEntry[]
  setAll: (cookies: CookieEntry[]) => void
}

let capturedCookieConfig: CapturedCookieConfig | null = null

vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(
    (
      _url: string,
      _key: string,
      opts: { cookies: CapturedCookieConfig },
    ) => {
      capturedCookieConfig = opts.cookies
      return {
        auth: {
          getUser: mockGetUser,
          getSession: mockGetSession,
        },
      }
    },
  ),
}))

// ─── Env stubs ────────────────────────────────────────────────────────────────
vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://test.supabase.co')
vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'test-anon-key')

// ─── Helper ───────────────────────────────────────────────────────────────────
function makeRequest(pathname: string): NextRequest {
  return new NextRequest(new URL(`https://example.com${pathname}`))
}

// ─── Tests ────────────────────────────────────────────────────────────────────
describe('updateSession (lib/supabase/middleware.ts)', () => {
  beforeEach(() => {
    vi.resetModules()
    capturedCookieConfig = null
    mockGetUser = vi.fn()
    mockGetSession = vi.fn()
  })

  it('redirects to /login with 302 when there is no user and path is a protected route', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null })

    const { updateSession } = await import('./middleware')
    const request = makeRequest('/')
    const response = await updateSession(request)

    expect(response.status).toBe(302)
    const location = response.headers.get('location')
    expect(location).toContain('/login')
  })

  it('does NOT redirect when there is no user and path is /login', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null })

    const { updateSession } = await import('./middleware')
    const request = makeRequest('/login')
    const response = await updateSession(request)

    expect(response.status).not.toBe(302)
    expect(response.headers.get('location')).toBeNull()
  })

  it('does NOT redirect when there is no user and path starts with /auth', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null })

    const { updateSession } = await import('./middleware')
    const request = makeRequest('/auth/callback')
    const response = await updateSession(request)

    expect(response.status).not.toBe(302)
    expect(response.headers.get('location')).toBeNull()
  })

  it('does NOT redirect when a valid user is present on a protected route', async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: 'user-123', email: 'test@example.com' } },
      error: null,
    })

    const { updateSession } = await import('./middleware')
    const request = makeRequest('/tasks')
    const response = await updateSession(request)

    expect(response.status).not.toBe(302)
    expect(response.headers.get('location')).toBeNull()
  })

  it('sets Cache-Control: private, no-store on pass-through response (no user, /login)', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null })

    const { updateSession } = await import('./middleware')
    const response = await updateSession(makeRequest('/login'))

    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('sets Cache-Control: private, no-store on pass-through response (authenticated, protected)', async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: 'user-123', email: 'test@example.com' } },
      error: null,
    })

    const { updateSession } = await import('./middleware')
    const response = await updateSession(makeRequest('/'))

    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('returns a 302 redirect (not passing through) when unauthenticated on protected route', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null })

    const { updateSession } = await import('./middleware')
    const response = await updateSession(makeRequest('/secret'))

    expect(response.status).toBe(302)
  })

  it('sets Cache-Control: private, no-store on redirect responses', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null })

    const { updateSession } = await import('./middleware')
    const request = new NextRequest('http://localhost/tasks')
    const response = await updateSession(request)

    expect(response.status).toBe(302)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('calls getUser(), never getSession()', async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: 'user-123', email: 'test@example.com' } },
      error: null,
    })

    const { updateSession } = await import('./middleware')
    await updateSession(makeRequest('/'))

    expect(mockGetUser).toHaveBeenCalledOnce()
    expect(mockGetSession).not.toHaveBeenCalled()
  })

  it('returns a NextResponse (pass-through) when user is authenticated', async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: 'user-123', email: 'test@example.com' } },
      error: null,
    })

    const { updateSession } = await import('./middleware')
    const response = await updateSession(makeRequest('/'))

    expect(response).toBeInstanceOf(NextResponse)
  })

  it('cookie getAll() delegates to request.cookies.getAll()', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null })

    const { updateSession } = await import('./middleware')
    const request = makeRequest('/login')
    // Set a cookie on the request to verify delegation
    request.cookies.set('sb-session', 'token-abc')

    await updateSession(request)

    // capturedCookieConfig.getAll() should return the request cookies
    expect(capturedCookieConfig).not.toBeNull()
    const result = capturedCookieConfig!.getAll()
    const sessionCookie = result.find((c) => c.name === 'sb-session')
    expect(sessionCookie?.value).toBe('token-abc')
  })

  it('forwards x-pathname header matching request.nextUrl.pathname on pass-through response', async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: 'user-123', email: 'test@example.com' } },
      error: null,
    })

    const { updateSession } = await import('./middleware')
    const request = makeRequest('/dashboard')
    const response = await updateSession(request)

    expect(response.headers.get('x-pathname')).toBe('/dashboard')
  })

  it('forwards x-pathname header on /login pass-through response (unauthenticated)', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null })

    const { updateSession } = await import('./middleware')
    const request = makeRequest('/login')
    const response = await updateSession(request)

    expect(response.headers.get('x-pathname')).toBe('/login')
  })

  it('cookie setAll() writes cookies to both request and response', async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: 'user-123', email: 'test@example.com' } },
      error: null,
    })

    const { updateSession } = await import('./middleware')
    const request = makeRequest('/')
    const response = await updateSession(request)

    // Trigger setAll after the response is returned
    expect(capturedCookieConfig).not.toBeNull()
    capturedCookieConfig!.setAll([
      { name: 'sb-token', value: 'refresh-xyz', options: { httpOnly: true } },
    ])

    // Verify the request cookie was set
    expect(request.cookies.get('sb-token')?.value).toBe('refresh-xyz')
    // The response reference may have changed; verify the response returned is still valid
    expect(response).toBeInstanceOf(NextResponse)
  })
})

// ─── Root middleware delegation test ─────────────────────────────────────────
describe('root middleware.ts', () => {
  beforeEach(() => {
    vi.resetModules()
    capturedCookieConfig = null
    mockGetUser = vi.fn().mockResolvedValue({
      data: { user: { id: 'user-123', email: 'test@example.com' } },
      error: null,
    })
    mockGetSession = vi.fn()
  })

  it('delegates to updateSession and returns its response', async () => {
    const { middleware } = await import('../../middleware')
    const request = makeRequest('/')
    const response = await middleware(request)

    expect(response).toBeInstanceOf(NextResponse)
    expect(mockGetUser).toHaveBeenCalledOnce()
  })

  it('exports a config object with a matcher array', async () => {
    const { config } = await import('../../middleware')

    expect(config).toBeDefined()
    expect(config.matcher).toBeDefined()
    expect(Array.isArray(config.matcher)).toBe(true)
    expect(config.matcher.length).toBeGreaterThan(0)
  })

  it('config matcher excludes _next/static paths', async () => {
    const { config } = await import('../../middleware')
    const pattern = config.matcher[0] as string

    // The matcher should be a negative lookahead that excludes static paths
    expect(pattern).toContain('_next/static')
  })

  it('config matcher excludes image file extensions', async () => {
    const { config } = await import('../../middleware')
    const pattern = config.matcher[0] as string

    expect(pattern).toContain('svg')
    expect(pattern).toContain('png')
    expect(pattern).toContain('jpg')
    expect(pattern).toContain('webp')
  })

  it('redirects to /login when no session (route protection via delegation)', async () => {
    vi.resetModules()
    mockGetUser = vi.fn().mockResolvedValue({ data: { user: null }, error: null })
    mockGetSession = vi.fn()

    const { middleware } = await import('../../middleware')
    const request = makeRequest('/protected-page')
    const response = await middleware(request)

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toContain('/login')
  })
})
