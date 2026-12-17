"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { TZ_COOKIE } from "@/lib/day"

/**
 * Tells the server the browser's time zone, so "today", "due today" and
 * J-n are computed on the user's calendar day, not the server's (UTC).
 */
export function TimeZoneCookie() {
  const router = useRouter()
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (!tz) return
    const current = document.cookie.match(new RegExp(`(?:^|; )${TZ_COOKIE}=([^;]*)`))?.[1]
    if (current && decodeURIComponent(current) === tz) return
    document.cookie = `${TZ_COOKIE}=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`
    // First visit with another zone than the default: re-render with the right day.
    if (current || tz !== "Europe/Paris") router.refresh()
  }, [router])
  return null
}
