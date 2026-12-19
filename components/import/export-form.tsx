"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import { FileJson, FileSpreadsheet } from "lucide-react"
import {
  ExportCard,
  cardsToCsv,
  cardsToJson,
  downloadFile,
} from "@/lib/import-export"
import { useI18n } from "@/components/i18n/locale-provider"

export function ExportForm({
  cards,
  folderNames,
}: {
  cards: ExportCard[]
  folderNames: Record<string, string>
}) {
  const [folderFilter, setFolderFilter] = useState<string>("all")
  const { dict } = useI18n()

  const filtered = useMemo(
    () =>
      folderFilter === "all"
        ? cards
        : cards.filter((c) => c.folder_id === folderFilter),
    [cards, folderFilter]
  )

  const folderOptions = useMemo(() => {
    const ids = Array.from(
      new Set(cards.map((c) => c.folder_id).filter((id): id is string => id !== null))
    )
    return ids.map((id) => ({ id, name: folderNames[id] ?? dict.exportForm.untitled }))
  }, [cards, folderNames, dict.exportForm.untitled])

  function exportAs(kind: "csv" | "json") {
    if (filtered.length === 0) {
      toast.error(dict.exportForm.noCardsToExport)
      return
    }
    const stamp = new Date().toISOString().slice(0, 10)
    const suffix =
      folderFilter === "all"
        ? "all"
        : (folderNames[folderFilter] ?? "folder").replace(/[^a-z0-9-_]+/gi, "_")
    if (kind === "csv") {
      downloadFile(
        cardsToCsv(filtered, folderNames),
        "keepla-" + suffix + "-" + stamp + ".csv",
        "text/csv;charset=utf-8"
      )
    } else {
      downloadFile(
        cardsToJson(filtered, folderNames),
        "keepla-" + suffix + "-" + stamp + ".json",
        "application/json"
      )
    }
    toast.success(filtered.length + " cards exported.")
  }

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-4">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{dict.exportForm.exportTitle}</h2>
        <p className="text-xs text-muted-foreground">
          {dict.exportForm.exportNote}
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="space-y-2 flex-1">
          <Label>{dict.exportForm.folderLabel}</Label>
          <Select value={folderFilter} onValueChange={setFolderFilter}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{dict.exportForm.allFolders.replace("{n}", String(cards.length))}</SelectItem>
              {folderOptions.map((folder) => (
                <SelectItem key={folder.id} value={folder.id}>
                  {folder.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-end gap-2">
          <Button
            variant="outline"
            className="gap-2"
            disabled={filtered.length === 0}
            onClick={() => exportAs("csv")}
          >
            <FileSpreadsheet className="h-4 w-4" />
            CSV
          </Button>
          <Button
            variant="outline"
            className="gap-2"
            disabled={filtered.length === 0}
            onClick={() => exportAs("json")}
          >
            <FileJson className="h-4 w-4" />
            JSON
          </Button>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {dict.exportForm.nToExport.replace("{n}", String(filtered.length))}
      </p>
    </div>
  )
}
