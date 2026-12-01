import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Refresh the session — do NOT remove this.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Capture the ?via= invite channel into a long-lived cookie so it survives
  // the Google OAuth round-trip (channel attribution, migration 005)
  const via = request.nextUrl.searchParams.get('via')
  const viaCookie =
    via && /^[a-z0-9-]{1,64}$/i.test(via)
      ? { name: 'qm_via', value: via, maxAge: 60 * 60 * 24 * 30, path: '/', sameSite: 'lax' as const }
      : null

  // Redirect unauthenticated users away from protected routes
  if (
    !user &&
    !request.nextUrl.pathname.startsWith('/api/') &&
    !request.nextUrl.pathname.startsWith('/login') &&
    !request.nextUrl.pathname.startsWith('/auth') &&
    !request.nextUrl.pathname.startsWith('/legal') &&
    request.nextUrl.pathname !== '/'
  ) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    const redirectResponse = NextResponse.redirect(url)
    if (viaCookie) redirectResponse.cookies.set(viaCookie)
    return redirectResponse
  }

  if (viaCookie) {
    supabaseResponse.cookies.set(viaCookie)
  }

  return supabaseResponse
}
