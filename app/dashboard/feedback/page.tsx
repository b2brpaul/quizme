import { getI18n } from "@/lib/i18n/server"
import { FeedbackForm } from "@/components/feedback/feedback-form"
import { Check } from "lucide-react"

/**
 * Dedicated feedback page (replaces the old modal, which was unreliable on
 * iPhone). Explains what feedback is expected during the private beta, then
 * shows the form. Auth is enforced by the dashboard layout.
 */
export default async function FeedbackPage() {
  const { dict } = await getI18n()
  const F = dict.feedback

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
        {F.title}
      </h1>
      <p className="mt-2 text-muted-foreground">{F.subtitle}</p>

      <div className="mt-6 rounded-2xl border border-border bg-card p-4 sm:p-6">
        <p className="text-sm leading-relaxed">{F.intro}</p>
        <ul className="mt-4 space-y-2.5">
          {F.examples.map((ex) => (
            <li key={ex} className="flex items-start gap-2.5 text-sm">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <span>{ex}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6">
        <FeedbackForm />
      </div>
    </div>
  )
}
