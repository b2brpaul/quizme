"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, CheckCircle, Loader2, Send } from "lucide-react"
import { toast } from "sonner"
import { useI18n } from "@/components/i18n/locale-provider"

/**
 * Feedback form for the dedicated /dashboard/feedback page.
 * Free text only (no rating, per Paul's 2026-12-01 request), max 2000 chars,
 * POSTs to /api/feedback (auth required, rate-limited 5/24h server-side).
 */
export function FeedbackForm() {
  const { dict } = useI18n()
  const F = dict.feedback

  const [text, setText] = useState("")
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (sending || !text.trim()) return

    setSending(true)
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      })
      if (!res.ok) throw new Error(String(res.status))
      setSent(true)
    } catch {
      toast.error(F.error)
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 text-center">
        <CheckCircle className="mx-auto h-10 w-10 text-green-500" />
        <p className="mt-4 text-lg font-semibold">{F.thanks}</p>
        <Link
          href="/dashboard/knowledge"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          {F.back}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-4 sm:p-6">
      <label htmlFor="qm-feedback-text" className="text-sm font-semibold">
        {F.textLabel}
      </label>
      <textarea
        id="qm-feedback-text"
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 2000))}
        rows={6}
        maxLength={2000}
        placeholder={F.textPlaceholder}
        required
        className="mt-2 w-full resize-none rounded-xl border border-border bg-background p-3 text-base sm:text-sm outline-none focus:ring-2 focus:ring-indigo-500"
      />
      <p className="mt-1.5 text-xs text-muted-foreground">{F.bugHint}</p>
      <div className="mt-5">
        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
        >
          {sending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {F.sending}
            </>
          ) : (
            <>
              {F.submit}
              <Send className="h-4 w-4" />
            </>
          )}
        </button>
      </div>
    </form>
  )
}
