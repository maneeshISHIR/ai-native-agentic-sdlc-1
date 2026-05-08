import { createServerClient } from '@supabase/ssr'
import { NextRequest, NextResponse } from 'next/server'

/**
 * Refreshes the Supabase session on every request and redirects
 * unauthenticated visitors to /login.
 *
 * Uses createServerClient directly from @supabase/ssr (NOT from lib/supabase/server.ts)
 * because middleware needs special cookie handling — it must both read and write cookies
 * on the request AND the response.
 *
 * IMPORTANT: Always calls getUser() — NEVER getSession() — to validate the JWT
 * server-side against the Supabase Auth service.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          )
        },
      },
    },
  )

  // IMPORTANT: Always use getUser() — NEVER getSession().
  // getUser() validates the JWT against the Supabase Auth server on every call.
  // getSession() only reads cookies without server-side revalidation.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl
  const isPublicPath = pathname === '/login' || pathname.startsWith('/auth')

  if (!user && !isPublicPath) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = '/login'
    const redirectResponse = NextResponse.redirect(redirectUrl, { status: 302 })
    redirectResponse.headers.set('Cache-Control', 'private, no-store')
    return redirectResponse
  }

  supabaseResponse.headers.set('Cache-Control', 'private, no-store')
  return supabaseResponse
}
