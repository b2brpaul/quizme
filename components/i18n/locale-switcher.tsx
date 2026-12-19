"use client"

import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { LOCALES, LOCALE_COOKIE, LOCALE_MAX_AGE, type Locale } from "@/lib/i18n"
import { useI18n } from "./locale-provider"
import { cn } from "@/lib/utils"

interface LocaleSwitcherProps {
  /** Tailwind classes for the container. */
  className?: string
  /** Style variant: "dark" for dark backgrounds (landing nav), default for app chrome. */
  variant?: "default" | "dark"
}

/** Persists the chosen locale (read server-side on the next render). */
function writeLocaleCookie(next: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${LOCALE_MAX_AGE}; samesite=lax`
}

export function LocaleSwitcher({ className, variant = "default" }: LocaleSwitcherProps) {
  const { locale } = useI18n()
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  function switchTo(next: Locale) {
    if (next === locale) return
    writeLocaleCookie(next)
    startTransition(() => {
      router.refresh()
    })
  }

  return (
    <div
      className={cn(
        "flex items-center rounded-full border p-0.5 text-xs font-semibold",
        variant === "dark"
          ? "border-white/20 bg-white/5"
          : "border-border bg-muted/50",
        pending && "opacity-60",
        className
      )}
      role="group"
      aria-label="Language / Langue"
    >
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => switchTo(l)}
          disabled={pending}
          className={cn(
            "rounded-full px-3 py-1.5 sm:py-1 uppercase tracking-wide transition-colors",
            l === locale
              ? variant === "dark"
                ? "bg-white text-slate-900"
                : "bg-background text-foreground shadow-sm"
              : variant === "dark"
                ? "text-white/70 hover:text-white"
                : "text-muted-foreground hover:text-foreground"
          )}
          aria-pressed={l === locale}
        >
          {l}
        </button>
      ))}
    </div>
  )
}
