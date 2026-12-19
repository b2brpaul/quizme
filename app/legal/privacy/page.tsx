import Link from "next/link"
export const metadata = {
  title: "Privacy Policy — Keepla",
  description: "Privacy policy for the Keepla flashcard app.",
}

// Draft prepared on 2026-12-01 for the owner's review — set a real contact email before launch.

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900 antialiased">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <Link href="/" className="text-sm text-indigo-600 hover:underline">← Back to Keepla</Link>
        <h1 className="text-3xl font-extrabold tracking-tight">Privacy Policy</h1>
        <p className="text-sm text-slate-500">Last updated: December 1, 2026</p>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">Who processes your data</h2>
          <p className="text-slate-600 leading-relaxed text-sm">
            Keepla (the app operator, France) is the data controller for the data
            described below.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">What we collect</h2>
          <ul className="list-disc list-inside space-y-2 text-slate-600 text-sm">
            <li><strong>Account data:</strong> your name, email address and profile picture, received from Google when you sign in.</li>
            <li><strong>Content you create:</strong> folders, flashcards (question and answer), the answers you type during training, and your review history (dates, results, Leitner box moves).</li>
            <li><strong>Usage counters:</strong> the number of AI evaluations you make per day, used only to enforce the fair-use quota.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">Why we process it</h2>
          <ul className="list-disc list-inside space-y-2 text-slate-600 text-sm">
            <li>To provide the service: scheduling your reviews, grading your answers, showing your progress (contract performance).</li>
            <li>To keep the service economically sustainable: enforcing per-user daily AI quotas (legitimate interest).</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">AI grading</h2>
          <p className="text-slate-600 leading-relaxed text-sm">
            When you use AI grading, the card&apos;s expected answer and your typed answer
            are sent over an encrypted connection to our AI provider (Anthropic,
            api.anthropic.com, United States) solely to produce a grading result. The
            same applies to the study text you paste for AI card generation. The answer text is not
            used for any other purpose. If you prefer not to send an answer to the AI
            provider, you can self-evaluate instead: self-evaluation never sends your
            answer to the AI.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">Retention</h2>
          <p className="text-slate-600 leading-relaxed text-sm">
            Your data is kept as long as your account exists. When you delete your
            account, your profile, folders, cards and review history are deleted.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">Your rights (GDPR)</h2>
          <p className="text-slate-600 leading-relaxed text-sm">
            You can access, rectify, export or delete your data at any time, and you may
            lodge a complaint with a supervisory authority. To exercise these rights,
            delete your data from the app or contact the app operator.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">No advertising, no selling</h2>
          <p className="text-slate-600 leading-relaxed text-sm">
            We do not sell your personal data and we run no third-party advertising or
            tracking. The only external processors involved in running the service are
            our hosting and database provider (Vercel, Supabase) and, when you use AI
            grading, our AI provider (Anthropic).
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">Changes to this policy</h2>
          <p className="text-slate-600 leading-relaxed text-sm">
            If this policy changes materially, we will inform you in the app before the
            change takes effect.
          </p>
        </section>
      </div>
    </div>
  )
}
