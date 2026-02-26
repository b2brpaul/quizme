import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { LoginButton } from "@/components/auth/login-button"
import { BookOpen, Brain, Zap } from "lucide-react"

export default async function LoginPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user) {
    redirect("/dashboard/knowledge")
  }

  return (
    <div className="min-h-screen flex">
      {/* Left panel — branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-indigo-600 flex-col justify-between p-12 text-white">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
            <Brain className="w-6 h-6" />
          </div>
          <span className="text-2xl font-bold tracking-tight">QuizzMe</span>
        </div>

        <div className="space-y-8">
          <div>
            <h1 className="text-4xl font-bold leading-tight mb-4">
              Remember everything.
              <br />
              Learn smarter.
            </h1>
            <p className="text-indigo-200 text-lg leading-relaxed">
              QuizzMe uses the proven Leitner Box spaced repetition system to
              help you memorize anything — efficiently and permanently.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <p className="font-semibold">Create flashcards</p>
                <p className="text-indigo-200 text-sm">
                  Build your personal knowledge base with questions and answers.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                <Zap className="w-4 h-4" />
              </div>
              <div>
                <p className="font-semibold">AI-powered evaluation</p>
                <p className="text-indigo-200 text-sm">
                  Claude AI checks your answers intelligently — not just
                  word-for-word matching.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                <Brain className="w-4 h-4" />
              </div>
              <div>
                <p className="font-semibold">Spaced repetition</p>
                <p className="text-indigo-200 text-sm">
                  The Leitner system schedules reviews at scientifically optimal
                  intervals.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-indigo-300 text-sm">
          Built with the Leitner Box methodology — the same system used by
          millions of learners worldwide.
        </p>
      </div>

      {/* Right panel — login form */}
      <div className="flex-1 flex flex-col items-center justify-center p-8">
        <div className="w-full max-w-md space-y-8">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center justify-center gap-3 mb-8">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center">
              <Brain className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-bold tracking-tight">QuizzMe</span>
          </div>

          <div className="text-center lg:text-left">
            <h2 className="text-3xl font-bold text-foreground">Welcome back</h2>
            <p className="mt-2 text-muted-foreground">
              Sign in to your account to continue learning.
            </p>
          </div>

          <div className="bg-card border border-border rounded-xl p-8 shadow-sm space-y-6">
            <LoginButton />

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">
                  Secure authentication
                </span>
              </div>
            </div>

            <p className="text-xs text-center text-muted-foreground">
              By signing in, you agree to our terms of service. Your data is
              stored securely with Supabase.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
