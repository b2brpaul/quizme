"use client"

import { useEffect, useState } from "react"
import { Smartphone, X } from "lucide-react"
import { useI18n } from "@/components/i18n/locale-provider"

/**
 * Mobile PWA install banner (zero cost, no third-party service):
 * - Android/Chrome: captures `beforeinstallprompt` and triggers the native
 *   install dialog from our own banner button.
 * - iOS/Safari: no event exists, so we show "Share → Add to Home Screen"
 *   instructions instead.
 * - Dismissal is remembered for 14 days in localStorage.
 */

const DISMISS_KEY = "qm_install_dismissed"
const RESHOW_AFTER_MS = 14 * 24 * 60 * 60 * 1000
const NATIVE_PROMPT_TIMEOUT_MS = 3000

type Variant = "prompt" | "ios" | "android"

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

export function InstallPrompt() {
  const { dict } = useI18n()
  const P = dict.pwa

  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [variant, setVariant] = useState<Variant | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true
    if (standalone) return

    const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) ?? 0)
    if (dismissedAt && Date.now() - dismissedAt < RESHOW_AFTER_MS) return

    // Mobile only: touch device or Android/iOS user agent
    const ua = navigator.userAgent
    const isIos = /iphone|ipad|ipod/i.test(ua)
    const isAndroid = /android/i.test(ua)
    const isTouch =
      (navigator as unknown as { maxTouchPoints?: number }).maxTouchPoints! > 1
    if (!isIos && !isAndroid && !isTouch) return

    let hide = false
    let gotPrompt = false

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault()
      gotPrompt = true
      const ev = e as BeforeInstallPromptEvent
      setDeferred(ev)
      if (!hide) {
        setVariant("prompt")
        setVisible(true)
      }
    }
    const onInstalled = () => {
      hide = true
      setVisible(false)
      setDeferred(null)
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt)
    window.addEventListener("appinstalled", onInstalled)

    // iOS (and Android browsers without beforeinstallprompt) never fire the
    // event: after a short delay, fall back to manual instructions.
    const timer = window.setTimeout(() => {
      if (hide || gotPrompt) return
      if (isIos) {
        setVariant("ios")
        setVisible(true)
      } else if (isAndroid) {
        setVariant("android")
        setVisible(true)
      }
    }, NATIVE_PROMPT_TIMEOUT_MS)

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt)
      window.removeEventListener("appinstalled", onInstalled)
      window.clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, String(Date.now()))
    setVisible(false)
  }

  async function install() {
    if (!deferred) return
    await deferred.prompt()
    const choice = await deferred.userChoice
    if (choice.outcome === "accepted") {
      setVisible(false)
      setDeferred(null)
    } else {
      dismiss()
    }
  }

  if (!visible || !variant) return null

  const title =
    variant === "prompt" ? P.installTitle : variant === "ios" ? P.iosTitle : P.androidTitle
  const body =
    variant === "prompt" ? P.installBody : variant === "ios" ? P.iosBody : P.androidBody

  return (
    <div className="fixed inset-x-4 bottom-[calc(6rem+env(safe-area-inset-bottom))] md:bottom-4 z-50 sm:left-auto sm:right-4 sm:max-w-sm">
      <div className="rounded-2xl border border-border bg-card p-4 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100">
            <Smartphone className="h-5 w-5 text-indigo-600" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{title}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{body}</p>
            <div className="mt-3 flex gap-2">
              {variant === "prompt" ? (
                <button
                  type="button"
                  onClick={install}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                  {P.install}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={dismiss}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                  {P.gotIt}
                </button>
              )}
              <button
                type="button"
                onClick={dismiss}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted"
              >
                {P.later}
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label={P.later}
            className="rounded-lg p-1 text-muted-foreground transition hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
