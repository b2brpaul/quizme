"use client"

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
import { LogOut, User } from "lucide-react"
import { useI18n } from "@/components/i18n/locale-provider"
import { NotificationToggle } from "@/components/pwa/notification-toggle"
import { Profile } from "@/types"

interface UserMenuProps {
  profile: Profile | null
}

export function UserMenu({ profile }: UserMenuProps) {
  const router = useRouter()
  const supabase = createClient()
  const { dict } = useI18n()

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.push("/login")
    router.refresh()
  }

  const initials = profile?.first_name
    ? profile.first_name.slice(0, 2).toUpperCase()
    : profile?.email?.slice(0, 2).toUpperCase() ?? "U"

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-2 rounded-full hover:bg-accent px-2.5 py-1.5 sm:py-1 transition-colors">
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
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium">{profile?.first_name}</p>
            <p className="text-xs text-muted-foreground truncate">
              {profile?.email}
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled className="opacity-50">
          <User className="mr-2 h-4 w-4" />
          <span>{dict.menu.profile}</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <NotificationToggle />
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
