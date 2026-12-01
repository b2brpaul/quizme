"use client"

import { useState, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, Folder } from "@/types"
import { CardItem } from "./card-item"
import { CardForm } from "./card-form"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { FolderSidebar } from "./folder-sidebar"
import { WelcomeTour } from "@/components/onboarding/welcome-tour"
import Link from "next/link"
import { Plus, Search, LayoutGrid, List, SortAsc, ChevronDown, FolderOpen, Dumbbell, Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"
import { useI18n } from "@/components/i18n/locale-provider"

type SortOption = "created_desc" | "created_asc" | "alpha" | "box" | "next_review"

interface CardListProps {
  initialCards: Card[]
  initialFolders: Folder[]
  dueCount?: number
}

export function CardList({ initialCards, initialFolders, dueCount = 0 }: CardListProps) {
  const [cards, setCards] = useState<Card[]>(initialCards)
  const [folders, setFolders] = useState<Folder[]>(initialFolders)
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [sort, setSort] = useState<SortOption>("created_desc")
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid")
  const [showCardForm, setShowCardForm] = useState(false)
  const [editingCard, setEditingCard] = useState<Card | null>(null)
  const [showSidebar, setShowSidebar] = useState(false)
  const supabase = createClient()
  const { dict } = useI18n()

  const refreshCards = useCallback(async () => {
    const { data } = await supabase
      .from("cards")
      .select("*, folder:folders(id, name, user_id, parent_folder_id, created_at, updated_at)")
      .order("created_at", { ascending: false })
    if (data) setCards((data as Card[]).filter((c) => !c.archived_at))
  }, [supabase])

  const refreshFolders = useCallback(async () => {
    const { data } = await supabase
      .from("folders")
      .select("*")
      .order("name")
    if (data) setFolders(data as Folder[])
  }, [supabase])

  // Filter
  const filtered = cards.filter((card) => {
    const matchesFolder =
      selectedFolderId === null || card.folder_id === selectedFolderId
    const matchesSearch =
      !search ||
      card.question.toLowerCase().includes(search.toLowerCase()) ||
      card.answer.toLowerCase().includes(search.toLowerCase())
    return matchesFolder && matchesSearch
  })

  // Sort
  const sorted = [...filtered].sort((a, b) => {
    switch (sort) {
      case "created_asc":
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      case "created_desc":
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      case "alpha":
        return a.question.localeCompare(b.question)
      case "box":
        return b.leitner_box - a.leitner_box
      case "next_review":
        return (
          new Date(a.next_review_at).getTime() -
          new Date(b.next_review_at).getTime()
        )
      default:
        return 0
    }
  })

  const currentFolder = folders.find((f) => f.id === selectedFolderId)

  return (
    <div className="space-y-4 md:space-y-6">
      <WelcomeTour />

      {/* Home page header */}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">{dict.knowledge.title}</h1>
        <p className="text-sm text-muted-foreground max-w-xl">
          {dict.knowledge.subtitle}
        </p>
      </div>

      {/* Next best action banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Link
          href="/dashboard/train"
          className={cn(
            "flex items-center gap-4 rounded-xl border px-5 py-4 transition-colors",
            dueCount > 0
              ? "border-indigo-200 bg-indigo-50 hover:bg-indigo-100"
              : "border-border bg-muted/40 hover:bg-accent"
          )}
        >
          <div className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
            dueCount > 0 ? "bg-indigo-600 text-white" : "bg-muted text-muted-foreground"
          )}>
            <Dumbbell className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className={cn("font-semibold text-sm", dueCount > 0 ? "text-indigo-900" : "text-foreground")}>
              {dueCount > 0 ? (dueCount === 1 ? dict.knowledge.dueSingular : dict.knowledge.duePlural).replace("{n}", String(dueCount)) : dict.knowledge.noDue}
            </p>
            <p className={cn("text-xs", dueCount > 0 ? "text-indigo-600" : "text-muted-foreground")}>
              {dueCount > 0 ? dict.knowledge.tapToTrain : dict.knowledge.allCaughtUpBanner}
            </p>
          </div>
        </Link>

        <button
          onClick={() => { setEditingCard(null); setShowCardForm(true) }}
          className="flex items-center gap-4 rounded-xl border border-border bg-background px-5 py-4 hover:bg-accent transition-colors text-left"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-sm">{dict.knowledge.createCard}</p>
            <p className="text-xs text-muted-foreground">{dict.knowledge.createCardSub}</p>
          </div>
        </button>
      </div>

    <div className="flex flex-col md:flex-row gap-4 md:gap-6">
      {/* Mobile: collapsible folder picker */}
      <div className="md:hidden">
        <button
          onClick={() => setShowSidebar(!showSidebar)}
          className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg border border-border text-sm font-medium bg-background hover:bg-accent transition-colors"
        >
          <FolderOpen className="h-4 w-4 text-muted-foreground shrink-0" />
          <span className="flex-1 text-left truncate">
            {selectedFolderId
              ? (folders.find((f) => f.id === selectedFolderId)?.name ?? dict.knowledge.folderFallback)
              : `${dict.knowledge.allCards} (${cards.length})`}
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 text-muted-foreground transition-transform shrink-0",
              showSidebar && "rotate-180"
            )}
          />
        </button>
        {showSidebar && (
          <div className="mt-2 border border-border rounded-lg p-2">
            <FolderSidebar
              folders={folders}
              selectedFolderId={selectedFolderId}
              onSelectFolder={(id) => {
                setSelectedFolderId(id)
                setShowSidebar(false)
              }}
              onFoldersChange={refreshFolders}
              totalCards={cards.length}
            />
          </div>
        )}
      </div>

      {/* Desktop: always-visible sidebar */}
      <div className="hidden md:block">
        <FolderSidebar
          folders={folders}
          selectedFolderId={selectedFolderId}
          onSelectFolder={setSelectedFolderId}
          onFoldersChange={refreshFolders}
          totalCards={cards.length}
        />
      </div>

      {/* Main content */}
      <div className="flex-1 min-w-0">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-semibold">
              {currentFolder ? currentFolder.name : dict.knowledge.allCards}
            </h2>
            <p className="text-sm text-muted-foreground">
              {sorted.length} {{sorted.length === 1 ? dict.knowledge.cardSingular : dict.knowledge.cardPlural}}
            </p>
          </div>
          <Button
            onClick={() => {
              setEditingCard(null)
              setShowCardForm(true)
            }}
            className="gap-2"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">{dict.knowledge.newCard}</span>
            <span className="sm:hidden">{dict.knowledge.newCardShort}</span>
          </Button>
        </div>

        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row gap-2 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={dict.knowledge.searchPlaceholder}
              className="pl-9"
            />
          </div>

          <div className="flex items-center gap-2">
            <Select value={sort} onValueChange={(v) => setSort(v as SortOption)}>
              <SelectTrigger className="flex-1 sm:w-[160px] gap-2">
                <SortAsc className="h-4 w-4" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="created_desc">{dict.knowledge.sortNewest}</SelectItem>
                <SelectItem value="created_asc">{dict.knowledge.sortOldest}</SelectItem>
                <SelectItem value="alpha">{dict.knowledge.sortAlpha}</SelectItem>
                <SelectItem value="box">{dict.knowledge.sortBox}</SelectItem>
                <SelectItem value="next_review">{dict.knowledge.sortNextReview}</SelectItem>
              </SelectContent>
            </Select>

            <div className="flex items-center border border-border rounded-md shrink-0">
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "h-9 w-9 rounded-r-none",
                  viewMode === "grid" && "bg-accent"
                )}
                onClick={() => setViewMode("grid")}
              >
                <LayoutGrid className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "h-9 w-9 rounded-l-none border-l border-border",
                  viewMode === "list" && "bg-accent"
                )}
                onClick={() => setViewMode("list")}
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Cards */}
        {sorted.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
              <Plus className="h-8 w-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-semibold text-slate-700 mb-2">
              {search ? dict.knowledge.noCardsFound : dict.knowledge.noCardsYet}
            </h3>
            <p className="text-muted-foreground text-sm mb-6">
              {search ? dict.knowledge.tryDifferentSearch : dict.knowledge.createFirstBody}
            </p>
            {!search && (
              <Button
                onClick={() => {
                  setEditingCard(null)
                  setShowCardForm(true)
                }}
                className="gap-2"
              >
                <Plus className="h-4 w-4" />
                {dict.knowledge.createFirstBtn}
              </Button>
            )}
          </div>
        ) : (
          <div
            className={cn(
              viewMode === "grid"
                ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
                : "flex flex-col gap-3"
            )}
          >
            {sorted.map((card) => (
              <CardItem
                key={card.id}
                card={card}
                folders={folders}
                onEdit={(c) => {
                  setEditingCard(c)
                  setShowCardForm(true)
                }}
                onDelete={refreshCards}
                onDuplicate={refreshCards}
                onFolderChange={refreshCards}
              />
            ))}
          </div>
        )}
      </div>

      <CardForm
        open={showCardForm}
        onOpenChange={setShowCardForm}
        card={editingCard}
        folders={folders}
        defaultFolderId={selectedFolderId}
        onSuccess={refreshCards}
      />
    </div>
    </div>
  )
}
