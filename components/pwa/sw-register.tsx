"use client"

import { useEffect } from "react"

/** Registers the service worker for everyone (offline pages), not only for push. */
export function SwRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return
    navigator.serviceWorker.register("/sw.js").catch(() => {})
  }, [])
  return null
}
