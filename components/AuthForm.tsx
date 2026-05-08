'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@/lib/supabase/client'
import type { AuthError } from '@supabase/supabase-js'

type Mode = 'signin' | 'register'

export default function AuthForm(): JSX.Element {
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState<string>('')
  const [password, setPassword] = useState<string>('')
  const [emailError, setEmailError] = useState<string>('')
  const [passwordError, setPasswordError] = useState<string>('')
  const [formError, setFormError] = useState<string>('')
  const router = useRouter()

  const handleModeToggle = (): void => {
    setMode((m) => (m === 'signin' ? 'register' : 'signin'))
    setEmail('')
    setPassword('')
    setEmailError('')
    setPasswordError('')
    setFormError('')
  }

  const validate = (): boolean => {
    let valid = true
    if (!email) {
      setEmailError('Email is required')
      valid = false
    } else {
      setEmailError('')
    }
    if (!password) {
      setPasswordError('Password is required')
      valid = false
    } else if (password.length < 8) {
      setPasswordError('Password must be at least 8 characters')
      valid = false
    } else {
      setPasswordError('')
    }
    return valid
  }

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!validate()) return

    const supabase = createBrowserClient()
    let error: AuthError | null = null

    if (mode === 'signin') {
      const result = await supabase.auth.signInWithPassword({ email, password })
      error = result.error
    } else {
      const result = await supabase.auth.signUp({ email, password })
      error = result.error
    }

    if (error) {
      setFormError(error.message)
      return
    }
    router.push('/')
  }

  return (
    <form onSubmit={handleSubmit}>
      <h1>{mode === 'signin' ? 'Sign In' : 'Register'}</h1>
      <div>
        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          aria-label="Email"
        />
        {emailError && <span role="alert">{emailError}</span>}
      </div>
      <div>
        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          aria-label="Password"
        />
        {passwordError && <span role="alert">{passwordError}</span>}
      </div>
      {formError && <div role="alert">{formError}</div>}
      <button type="submit">{mode === 'signin' ? 'Sign In' : 'Register'}</button>
      <button type="button" onClick={handleModeToggle}>
        {mode === 'signin' ? 'Create an account' : 'Sign in instead'}
      </button>
    </form>
  )
}
