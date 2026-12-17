import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { TopBar } from "@/components/layout/top-bar"
import { BottomNav } from "@/components/layout/nav-tabs"
import { InstallPrompt } from "@/components/pwa/install-prompt"
import { HideInSession, MainFrame } from "@/components/layout/session-chrome"
import { SwRegister } from "@/components/pwa/sw-register"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  return (
    <div className="min-h-screen bg-background">
      <SwRegister />
      <HideInSession>
        <TopBar />
      </HideInSession>
      <MainFrame>{children}</MainFrame>
      <HideInSession>
        <BottomNav />
        <InstallPrompt />
      </HideInSession>
    </div>
  )
}
