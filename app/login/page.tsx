import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { LoginButton } from "@/components/auth/login-button"
import { LocaleSwitcher } from "@/components/i18n/locale-switcher"
import { getI18n } from "@/lib/i18n/server"
import { Brain, Zap, FolderOpen, ChevronRight, Layers, Clock, Target, MessageCircleHeart, Check } from "lucide-react"

export default async function LoginPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user) redirect("/dashboard/knowledge")

  const { dict } = await getI18n()
  const L = dict.landing

  return (
    <div className="min-h-screen bg-white text-slate-900 antialiased">

      {/* ── STICKY NAV ───────────────────────────────────────────── */}
      <nav className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
              <Brain className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-bold tracking-tight">QuizMe</span>
            <span className="ml-1 hidden sm:inline-flex items-center gap-1 bg-amber-50 text-amber-700 text-[11px] font-bold px-2 py-0.5 rounded-full border border-amber-200">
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

      {/* ── HERO ─────────────────────────────────────────────────── */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-16 pb-20 lg:pt-24 lg:pb-28">
        <div className="grid lg:grid-cols-[1fr_360px] gap-12 items-center">

          {/* Left — copy */}
          <div className="space-y-8">
            <div className="inline-flex items-center gap-2 bg-indigo-50 text-indigo-700 text-xs font-semibold px-3 py-1.5 rounded-full border border-indigo-100">
              <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse" />
              {L.hero.badge}
            </div>

            <h1 className="text-5xl lg:text-6xl font-extrabold leading-[1.08] tracking-tight">
              {L.hero.title1}<br />
              {L.hero.title2}<br />
              <span className="text-indigo-600">{L.hero.title3}</span>
            </h1>

            <p className="text-xl text-slate-600 leading-relaxed max-w-lg">
              {L.hero.subA}
              <strong className="text-slate-900">{L.hero.subStrong}</strong>
              {L.hero.subB}
              <br />
              <span className="text-slate-500">{L.hero.tagline}</span>
            </p>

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

            {/* Stat strip */}
            <div className="flex items-center gap-6 pt-2 border-t border-slate-100">
              {L.hero.stats.map((s, i) => (
                <div key={i} className="flex items-center gap-6">
                  {i > 0 && <div className="w-px h-8 bg-slate-200" />}
                  <div>
                    <p className="text-2xl font-bold">{s.value}</p>
                    <p className="text-xs text-slate-500 font-medium">{s.label}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right — login card (visible immediately on desktop) */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl p-8 space-y-5 lg:sticky lg:top-24">
            <div className="text-center space-y-1">
              <h2 className="text-xl font-bold">{L.loginCard.title}</h2>
              <p className="text-sm text-slate-500">{L.loginCard.subtitle}</p>
            </div>
            <LoginButton />
            <p className="text-[11px] text-center text-slate-400 leading-relaxed">
              {L.loginCard.termsA}
              <a href="/legal/terms" className="underline hover:text-slate-600">{L.loginCard.termsLink}</a>
              {L.loginCard.termsB}
              <a href="/legal/privacy" className="underline hover:text-slate-600">{L.loginCard.privacyLink}</a>
              {L.loginCard.termsC}<br />
              {L.loginCard.dataNote}
            </p>
          </div>
        </div>
      </section>

      {/* ── EBBINGHAUS — dark section ────────────────────────────── */}
      <section className="bg-slate-950 text-white py-20 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto space-y-10">
          <div className="text-center space-y-4">
            <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">
              {L.ebbinghaus.eyebrow}
            </p>
            <h2 className="text-3xl lg:text-4xl font-bold leading-tight">
              {L.ebbinghaus.titleA}
              <br />
              <span className="text-indigo-400">{L.ebbinghaus.titleB}</span>
            </h2>
            <p className="text-slate-400 max-w-2xl mx-auto text-lg leading-relaxed">
              {L.ebbinghaus.body}
            </p>
          </div>

          {/* SVG chart */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8">
            <svg
              viewBox="0 0 420 210"
              className="w-full max-w-2xl mx-auto"
              preserveAspectRatio="xMidYMid meet"
              aria-label={L.ebbinghaus.eyebrow}
            >
              {/* Y-axis grid lines + labels */}
              {[
                { pct: 100, y: 18 },
                { pct: 75,  y: 55 },
                { pct: 50,  y: 93 },
                { pct: 25,  y: 130 },
                { pct: 0,   y: 168 },
              ].map(({ pct, y }) => (
                <g key={pct}>
                  <line x1="46" y1={y} x2="406" y2={y} stroke="#1e293b" strokeWidth="1" />
                  <text x="40" y={y + 4} textAnchor="end" fontSize="9" fill="#475569">
                    {pct}%
                  </text>
                </g>
              ))}

              {/* X-axis day labels */}
              {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                <text
                  key={day}
                  x={46 + day * 51.4}
                  y={184}
                  textAnchor="middle"
                  fontSize="9"
                  fill="#475569"
                >
                  {L.ebbinghaus.day} {day}
                </text>
              ))}

              {/* Axis lines */}
              <line x1="46" y1="168" x2="406" y2="168" stroke="#334155" strokeWidth="1" />
              <line x1="46" y1="18"  x2="46"  y2="168" stroke="#334155" strokeWidth="1" />

              {/* Forgetting curve shaded area */}
              <path
                d="M46,18 C62,18 76,78 97,108 C118,132 133,138 148,138
                   C170,142 185,148 200,148 C220,150 240,152 251,153
                   C270,155 285,157 302,157 C318,158 350,159 406,160
                   L406,168 L46,168 Z"
                fill="rgba(239,68,68,0.07)"
              />

              {/* Forgetting curve line */}
              <path
                d="M46,18 C62,18 76,78 97,108 C118,132 133,138 148,138
                   C170,142 185,148 200,148 C220,150 240,152 251,153
                   C270,155 285,157 302,157 C318,158 350,159 406,160"
                fill="none"
                stroke="#f87171"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* QuizMe retention shaded area */}
              <path
                d="M46,18 C62,18 78,42 97,44 C116,45 132,42 148,41
                   C168,40 185,39 200,39 C220,38 240,37 251,37
                   C270,36 285,36 302,35 C318,35 350,34 406,33
                   L406,168 L46,168 Z"
                fill="rgba(99,102,241,0.07)"
              />

              {/* QuizMe retention line */}
              <path
                d="M46,18 C62,18 78,42 97,44 C116,45 132,42 148,41
                   C168,40 185,39 200,39 C220,38 240,37 251,37
                   C270,36 285,36 302,35 C318,35 350,34 406,33"
                fill="none"
                stroke="#818cf8"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Legend — forgetting */}
              <rect x="246" y="115" width="10" height="3" rx="1.5" fill="#f87171" />
              <text x="260" y="119" fontSize="9" fill="#94a3b8">{L.ebbinghaus.withoutLabel}</text>

              {/* Legend — QuizMe */}
              <rect x="246" y="126" width="10" height="3" rx="1.5" fill="#818cf8" />
              <text x="260" y="130" fontSize="9" fill="#94a3b8">{L.ebbinghaus.withLabel}</text>

              {/* Annotation arrow on forgetting curve at day 1 */}
              <line x1="97" y1="108" x2="130" y2="90" stroke="#f87171" strokeWidth="1" strokeDasharray="3,2" />
              <text x="132" y="87" fontSize="8.5" fill="#f87171">{L.ebbinghaus.annotation24h}</text>

              {/* Annotation on QuizMe line at day 7 */}
              <line x1="406" y1="33" x2="390" y2="20" stroke="#818cf8" strokeWidth="1" strokeDasharray="3,2" />
              <text x="320" y="16" fontSize="8.5" fill="#818cf8">{L.ebbinghaus.annotation7d}</text>
            </svg>
          </div>

          <p className="text-center text-slate-500 text-sm">
            {L.ebbinghaus.footer}
          </p>
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────────────── */}
      <section className="py-20 px-4 sm:px-6 bg-white">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-14 space-y-3">
            <p className="text-indigo-600 text-xs font-bold uppercase tracking-widest">{L.how.eyebrow}</p>
            <h2 className="text-3xl lg:text-4xl font-bold">{L.how.title}</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-10">
            {[
              { n: "1", Icon: Layers },
              { n: "2", Icon: Target },
              { n: "3", Icon: Clock },
            ].map(({ n, Icon }, i) => (
              <div key={n} className="space-y-4">
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 bg-indigo-600 text-white text-sm font-bold rounded-full flex items-center justify-center shrink-0">
                    {n}
                  </span>
                  <Icon className="w-5 h-5 text-indigo-300" />
                </div>
                <h3 className="text-lg font-bold">{L.how.steps[i].title}</h3>
                <p className="text-slate-500 text-sm leading-relaxed">{L.how.steps[i].body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── LEITNER SYSTEM ───────────────────────────────────────── */}
      <section className="bg-indigo-600 text-white py-20 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto space-y-12">
          <div className="text-center space-y-4">
            <p className="text-indigo-300 text-xs font-bold uppercase tracking-widest">
              {L.leitner.eyebrow}
            </p>
            <h2 className="text-3xl lg:text-4xl font-bold">{L.leitner.title}</h2>
            <p className="text-indigo-200 max-w-2xl mx-auto text-lg leading-relaxed">
              {L.leitner.sub}
            </p>
          </div>

          {/* Bars */}
          <div className="flex items-end justify-center gap-2 sm:gap-4">
            {[
              { box: 1, bars: 2 },
              { box: 2, bars: 3 },
              { box: 3, bars: 4 },
              { box: 4, bars: 5 },
              { box: 5, bars: 7 },
              { box: 6, bars: 9 },
              { box: 7, bars: 11 },
            ].map(({ box, bars }, i) => (
              <div key={box} className="flex flex-col items-center gap-2 flex-1 max-w-[72px]">
                <span className="text-indigo-200 text-xs font-bold">{box}</span>
                <div
                  className="w-full rounded-t-lg"
                  style={{
                    height: `${bars * 12}px`,
                    background: `rgba(255,255,255,${0.12 + i * 0.09})`,
                  }}
                />
                <span className="text-indigo-300 text-[9px] sm:text-[10px] text-center leading-tight">
                  {L.leitner.boxes[i]}
                </span>
              </div>
            ))}
          </div>

          {/* Rules */}
          <div className="grid sm:grid-cols-2 gap-4 max-w-2xl mx-auto">
            <div className="bg-white/10 border border-white/10 rounded-xl p-5 flex items-start gap-3">
              <span className="text-emerald-300 text-xl font-bold shrink-0 leading-none">✓</span>
              <div>
                <p className="font-semibold text-sm mb-1">{L.leitner.correctTitle}</p>
                <p className="text-indigo-200 text-sm">{L.leitner.correctBody}</p>
              </div>
            </div>
            <div className="bg-white/10 border border-white/10 rounded-xl p-5 flex items-start gap-3">
              <span className="text-red-300 text-xl font-bold shrink-0 leading-none">✗</span>
              <div>
                <p className="font-semibold text-sm mb-1">{L.leitner.wrongTitle}</p>
                <p className="text-indigo-200 text-sm">{L.leitner.wrongBody}</p>
              </div>
            </div>
          </div>

          <p className="text-center text-indigo-300 text-sm italic max-w-lg mx-auto">
            {L.leitner.quote}
          </p>
        </div>
      </section>

      {/* ── FEATURES ─────────────────────────────────────────────── */}
      <section className="bg-slate-50 py-20 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-14 space-y-3">
            <p className="text-indigo-600 text-xs font-bold uppercase tracking-widest">{L.features.eyebrow}</p>
            <h2 className="text-3xl lg:text-4xl font-bold">{L.features.title}</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              { Icon: Brain, iconBg: "bg-indigo-100", iconColor: "text-indigo-600" },
              { Icon: Zap, iconBg: "bg-amber-100", iconColor: "text-amber-600" },
              { Icon: FolderOpen, iconBg: "bg-emerald-100", iconColor: "text-emerald-600" },
            ].map(({ Icon, iconBg, iconColor }, i) => (
              <div
                key={i}
                className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${iconBg}`}>
                  <Icon className={`w-5 h-5 ${iconColor}`} />
                </div>
                <h3 className="font-bold text-slate-900">{L.features.items[i].title}</h3>
                <p className="text-slate-500 text-sm leading-relaxed">{L.features.items[i].body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PRIVATE BETA — feedback loop ────────────────────────── */}
      <section className="py-20 px-4 sm:px-6 bg-white">
        <div className="max-w-2xl mx-auto">
          <div className="rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-indigo-50/60 to-white p-8 sm:p-12 space-y-6 text-center">
            <div className="inline-flex items-center gap-2 bg-indigo-600 text-white text-xs font-bold px-3 py-1.5 rounded-full">
              <MessageCircleHeart className="w-3.5 h-3.5" />
              {L.beta.badge}
            </div>
            <h2 className="text-3xl font-bold leading-tight">{L.beta.title}</h2>
            <p className="text-slate-600 leading-relaxed">
              {L.beta.body}
            </p>
            <ul className="text-left space-y-3 max-w-md mx-auto">
              {L.beta.points.map((point, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-slate-700">
                  <Check className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  {point}
                </li>
              ))}
            </ul>
            <a
              href="#start"
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-7 py-3.5 rounded-xl transition-colors shadow-lg shadow-indigo-200"
            >
              {L.beta.cta}
              <ChevronRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </section>

      {/* ── BOTTOM CTA ───────────────────────────────────────────── */}
      <section id="start" className="bg-indigo-600 py-24 px-4 sm:px-6">
        <div className="max-w-md mx-auto text-center space-y-6">
          <h2 className="text-3xl lg:text-4xl font-bold text-white leading-tight">
            {L.bottomCta.titleA}
            <br />
            {L.bottomCta.titleB}
          </h2>
          <p className="text-indigo-200 text-lg">
            {L.bottomCta.sub}
          </p>
          <div className="bg-white rounded-2xl p-7 space-y-4 shadow-2xl">
            <LoginButton />
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {L.loginCard.termsA}
              <a href="/legal/terms" className="underline hover:text-slate-600">{L.loginCard.termsLink}</a>
              {L.loginCard.termsB}
              <a href="/legal/privacy" className="underline hover:text-slate-600">{L.loginCard.privacyLink}</a>
              {L.loginCard.termsC}<br />
              {L.loginCard.dataNote}
            </p>
          </div>
        </div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────────── */}
      <footer className="bg-slate-950 py-8 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-slate-500 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-indigo-600 rounded flex items-center justify-center">
              <Brain className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-semibold text-white">QuizMe</span>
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
