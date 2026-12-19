"use client"

import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Gauge, Globe, LogOut, MessageSquare, Shield } from "lucide-react"
import { useI18n } from "@/components/i18n/locale-provider"
import { LocaleSwitcher } from "@/components/i18n/locale-switcher"
import { NotificationToggle } from "@/components/pwa/notification-toggle"
import { ReminderHour } from "@/components/pwa/reminder-hour"
import { Profile } from "@/types"

interface UserMenuProps {
  profile: Profile | null
  isAdmin?: boolean
}

/** Single account menu: everything that is not a primary destination. */
export function UserMenu({ profile, isAdmin = false }: UserMenuProps) {
  const router = useRouter()
  const supabase = createClient()
  const { dict } = useI18n()

  async function handleSignOut() {
    await supabase.auth.signOut()
    navigator.serviceWorker?.controller?.postMessage("qm-clear")
    router.push("/login")
    router.refresh()
  }

  const initials = profile?.first_name
    ? profile.first_name.slice(0, 2).toUpperCase()
    : profile?.email?.slice(0, 2).toUpperCase() ?? "U"

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="flex items-center gap-2 rounded-full hover:bg-accent p-1 sm:px-2.5 sm:py-1 transition-colors"
          aria-label={profile?.first_name ?? dict.menu.user}
        >
          <Avatar className="h-9 w-9 sm:h-8 sm:w-8">
            <AvatarImage
              src={profile?.avatar_url ?? undefined}
              alt={profile?.first_name ?? dict.menu.user}
            />
            <AvatarFallback className="bg-indigo-100 text-indigo-700 text-xs font-semibold">
              {initials}
            </AvatarFallback>
          </Avatar>
          <span className="text-sm font-medium hidden sm:block">
            {profile?.first_name ?? dict.menu.user}
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium">{profile?.first_name}</p>
            <p className="text-xs text-muted-foreground truncate">
              {profile?.email}
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/dashboard/account">
            <Gauge className="mr-2 h-4 w-4" />
            <span>{dict.menu.account}</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/dashboard/feedback">
            <MessageSquare className="mr-2 h-4 w-4" />
            <span>{dict.menu.feedback}</span>
          </Link>
        </DropdownMenuItem>
        <NotificationToggle />
        <ReminderHour className="px-2 py-1.5" />
        <div className="flex items-center justify-between gap-2 px-2 py-1.5 text-sm">
          <span className="flex items-center">
            <Globe className="mr-2 h-4 w-4 text-muted-foreground" />
            {dict.menu.language}
          </span>
          <LocaleSwitcher />
        </div>
        {isAdmin && (
          <DropdownMenuItem asChild>
            <Link href="/dashboard/admin">
              <Shield className="mr-2 h-4 w-4" />
              <span>{dict.menu.admin}</span>
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            handleSignOut()
          }}
          className="text-destructive focus:text-destructive"
        >
          <LogOut className="mr-2 h-4 w-4" />
          <span>{dict.menu.signOut}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
