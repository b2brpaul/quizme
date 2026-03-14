import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { LoginButton } from "@/components/auth/login-button"
import { Brain, Zap, BarChart2 } from "lucide-react"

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
          <span className="text-2xl font-bold tracking-tight">QuizMe</span>
        </div>

        <div className="space-y-10">
          <div>
            <p className="text-indigo-300 text-sm font-semibold uppercase tracking-widest mb-4">
              Science-backed learning
            </p>
            <h1 className="text-5xl font-bold leading-tight mb-5">
              Most knowledge
              <br />
              fades in 24 hours.
              <br />
              <span className="text-indigo-200">Yours won&apos;t.</span>
            </h1>
            <p className="text-indigo-200 text-lg leading-relaxed max-w-sm">
              QuizMe uses the <strong className="text-white">Leitner Box</strong> method —
              the memorization system trusted by medical students, polyglots,
              and top performers worldwide since the 1970s.
            </p>
          </div>

          {/* Leitner visual */}
          <div className="space-y-3">
            <p className="text-indigo-300 text-xs font-semibold uppercase tracking-wider">
              How it works — the 7-box system
            </p>
            <div className="flex items-end gap-1.5">
              {[
                { box: 1, label: "Daily", height: "h-5", opacity: "bg-white/90" },
                { box: 2, label: "2d", height: "h-7", opacity: "bg-white/80" },
                { box: 3, label: "4d", height: "h-9", opacity: "bg-white/70" },
                { box: 4, label: "8d", height: "h-11", opacity: "bg-white/60" },
                { box: 5, label: "16d", height: "h-14", opacity: "bg-white/50" },
                { box: 6, label: "32d", height: "h-16", opacity: "bg-white/40" },
                { box: 7, label: "Mastered", height: "h-20", opacity: "bg-white/30" },
              ].map(({ box, label, height, opacity }) => (
                <div key={box} className="flex flex-col items-center gap-1 flex-1">
                  <div className={`w-full ${height} ${opacity} rounded-t-md flex items-end justify-center pb-1`}>
                    <span className="text-[9px] font-bold text-indigo-900">{box}</span>
                  </div>
                  <span className="text-[9px] text-indigo-300 text-center leading-tight">{label}</span>
                </div>
              ))}
            </div>
            <p className="text-indigo-300 text-xs">
              Ace a card → it moves up. Forget it → back to Box 1.
              Your brain reviews exactly what it needs, when it needs it.
            </p>
          </div>

          {/* Feature pills */}
          <div className="flex flex-wrap gap-2">
            <div className="flex items-center gap-2 bg-white/10 rounded-full px-3 py-1.5">
              <Brain className="w-3.5 h-3.5 text-indigo-200" />
              <span className="text-xs font-medium">Spaced repetition</span>
            </div>
            <div className="flex items-center gap-2 bg-white/10 rounded-full px-3 py-1.5">
              <Zap className="w-3.5 h-3.5 text-indigo-200" />
              <span className="text-xs font-medium">AI answer grading</span>
            </div>
            <div className="flex items-center gap-2 bg-white/10 rounded-full px-3 py-1.5">
              <BarChart2 className="w-3.5 h-3.5 text-indigo-200" />
              <span className="text-xs font-medium">Progress tracking</span>
            </div>
          </div>
        </div>

        <p className="text-indigo-400 text-xs">
          Free to use · Your data stays yours
        </p>
      </div>

      {/* Right panel — login */}
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-gradient-to-b from-indigo-50/40 to-white">
        <div className="w-full max-w-md space-y-8">

          {/* Mobile hero */}
          <div className="lg:hidden text-center space-y-4">
            <div className="flex items-center justify-center gap-3">
              <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center">
                <Brain className="w-6 h-6 text-white" />
              </div>
              <span className="text-2xl font-bold tracking-tight">QuizMe</span>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-foreground leading-tight">
                Stop forgetting.
                <br />
                Start mastering.
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Science-backed flashcards with AI grading and spaced repetition.
              </p>
            </div>
          </div>

          {/* Login card */}
          <div className="space-y-3">
            <div className="hidden lg:block">
              <h2 className="text-3xl font-bold text-foreground">Ready to start?</h2>
              <p className="mt-1.5 text-muted-foreground">
                Join thousands of learners who remember more with less effort.
              </p>
            </div>

            <div className="bg-card border border-border rounded-xl p-8 shadow-sm space-y-5">
              <div className="space-y-1 text-center">
                <p className="font-semibold text-sm">
                  One click to unlock your memory potential
                </p>
                <p className="text-xs text-muted-foreground">
                  No credit card. No setup. Just start learning.
                </p>
              </div>

              <LoginButton />

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">
                    Secure · free · instant
                  </span>
                </div>
              </div>

              <p className="text-xs text-center text-muted-foreground">
                By signing in, you agree to our terms of service. Your data is
                stored securely with Supabase.
              </p>
            </div>
          </div>

          {/* Mobile social proof pills */}
          <div className="lg:hidden flex flex-wrap justify-center gap-2">
            <div className="flex items-center gap-1.5 bg-indigo-50 rounded-full px-3 py-1.5">
              <Brain className="w-3 h-3 text-indigo-600" />
              <span className="text-xs font-medium text-indigo-700">Leitner system</span>
            </div>
            <div className="flex items-center gap-1.5 bg-indigo-50 rounded-full px-3 py-1.5">
              <Zap className="w-3 h-3 text-indigo-600" />
              <span className="text-xs font-medium text-indigo-700">AI grading</span>
            </div>
            <div className="flex items-center gap-1.5 bg-indigo-50 rounded-full px-3 py-1.5">
              <BarChart2 className="w-3 h-3 text-indigo-600" />
              <span className="text-xs font-medium text-indigo-700">5 min/day</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
