"use client"

import { useEffect, useState } from "react"
import { Loader2, MessageSquare, Star, X } from "lucide-react"
import { toast } from "sonner"
import { useI18n } from "@/components/i18n/locale-provider"

/**
 * Beta feedback loop: a "Ton avis" pill in the top bar opens a small modal
 * (rating 1-5 + free text) that POSTs to /api/feedback. Paul reads the
 * entries in the Admin tab.
 */
export function FeedbackWidget() {
  const { dict } = useI18n()
  const F = dict.feedback

  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState(0)
  const [hover, setHover] = useState(0)
  const [text, setText] = useState("")
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  function close() {
    setOpen(false)
    setRating(0)
    setHover(0)
    setText("")
  }

  async function submit() {
    if (sending) return
    if (rating === 0) {
      toast.error(F.pickRating)
      return
    }

    setSending(true)
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, text }),
      })
      if (!res.ok) throw new Error(String(res.status))
      close()
      toast.success(F.thanks)
    } catch {
      toast.error(F.error)
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={F.button}
        className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-200"
      >
        <MessageSquare className="h-3.5 w-3.5 text-slate-500" />
        <span className="hidden sm:inline">{F.button}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={close}
        >
          <div
            className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-border bg-background p-4 sm:p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold tracking-tight">{F.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{F.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                className="rounded-lg p-1 text-muted-foreground transition hover:bg-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5">
              <label className="text-sm font-medium">{F.ratingLabel}</label>
              <div className="mt-2 flex gap-1.5" role="radiogroup" aria-label={F.ratingLabel}>
                {[1, 2, 3, 4, 5].map((i) => (
                  <button
                    key={i}
                    type="button"
                    role="radio"
                    aria-checked={(hover || rating) >= i}
                    aria-label={`${i}/5`}
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(0)}
                    onClick={() => setRating(i)}
                    className="p-2"
                  >
                    <Star
                      className={`h-8 w-8 transition ${
                        (hover || rating) >= i
                          ? "fill-amber-400 text-amber-400"
                          : "text-muted-foreground"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <label htmlFor="qm-feedback-text" className="text-sm font-medium">
                {F.textLabel}
              </label>
              <textarea
                id="qm-feedback-text"
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, 2000))}
                rows={4}
                placeholder={F.textPlaceholder}
                className="mt-2 w-full resize-none rounded-xl border border-border bg-card p-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <p className="mt-1.5 text-xs text-muted-foreground">{F.bugHint}</p>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={submit}
                disabled={sending || rating === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {sending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {F.sending}
                  </>
                ) : (
                  F.submit
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
