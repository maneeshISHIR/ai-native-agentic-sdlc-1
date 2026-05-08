'use client'

import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@/lib/supabase/client'

interface AppHeaderProps {
  userEmail: string
}

export default function AppHeader({ userEmail }: AppHeaderProps): JSX.Element {
  const router = useRouter()

  const handleSignOut = async (): Promise<void> => {
    const supabase = createBrowserClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <header>
      <span>{userEmail}</span>
      <button onClick={handleSignOut} type="button">Sign out</button>
    </header>
  )
}
