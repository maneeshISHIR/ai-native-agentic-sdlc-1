import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import AuthForm from './AuthForm'

const mockSignInWithPassword = vi.fn()
const mockSignUp = vi.fn()
const mockPush = vi.fn()

vi.mock('@/lib/supabase/client', () => ({
  createBrowserClient: vi.fn(() => ({
    auth: {
      signInWithPassword: mockSignInWithPassword,
      signUp: mockSignUp,
    },
  })),
}))

vi.mock('next/navigation', () => ({
  useRouter: vi.fn(() => ({ push: mockPush })),
}))

beforeEach(() => {
  mockSignInWithPassword.mockReset()
  mockSignUp.mockReset()
  mockPush.mockReset()
})

describe('AuthForm', () => {
  describe('initial render', () => {
    it('renders sign-in mode by default', () => {
      render(<AuthForm />)
      expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /^sign in$/i })).toBeInTheDocument()
    })

    it('renders email and password fields', () => {
      render(<AuthForm />)
      expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/password/i)).toBeInTheDocument()
    })

    it('shows a toggle link to switch to register mode', () => {
      render(<AuthForm />)
      expect(screen.getByRole('button', { name: /create an account/i })).toBeInTheDocument()
    })
  })

  describe('mode toggle', () => {
    it('switches to register mode when toggle is clicked', async () => {
      const user = userEvent.setup()
      render(<AuthForm />)

      await user.click(screen.getByRole('button', { name: /create an account/i }))

      expect(screen.getByRole('heading', { name: /register/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /^register$/i })).toBeInTheDocument()
    })

    it('shows sign-in toggle button in register mode', async () => {
      const user = userEvent.setup()
      render(<AuthForm />)

      await user.click(screen.getByRole('button', { name: /create an account/i }))

      expect(screen.getByRole('button', { name: /sign in instead/i })).toBeInTheDocument()
    })

    it('clears all fields and errors when mode is toggled', async () => {
      const user = userEvent.setup()
      render(<AuthForm />)

      // Type into fields
      await user.type(screen.getByLabelText(/email/i), 'test@example.com')
      await user.type(screen.getByLabelText(/password/i), 'short')

      // Trigger a validation error
      await user.click(screen.getByRole('button', { name: /^sign in$/i }))
      expect(screen.getAllByRole('alert').length).toBeGreaterThan(0)

      // Toggle mode — fields and errors should clear
      await user.click(screen.getByRole('button', { name: /create an account/i }))

      expect(screen.getByLabelText(/email/i)).toHaveValue('')
      expect(screen.getByLabelText(/password/i)).toHaveValue('')
      expect(screen.queryAllByRole('alert')).toHaveLength(0)
    })
  })

  describe('client-side validation', () => {
    it('shows email validation error and does not call Supabase when email is empty', async () => {
      const user = userEvent.setup()
      render(<AuthForm />)

      await user.type(screen.getByLabelText(/password/i), 'password123')
      await user.click(screen.getByRole('button', { name: /^sign in$/i }))

      expect(screen.getByText(/email is required/i)).toBeInTheDocument()
      expect(mockSignInWithPassword).not.toHaveBeenCalled()
    })

    it('shows password validation error and does not call Supabase when password is empty', async () => {
      const user = userEvent.setup()
      render(<AuthForm />)

      await user.type(screen.getByLabelText(/email/i), 'test@example.com')
      await user.click(screen.getByRole('button', { name: /^sign in$/i }))

      expect(screen.getByText(/password is required/i)).toBeInTheDocument()
      expect(mockSignInWithPassword).not.toHaveBeenCalled()
    })

    it('shows password length error and does not call Supabase when password is < 8 characters', async () => {
      const user = userEvent.setup()
      render(<AuthForm />)

      await user.type(screen.getByLabelText(/email/i), 'test@example.com')
      await user.type(screen.getByLabelText(/password/i), 'short')
      await user.click(screen.getByRole('button', { name: /^sign in$/i }))

      expect(screen.getByText(/password must be at least 8 characters/i)).toBeInTheDocument()
      expect(mockSignInWithPassword).not.toHaveBeenCalled()
    })

    it('shows both field errors when both email and password are empty', async () => {
      const user = userEvent.setup()
      render(<AuthForm />)

      await user.click(screen.getByRole('button', { name: /^sign in$/i }))

      expect(screen.getByText(/email is required/i)).toBeInTheDocument()
      expect(screen.getByText(/password is required/i)).toBeInTheDocument()
      expect(mockSignInWithPassword).not.toHaveBeenCalled()
    })
  })

  describe('sign-in mode submission', () => {
    it('calls signInWithPassword with valid credentials', async () => {
      const user = userEvent.setup()
      mockSignInWithPassword.mockResolvedValue({ data: { user: {} }, error: null })
      render(<AuthForm />)

      await user.type(screen.getByLabelText(/email/i), 'test@example.com')
      await user.type(screen.getByLabelText(/password/i), 'password123')
      await user.click(screen.getByRole('button', { name: /^sign in$/i }))

      await waitFor(() => {
        expect(mockSignInWithPassword).toHaveBeenCalledWith({
          email: 'test@example.com',
          password: 'password123',
        })
      })
    })

    it('calls router.push("/") on successful sign-in', async () => {
      const user = userEvent.setup()
      mockSignInWithPassword.mockResolvedValue({ data: { user: {} }, error: null })
      render(<AuthForm />)

      await user.type(screen.getByLabelText(/email/i), 'test@example.com')
      await user.type(screen.getByLabelText(/password/i), 'password123')
      await user.click(screen.getByRole('button', { name: /^sign in$/i }))

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/')
      })
    })

    it('displays auth error message and preserves field values when sign-in fails', async () => {
      const user = userEvent.setup()
      mockSignInWithPassword.mockResolvedValue({
        data: { user: null },
        error: { message: 'Invalid login credentials', name: 'AuthApiError', status: 400 },
      })
      render(<AuthForm />)

      await user.type(screen.getByLabelText(/email/i), 'test@example.com')
      await user.type(screen.getByLabelText(/password/i), 'wrongpassword')
      await user.click(screen.getByRole('button', { name: /^sign in$/i }))

      await waitFor(() => {
        expect(screen.getByText(/invalid login credentials/i)).toBeInTheDocument()
      })

      // Field values preserved
      expect(screen.getByLabelText(/email/i)).toHaveValue('test@example.com')
      expect(screen.getByLabelText(/password/i)).toHaveValue('wrongpassword')
      expect(mockPush).not.toHaveBeenCalled()
    })

    it('does not call signUp in sign-in mode', async () => {
      const user = userEvent.setup()
      mockSignInWithPassword.mockResolvedValue({ data: { user: {} }, error: null })
      render(<AuthForm />)

      await user.type(screen.getByLabelText(/email/i), 'test@example.com')
      await user.type(screen.getByLabelText(/password/i), 'password123')
      await user.click(screen.getByRole('button', { name: /^sign in$/i }))

      await waitFor(() => {
        expect(mockSignInWithPassword).toHaveBeenCalled()
      })
      expect(mockSignUp).not.toHaveBeenCalled()
    })
  })

  describe('register mode submission', () => {
    it('calls signUp in register mode', async () => {
      const user = userEvent.setup()
      mockSignUp.mockResolvedValue({ data: { user: {} }, error: null })
      render(<AuthForm />)

      // Switch to register mode
      await user.click(screen.getByRole('button', { name: /create an account/i }))

      await user.type(screen.getByLabelText(/email/i), 'newuser@example.com')
      await user.type(screen.getByLabelText(/password/i), 'newpassword')
      await user.click(screen.getByRole('button', { name: /^register$/i }))

      await waitFor(() => {
        expect(mockSignUp).toHaveBeenCalledWith({
          email: 'newuser@example.com',
          password: 'newpassword',
        })
      })
    })

    it('does not call signInWithPassword in register mode', async () => {
      const user = userEvent.setup()
      mockSignUp.mockResolvedValue({ data: { user: {} }, error: null })
      render(<AuthForm />)

      await user.click(screen.getByRole('button', { name: /create an account/i }))

      await user.type(screen.getByLabelText(/email/i), 'newuser@example.com')
      await user.type(screen.getByLabelText(/password/i), 'newpassword')
      await user.click(screen.getByRole('button', { name: /^register$/i }))

      await waitFor(() => {
        expect(mockSignUp).toHaveBeenCalled()
      })
      expect(mockSignInWithPassword).not.toHaveBeenCalled()
    })

    it('calls router.push("/") on successful registration', async () => {
      const user = userEvent.setup()
      mockSignUp.mockResolvedValue({ data: { user: {} }, error: null })
      render(<AuthForm />)

      await user.click(screen.getByRole('button', { name: /create an account/i }))

      await user.type(screen.getByLabelText(/email/i), 'newuser@example.com')
      await user.type(screen.getByLabelText(/password/i), 'newpassword')
      await user.click(screen.getByRole('button', { name: /^register$/i }))

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/')
      })
    })

    it('displays auth error and preserves field values when registration fails', async () => {
      const user = userEvent.setup()
      mockSignUp.mockResolvedValue({
        data: { user: null },
        error: { message: 'User already registered', name: 'AuthApiError', status: 422 },
      })
      render(<AuthForm />)

      await user.click(screen.getByRole('button', { name: /create an account/i }))

      await user.type(screen.getByLabelText(/email/i), 'existing@example.com')
      await user.type(screen.getByLabelText(/password/i), 'password123')
      await user.click(screen.getByRole('button', { name: /^register$/i }))

      await waitFor(() => {
        expect(screen.getByText(/user already registered/i)).toBeInTheDocument()
      })

      // Field values preserved
      expect(screen.getByLabelText(/email/i)).toHaveValue('existing@example.com')
      expect(screen.getByLabelText(/password/i)).toHaveValue('password123')
      expect(mockPush).not.toHaveBeenCalled()
    })
  })
})
