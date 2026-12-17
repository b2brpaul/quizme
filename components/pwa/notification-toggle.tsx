"use client"

import { useEffect, useState } from "react"
import { Bell, BellOff, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { useI18n } from "@/components/i18n/locale-provider"

/**
 * Web Push reminders (VAPID, zero cost): a toggle inside the user menu.
 * On: asks permission, registers /sw.js, subscribes, upserts the
 * subscription server-side. Off: unsubscribes and deletes the row.
 */

function urlB64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/")
  const raw = atob(base64)
  const output = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; ++i) output[i] = raw.charCodeAt(i)
  return output
}

/** Push subscription state and actions, shared by the menu toggle and the end-of-Keep prompt. */
export function usePush() {
  const { dict } = useI18n()
  const N = dict.notifications

  const [supported, setSupported] = useState(false)
  const [subscribed, setSubscribed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [checked, setChecked] = useState(false)
  const [iosNeedsInstall, setIosNeedsInstall] = useState(false)

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
    setIosNeedsInstall(isIOS && !standalone)

    const ok =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window &&
      Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY)
    if (!ok) {
      setChecked(true)
      return
    }
    setSupported(true)
    navigator.serviceWorker
      .ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        setSubscribed(Boolean(sub))
        setChecked(true)
      })
      .catch(() => setChecked(true))
  }, [])

  async function enable() {
    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
    if (!vapidKey || busy) return
    setBusy(true)
    try {
      const permission = await Notification.requestPermission()
      if (permission !== "granted") {
        toast.error(N.denied)
        return
      }
      const reg = await navigator.serviceWorker.register("/sw.js")
      await navigator.serviceWorker.ready
      const existing = await reg.pushManager.getSubscription()
      const sub =
        existing ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlB64ToUint8Array(vapidKey),
        }))
      const json = sub.toJSON()
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          p256dh: json.keys?.p256dh,
          auth: json.keys?.auth,
        }),
      })
      if (!res.ok) throw new Error(String(res.status))
      setSubscribed(true)
      toast.success(N.enabledToast)
    } catch {
      toast.error(N.error)
    } finally {
      setBusy(false)
    }
  }

  async function disable() {
    if (busy) return
    setBusy(true)
    try {
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      if (sub) {
        const endpoint = sub.endpoint
        await sub.unsubscribe()
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint }),
        })
      }
      setSubscribed(false)
      toast.success(N.disabledToast)
    } catch {
      toast.error(N.error)
    } finally {
      setBusy(false)
    }
  }

  /** Enable, or explain why it can't be done on this device. */
  function request() {
    if (!supported) {
      toast.info(iosNeedsInstall ? N.installFirst : N.unsupported, { duration: 6000 })
      return
    }
    enable()
  }

  return { supported, subscribed, busy, checked, iosNeedsInstall, enable: request, disable }
}

export function NotificationToggle() {
  const { dict } = useI18n()
  const N = dict.notifications
  const { subscribed, busy, checked, enable, disable } = usePush()

  function handleClick() {
    if (subscribed) {
      disable()
      return
    }
    enable()
  }

  return (
    <DropdownMenuItem
      disabled={!checked || busy}
      onSelect={(e) => {
        e.preventDefault()
        handleClick()
      }}
    >
      {busy ? (
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      ) : subscribed ? (
        <BellOff className="mr-2 h-4 w-4" />
      ) : (
        <Bell className="mr-2 h-4 w-4" />
      )}
      <span>{subscribed ? N.disable : N.enable}</span>
      {subscribed && (
        <span className="ml-auto text-[10px] font-semibold uppercase tracking-wide text-green-600">
          {N.enabled}
        </span>
      )}
    </DropdownMenuItem>
  )
}
