"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/components/i18n/locale-provider"

export function DeleteTextButton({ textId }: { textId: string }) {
  const { dict } = useI18n()
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [loading, setLoading] = useState(false)

  async function remove() {
    setLoading(true)
    const { error } = await createClient().from("texts").delete().eq("id", textId)
    if (error) {
      toast.error(dict.parCoeur.saveError)
      setLoading(false)
      return
    }
    router.push("/dashboard/par-coeur")
    router.refresh()
  }

  if (!confirming) {
    return (
      <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground" onClick={() => setConfirming(true)}>
        <Trash2 className="h-4 w-4" />
        {dict.parCoeur.deleteText}
      </Button>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span>{dict.parCoeur.deleteConfirm}</span>
      <Button variant="destructive" size="sm" disabled={loading} onClick={remove}>
        {dict.parCoeur.deleteText}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
        ✕
      </Button>
    </div>
  )
}
