import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

/**
 * Next.js middleware entry point.
 * Delegates all session refresh and route protection logic to updateSession.
 *
 * Runs on every request except static assets and image files (see config.matcher).
 */
export async function middleware(request: NextRequest): Promise<ReturnType<typeof updateSession>> {
  return updateSession(request)
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
