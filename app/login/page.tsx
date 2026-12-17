import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { LoginButton } from "@/components/auth/login-button"
import { LocaleSwitcher } from "@/components/i18n/locale-switcher"
import { getI18n } from "@/lib/i18n/server"
import { KeeplaMark } from "@/components/brand/logo"
import { maskPassage, LEVELS } from "@/lib/par-coeur"
import { BookOpen, CalendarCheck, Check, ChevronRight, ClipboardPaste, GraduationCap, Repeat } from "lucide-react"

export default async function LoginPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user) redirect("/dashboard")

  const { dict } = await getI18n()
  const L = dict.landing

  const terms = (
    <p className="text-[11px] text-center text-slate-400 leading-relaxed">
      {L.loginCard.termsA}
      <a href="/legal/terms" className="underline hover:text-slate-600">{L.loginCard.termsLink}</a>
      {L.loginCard.termsB}
      <a href="/legal/privacy" className="underline hover:text-slate-600">{L.loginCard.privacyLink}</a>
      {L.loginCard.termsC}
      <br />
      {L.loginCard.dataNote}
    </p>
  )

  const stepIcons = [ClipboardPaste, Repeat, CalendarCheck]

  return (
    <div className="min-h-screen bg-white text-slate-900 antialiased">
      <nav className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <KeeplaMark className="w-8 h-8" />
            <span className="text-lg font-bold tracking-tight">Keepla</span>
            <span className="ml-1 hidden sm:inline-flex items-center bg-amber-50 text-amber-700 text-[11px] font-bold px-2 py-0.5 rounded-full border border-amber-200">
              {L.beta.badge}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <LocaleSwitcher variant="default" />
            <a
              href="#start"
              className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors inline-flex items-center gap-1.5"
            >
              {L.nav.start} <ChevronRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid lg:grid-cols-[1fr_360px] gap-12 items-center">
          <div className="space-y-7">
            <div className="flex flex-wrap gap-2">
              {L.hero.uses.map((u) => (
                <span key={u} className="bg-indigo-50 text-indigo-700 text-xs font-semibold px-3 py-1 rounded-full border border-indigo-100">
                  {u}
                </span>
              ))}
            </div>
            <h1 className="text-5xl lg:text-6xl font-extrabold leading-[1.08] tracking-tight">
              {L.hero.title1}
              <br />
              <span className="text-indigo-600">{L.hero.title2}</span>
            </h1>
            <p className="text-lg sm:text-xl text-slate-600 leading-relaxed max-w-lg">{L.hero.sub}</p>
            <div className="flex flex-wrap items-center gap-4">
              <a
                href="#start"
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-7 py-3.5 rounded-xl transition-colors inline-flex items-center gap-2 shadow-lg shadow-indigo-200"
              >
                {L.hero.cta}
                <ChevronRight className="w-4 h-4" />
              </a>
              <span className="text-sm text-slate-400">{L.hero.ctaNote}</span>
            </div>
          </div>

          {/* Demo: the same line at the four levels */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 shadow-xl space-y-3">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-500">{L.demo.title}</p>
            {LEVELS.map((lvl) => (
              <div key={lvl} className="rounded-xl bg-white p-3 border border-slate-100">
                <p className="text-[11px] font-semibold text-indigo-600">
                  {lvl + 1}. {L.demo.levels[lvl]}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-800 min-h-5">
                  {lvl === 3 ? (
                    <span className="text-slate-300">· · ·</span>
                  ) : (
                    maskPassage(L.demo.sample, lvl, 3).map((tok, i) => (
                      <span key={i} className={tok.isWord && tok.hidden ? "text-indigo-400" : ""}>
                        {tok.shown}
                      </span>
                    ))
                  )}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How */}
      <section className="py-16 px-4 sm:px-6 bg-slate-50">
        <div className="max-w-4xl mx-auto space-y-10">
          <div className="text-center space-y-2">
            <p className="text-indigo-600 text-xs font-bold uppercase tracking-widest">{L.how.eyebrow}</p>
            <h2 className="text-3xl lg:text-4xl font-bold">{L.how.title}</h2>
          </div>
          <div className="grid sm:grid-cols-3 gap-6">
            {L.how.steps.map((step, i) => {
              const Icon = stepIcons[i]
              return (
                <div key={i} className="rounded-2xl bg-white p-6 border border-slate-100 space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold">{step.title}</h3>
                  <p className="text-slate-500 text-sm leading-relaxed">{step.body}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Science, with its source */}
      <section className="bg-slate-950 text-white py-16 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto space-y-6">
          <p className="text-indigo-400 text-xs font-bold uppercase tracking-widest">{L.science.eyebrow}</p>
          <h2 className="text-3xl lg:text-4xl font-bold leading-tight">{L.science.title}</h2>
          <p className="text-slate-300 text-lg leading-relaxed">{L.science.body}</p>
          <ul className="grid sm:grid-cols-3 gap-3">
            {L.science.points.map((p) => (
              <li key={p} className="flex items-start gap-2 rounded-xl bg-white/5 p-3 text-sm text-slate-200">
                <Check className="w-4 h-4 mt-0.5 shrink-0 text-indigo-400" />
                {p}
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500">{L.science.source}</p>
        </div>
      </section>

      {/* Exams mode */}
      <section className="py-16 px-4 sm:px-6 bg-white">
        <div className="max-w-4xl mx-auto grid md:grid-cols-[1fr_280px] gap-8 items-center">
          <div className="space-y-4">
            <p className="text-indigo-600 text-xs font-bold uppercase tracking-widest">{L.exams.eyebrow}</p>
            <h2 className="text-2xl lg:text-3xl font-bold flex items-center gap-3">
              <GraduationCap className="w-7 h-7 text-indigo-600 shrink-0" />
              {L.exams.title}
            </h2>
            <p className="text-slate-600 leading-relaxed">{L.exams.body}</p>
          </div>
          <ul className="space-y-2">
            {L.exams.points.map((p) => (
              <li key={p} className="flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm font-medium">
                <BookOpen className="w-4 h-4 text-indigo-600 shrink-0" />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Beta + sign in */}
      <section id="start" className="bg-indigo-600 py-20 px-4 sm:px-6">
        <div className="max-w-md mx-auto text-center space-y-6">
          <h2 className="text-3xl lg:text-4xl font-bold text-white leading-tight">
            {L.bottomCta.titleA}
            <br />
            {L.bottomCta.titleB}
          </h2>
          <p className="text-indigo-100">{L.beta.body}</p>
          <div className="bg-white rounded-2xl p-7 space-y-4 shadow-2xl">
            <div className="space-y-1">
              <p className="text-lg font-bold">{L.loginCard.title}</p>
              <p className="text-sm text-slate-500">{L.loginCard.subtitle}</p>
            </div>
            <LoginButton />
            {terms}
          </div>
        </div>
      </section>

      <footer className="bg-slate-950 py-8 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-slate-500 text-sm">
          <div className="flex items-center gap-2">
            <KeeplaMark className="w-6 h-6" />
            <span className="font-semibold text-white">Keepla</span>
          </div>
          <div className="flex items-center gap-4">
            <a href="/legal/terms" className="hover:text-slate-300">{L.footer.terms}</a>
            <a href="/legal/privacy" className="hover:text-slate-300">{L.footer.privacy}</a>
          </div>
          <p>{L.footer.made}</p>
        </div>
      </footer>
    </div>
  )
}
