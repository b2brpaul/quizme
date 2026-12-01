"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { toast } from "sonner"
import { Folder } from "@/types"
import { useI18n } from "@/components/i18n/locale-provider"

interface FolderFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  folder?: Folder | null
  onSuccess: () => void
}

export function FolderForm({
  open,
  onOpenChange,
  folder,
  onSuccess,
}: FolderFormProps) {
  const [name, setName] = useState(folder?.name ?? "")
  const [loading, setLoading] = useState(false)
  const supabase = createClient()
  const { dict } = useI18n()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return

    setLoading(true)
    try {
      if (folder) {
        const { error } = await supabase
          .from("folders")
          .update({ name: name.trim(), updated_at: new Date().toISOString() })
          .eq("id", folder.id)
        if (error) throw error
        toast.success(dict.knowledge.folderUpdated)
      } else {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (!user) throw new Error("Not authenticated")

        const { error } = await supabase.from("folders").insert({
          name: name.trim(),
          user_id: user.id,
        })
        if (error) throw error
        toast.success(dict.knowledge.folderCreated)
      }
      onSuccess()
      onOpenChange(false)
      setName("")
    } catch {
      toast.error(dict.knowledge.somethingWrong)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{folder ? dict.knowledge.editFolderTitle : dict.knowledge.newFolderTitle}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="folder-name">{dict.knowledge.folderNameLabel}</Label>
            <Input
              id="folder-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={dict.knowledge.folderNamePlaceholder}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {dict.knowledge.cancel}
            </Button>
            <Button type="submit" disabled={loading || !name.trim()}>
              {loading ? dict.knowledge.saving : folder ? dict.knowledge.saveChanges : dict.knowledge.create}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
