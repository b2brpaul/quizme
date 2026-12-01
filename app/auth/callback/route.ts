import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get("code")
  const next = searchParams.get("next") ?? "/dashboard/knowledge"

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      // Attribute the signup to its channel (?via= captured in the
      // qm_via cookie by the middleware). Best-effort: never blocks login.
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        const viaCookie = request.headers
          .get("cookie")
          ?.split(";")
          .map((c) => c.trim())
          .find((c) => c.startsWith("qm_via="))
        const via = viaCookie ? decodeURIComponent(viaCookie.split("=")[1]) : null

        if (user && via && /^[a-z0-9-]{1,64}$/i.test(via)) {
          await supabase
            .from("profiles")
            .update({ signup_channel: via })
            .eq("id", user.id)
            .is("signup_channel", null)
        }
      } catch {
        // ignore: attribution is best-effort
      }

      return NextResponse.redirect(`${origin}${next}`)
    }
  }

  // Return to login page with error
  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`)
}
