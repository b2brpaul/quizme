"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { FolderForm } from "./folder-form"
import { Folder } from "@/types"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { FolderOpen, FolderClosed, Plus, MoreHorizontal, Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useI18n } from "@/components/i18n/locale-provider"

interface FolderSidebarProps {
  folders: Folder[]
  selectedFolderId: string | null
  onSelectFolder: (id: string | null) => void
  onFoldersChange: () => void
  totalCards: number
}

export function FolderSidebar({
  folders,
  selectedFolderId,
  onSelectFolder,
  onFoldersChange,
  totalCards,
}: FolderSidebarProps) {
  const [showFolderForm, setShowFolderForm] = useState(false)
  const [editingFolder, setEditingFolder] = useState<Folder | null>(null)
  const supabase = createClient()
  const { dict } = useI18n()

  async function handleDeleteFolder(folder: Folder) {
    if (
      !confirm(
        dict.knowledge.confirmDeleteFolder.replace("{name}", folder.name)
      )
    )
      return

    const { error } = await supabase
      .from("folders")
      .delete()
      .eq("id", folder.id)

    if (error) {
      toast.error(dict.knowledge.failedDeleteFolder)
      return
    }

    if (selectedFolderId === folder.id) {
      onSelectFolder(null)
    }
    toast.success(dict.knowledge.folderDeleted)
    onFoldersChange()
  }

  return (
    <aside className="w-64 shrink-0">
      <div className="space-y-1">
        {/* All Cards */}
        <button
          onClick={() => onSelectFolder(null)}
          className={cn(
            "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left",
            selectedFolderId === null
              ? "bg-indigo-50 text-indigo-700"
              : "text-muted-foreground hover:text-foreground hover:bg-accent"
          )}
        >
          <FolderOpen className="h-4 w-4 shrink-0" />
          <span className="flex-1 truncate">{dict.knowledge.allCards}</span>
          <span className="text-xs bg-slate-200 text-slate-600 rounded-full px-2 py-0.5">
            {totalCards}
          </span>
        </button>

        {/* Folder list */}
        {folders.map((folder) => (
          <div key={folder.id} className="group flex items-center gap-1">
            <button
              onClick={() => onSelectFolder(folder.id)}
              className={cn(
                "flex-1 flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left",
                selectedFolderId === folder.id
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent"
              )}
            >
              {selectedFolderId === folder.id ? (
                <FolderOpen className="h-4 w-4 shrink-0" />
              ) : (
                <FolderClosed className="h-4 w-4 shrink-0" />
              )}
              <span className="flex-1 truncate">{folder.name}</span>
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => {
                    setEditingFolder(folder)
                    setShowFolderForm(true)
                  }}
                >
                  <Pencil className="mr-2 h-4 w-4" />
                  {dict.knowledge.rename}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => handleDeleteFolder(folder)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  {dict.knowledge.deleteLabel}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ))}
      </div>

      {/* New Folder button */}
      <div className="mt-4 pt-4 border-t border-border">
        <Button
          variant="outline"
          size="sm"
          className="w-full gap-2"
          onClick={() => {
            setEditingFolder(null)
            setShowFolderForm(true)
          }}
        >
          <Plus className="h-4 w-4" />
          {dict.knowledge.newFolder}
        </Button>
      </div>

      <FolderForm
        open={showFolderForm}
        onOpenChange={setShowFolderForm}
        folder={editingFolder}
        onSuccess={onFoldersChange}
      />
    </aside>
  )
}
