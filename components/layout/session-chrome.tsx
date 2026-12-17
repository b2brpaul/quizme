"use client"

import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

/** Practice screens run full screen: no top bar, no tab bar, no banners. */
const SESSION_PATHS = [/^\/dashboard\/par-coeur\/[^/]+\/(keep|dose|repetition)$/, /^\/dashboard\/train$/]

export function useIsSession(): boolean {
  const pathname = usePathname()
  return SESSION_PATHS.some((re) => re.test(pathname))
}

/** Renders its children everywhere except on practice screens. */
export function HideInSession({ children }: { children: React.ReactNode }) {
  return useIsSession() ? null : <>{children}</>
}

/** Page frame: leaves room for the mobile tab bar, except in a session. */
export function MainFrame({ children }: { children: React.ReactNode }) {
  const session = useIsSession()
  return (
    <main
      className={cn(
        "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8",
        session
          ? "pt-[max(1rem,env(safe-area-inset-top))] pb-4 sm:pt-8"
          : "pt-4 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:pt-8 md:pb-8",
      )}
    >
      {children}
    </main>
  )
}
