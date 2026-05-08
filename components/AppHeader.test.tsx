import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import AppHeader from './AppHeader'

const mockSignOut = vi.fn().mockResolvedValue({ error: null })
const mockPush = vi.fn()

vi.mock('@/lib/supabase/client', () => ({
  createBrowserClient: vi.fn(() => ({
    auth: { signOut: mockSignOut },
  })),
}))

vi.mock('next/navigation', () => ({
  useRouter: vi.fn(() => ({ push: mockPush })),
}))

beforeEach(() => {
  mockSignOut.mockReset()
  mockSignOut.mockResolvedValue({ error: null })
  mockPush.mockReset()
})

describe('AppHeader', () => {
  it('renders the user email prop', () => {
    render(<AppHeader userEmail="alice@example.com" />)
    expect(screen.getByText('alice@example.com')).toBeInTheDocument()
  })

  it('renders a sign-out button', () => {
    render(<AppHeader userEmail="bob@example.com" />)
    expect(screen.getByRole('button', { name: /sign out/i })).toBeInTheDocument()
  })

  it('calls signOut and redirects to /login when sign-out button is clicked', async () => {
    const user = userEvent.setup()
    render(<AppHeader userEmail="alice@example.com" />)

    await user.click(screen.getByRole('button', { name: /sign out/i }))

    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalledOnce()
      expect(mockPush).toHaveBeenCalledWith('/login')
    })
  })

  it('calls signOut before redirecting', async () => {
    const user = userEvent.setup()
    const callOrder: string[] = []
    mockSignOut.mockImplementation(async () => {
      callOrder.push('signOut')
      return { error: null }
    })
    mockPush.mockImplementation(() => {
      callOrder.push('push')
    })

    render(<AppHeader userEmail="alice@example.com" />)
    await user.click(screen.getByRole('button', { name: /sign out/i }))

    await waitFor(() => {
      expect(callOrder).toEqual(['signOut', 'push'])
    })
  })
})
