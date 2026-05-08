import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock createServerClient from lib/supabase/server
const mockGetUser = vi.fn()
vi.mock('@/lib/supabase/server', () => ({
  createServerClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
  })),
}))

// Mock next/headers — we will override per test
const mockHeadersGet = vi.fn()
vi.mock('next/headers', () => ({
  headers: vi.fn(() => ({
    get: mockHeadersGet,
  })),
  cookies: vi.fn(() => ({
    getAll: vi.fn(() => []),
    set: vi.fn(),
  })),
}))

// Mock AppHeader so we can detect it by role/text without its own deps
vi.mock('@/components/AppHeader', () => ({
  default: ({ userEmail }: { userEmail: string }) => (
    <header data-testid="app-header">
      <span>{userEmail}</span>
    </header>
  ),
}))

// Import AFTER mocks are set up
import RootLayout from './layout'

describe('RootLayout', () => {
  beforeEach(() => {
    mockGetUser.mockReset()
    mockHeadersGet.mockReset()
  })

  describe('authenticated user on a non-login page', () => {
    it('renders AppHeader with the signed-in user email', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: { email: 'alice@example.com' } },
        error: null,
      })
      // Simulate a non-login path via x-pathname header set by middleware
      mockHeadersGet.mockImplementation((key: string) => {
        if (key === 'x-pathname') return '/'
        return null
      })

      const layout = await RootLayout({ children: <div>content</div> })
      render(layout)

      expect(screen.getByTestId('app-header')).toBeInTheDocument()
      expect(screen.getByText('alice@example.com')).toBeInTheDocument()
    })

    it('renders children alongside AppHeader', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: { email: 'alice@example.com' } },
        error: null,
      })
      mockHeadersGet.mockImplementation((key: string) => {
        if (key === 'x-pathname') return '/'
        return null
      })

      const layout = await RootLayout({ children: <div>page content</div> })
      render(layout)

      expect(screen.getByText('page content')).toBeInTheDocument()
    })

    it('shows AppHeader for authenticated user on any non-login path (e.g. /tasks)', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: { email: 'bob@example.com' } },
        error: null,
      })
      mockHeadersGet.mockImplementation((key: string) => {
        if (key === 'x-pathname') return '/tasks'
        return null
      })

      const layout = await RootLayout({ children: <div>tasks content</div> })
      render(layout)

      expect(screen.getByTestId('app-header')).toBeInTheDocument()
      expect(screen.getByText('bob@example.com')).toBeInTheDocument()
    })

    it('shows AppHeader when x-pathname header is null (no header set) and user is authenticated', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: { email: 'carol@example.com' } },
        error: null,
      })
      // x-pathname header not set — middleware may not have run (e.g. static export)
      mockHeadersGet.mockImplementation((_key: string) => null)

      const layout = await RootLayout({ children: <div>fallback content</div> })
      render(layout)

      // Falls back to non-login path (pathname is ''), so AppHeader should show
      expect(screen.getByTestId('app-header')).toBeInTheDocument()
      expect(screen.getByText('carol@example.com')).toBeInTheDocument()
    })
  })

  describe('authenticated user on the /login route', () => {
    it('does NOT render AppHeader on /login even if user is authenticated', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: { email: 'alice@example.com' } },
        error: null,
      })
      mockHeadersGet.mockImplementation((key: string) => {
        if (key === 'x-pathname') return '/login'
        return null
      })

      const layout = await RootLayout({ children: <div>login form</div> })
      render(layout)

      expect(screen.queryByTestId('app-header')).not.toBeInTheDocument()
    })

    it('still renders children on /login', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: { email: 'alice@example.com' } },
        error: null,
      })
      mockHeadersGet.mockImplementation((key: string) => {
        if (key === 'x-pathname') return '/login'
        return null
      })

      const layout = await RootLayout({ children: <div>login form</div> })
      render(layout)

      expect(screen.getByText('login form')).toBeInTheDocument()
    })
  })

  describe('unauthenticated visitor (no session)', () => {
    it('does NOT render AppHeader when there is no session', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: null },
        error: null,
      })
      mockHeadersGet.mockImplementation((key: string) => {
        if (key === 'x-pathname') return '/'
        return null
      })

      const layout = await RootLayout({ children: <div>content</div> })
      render(layout)

      expect(screen.queryByTestId('app-header')).not.toBeInTheDocument()
    })

    it('still renders children when there is no session', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: null },
        error: null,
      })
      mockHeadersGet.mockImplementation((key: string) => {
        if (key === 'x-pathname') return '/'
        return null
      })

      const layout = await RootLayout({ children: <div>content</div> })
      render(layout)

      expect(screen.getByText('content')).toBeInTheDocument()
    })
  })

  describe('getUser error case', () => {
    it('does NOT render AppHeader when getUser returns an error', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: null },
        error: { message: 'Auth error' },
      })
      mockHeadersGet.mockImplementation((key: string) => {
        if (key === 'x-pathname') return '/'
        return null
      })

      const layout = await RootLayout({ children: <div>content</div> })
      render(layout)

      expect(screen.queryByTestId('app-header')).not.toBeInTheDocument()
    })
  })
})
