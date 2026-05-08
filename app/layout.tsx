import type { Metadata } from 'next'
import { headers } from 'next/headers'
import AppHeader from '@/components/AppHeader'
import { createServerClient } from '@/lib/supabase/server'
import './globals.css'

export const metadata: Metadata = {
  title: 'Task Manager',
  description: 'A shared task management application',
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>): Promise<React.JSX.Element> {
  // Detect current pathname via the x-pathname header forwarded by middleware.
  // This is reliable on both full-page SSR loads and RSC client-side navigations,
  // unlike the 'next-url' header which is only set during RSC navigations.
  const headersList = await headers()
  const pathname = headersList.get('x-pathname') ?? ''
  const isLoginPage = pathname === '/login'

  // Read the server-side session. Only render AppHeader when a user is
  // authenticated and the current route is not the login page.
  let userEmail: string | null = null
  if (!isLoginPage) {
    const supabase = await createServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    userEmail = user?.email ?? null
  }

  return (
    <html lang="en">
      <body>
        {userEmail !== null && !isLoginPage && (
          <AppHeader userEmail={userEmail} />
        )}
        {children}
      </body>
    </html>
  )
}
