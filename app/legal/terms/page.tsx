import Link from "next/link"
export const metadata = {
  title: "Terms of Service — Keepla",
  description: "Terms of service for the Keepla flashcard app.",
}

// Draft prepared on 2026-12-01 for the owner's review — validate the legal content before relying on it.

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900 antialiased">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <Link href="/" className="text-sm text-indigo-600 hover:underline">← Back to Keepla</Link>
        <h1 className="text-3xl font-extrabold tracking-tight">Terms of Service</h1>
        <p className="text-sm text-slate-500">Last updated: December 1, 2026</p>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">1. The service</h2>
          <p className="text-slate-600 leading-relaxed text-sm">
            Keepla is a flashcard application that uses spaced repetition (the Leitner box
            system) and artificial intelligence to grade your written answers. It is
            currently offered free of charge.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">2. Your account</h2>
          <p className="text-slate-600 leading-relaxed text-sm">
            You sign in with your Google account. You are responsible for activity that
            happens under your account. You must be old enough to consent to data
            processing under your local law, or have a guardian&apos;s permission.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">3. Fair use of the service</h2>
          <p className="text-slate-600 leading-relaxed text-sm">
            The AI grading feature is limited by a daily quota per user. You may not
            attempt to bypass these limits, scrape the service, resell access, or use
            automated tools to call our APIs in bulk.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">4. AI grading</h2>
          <p className="text-slate-600 leading-relaxed text-sm">
            Answers are graded by an AI model. It can make mistakes. Grading is study
            assistance only and is not professional, medical, legal or financial advice.
            You can always self-evaluate instead of using AI grading.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">5. Plans and pricing</h2>
          <p className="text-slate-600 leading-relaxed text-sm">
            The service is currently free. Paid features may be introduced in the future.
            If that happens, existing users will be informed before any change, and the
            data you created will always remain accessible and exportable to you.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">6. Your content</h2>
          <p className="text-slate-600 leading-relaxed text-sm">
            The flashcards and folders you create remain yours. You grant us the licence
            strictly necessary to store and process them in order to run the service for
            you. We do not sell your content or use it for advertising.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">7. Availability</h2>
          <p className="text-slate-600 leading-relaxed text-sm">
            The service is provided &quot;as is&quot; without warranty of uninterrupted
            availability. Features may evolve or be discontinued; your data stays
            exportable and deletable.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">8. Termination</h2>
          <p className="text-slate-600 leading-relaxed text-sm">
            You can stop using the service and request deletion of your account and data
            at any time.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">9. Governing law</h2>
          <p className="text-slate-600 leading-relaxed text-sm">
            These terms are governed by French law.
          </p>
        </section>
      </div>
    </div>
  )
}
