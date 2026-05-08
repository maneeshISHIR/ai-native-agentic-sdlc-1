import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import LoginPage from './page'

// Mock AuthForm since it's a client component with its own tests
vi.mock('@/components/AuthForm', () => ({
  default: () => <div data-testid="auth-form">AuthForm</div>,
}))

describe('LoginPage', () => {
  it('renders the AuthForm component', () => {
    render(<LoginPage />)
    expect(screen.getByTestId('auth-form')).toBeInTheDocument()
  })

  it('renders as a main element wrapping AuthForm', () => {
    render(<LoginPage />)
    expect(screen.getByRole('main')).toBeInTheDocument()
  })
})
