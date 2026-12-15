"use client"

import { useMemo, useState } from "react"
import { Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/components/i18n/locale-provider"
import { buildTheatreSequences, listCharacters, type ScriptLine } from "@/lib/par-coeur"

const PAGE = 150

interface Props {
  lines: ScriptLine[]
  onChange: (lines: ScriptLine[]) => void
  role: string | null
  onRole: (role: string) => void
  onAi: () => void
  aiBusy: boolean
}

/**
 * What the machine understood, shown before anything is saved: who says
 * what, which lines are yours, and the cue you'll get for each one.
 * Every speaker can be corrected with one select.
 */
export function ScriptReview({ lines, onChange, role, onRole, onAi, aiBusy }: Props) {
  const { dict } = useI18n()
  const t = dict.parCoeur
  const [onlyMine, setOnlyMine] = useState(false)
  const [shown, setShown] = useState(PAGE)

  const characters = useMemo(() => listCharacters(lines), [lines])
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const l of lines) if (l.speaker) m.set(l.speaker, (m.get(l.speaker) ?? 0) + 1)
    return m
  }, [lines])
  const coverage = useMemo(() => {
    const total = lines.reduce((s, l) => s + l.text.length, 0)
    const spoken = lines.reduce((s, l) => s + (l.speaker ? l.text.length : 0), 0)
    return total ? Math.round((spoken / total) * 100) : 0
  }, [lines])
  const passages = useMemo(() => (role ? buildTheatreSequences(lines, role) : []), [lines, role])
  const myWords = useMemo(
    () => (role ? lines.filter((l) => l.speaker === role).reduce((s, l) => s + l.text.split(/\s+/).filter(Boolean).length, 0) : 0),
    [lines, role],
  )

  const rows = lines
    .map((l, i) => ({ l, i }))
    .filter(({ l, i }) => !onlyMine || l.speaker === role || lines[i + 1]?.speaker === role)

  function setSpeaker(i: number, speaker: string) {
    onChange(lines.map((l, k) => (k === i ? { ...l, speaker } : l)))
  }

  return (
    <div className="space-y-4">
      {/* 1. What was detected */}
      <div className="rounded-xl border border-border bg-slate-50 p-4 text-sm">
        <p className="font-semibold">
          {t.reviewDetected
            .replace("{lines}", String(lines.filter((l) => l.speaker).length))
            .replace("{chars}", String(characters.length))}
        </p>
        <p className={coverage < 70 ? "text-amber-700" : "text-muted-foreground"}>
          {t.reviewCoverage.replace("{n}", String(coverage))} {coverage < 70 && t.reviewLowCoverage}
        </p>
        <Button type="button" variant="ghost" size="sm" className="mt-1 -ml-2 gap-1.5 text-indigo-700" disabled={aiBusy} onClick={onAi}>
          <Sparkles className="h-4 w-4" />
          {t.detectRoles}
        </Button>
      </div>

      {/* 2. Your role */}
      {characters.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">{t.pickRole}</p>
          <div className="flex flex-wrap gap-2">
            {characters.map((c) => {
              const n = counts.get(c) ?? 0
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => onRole(c)}
                  className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${
                    role === c ? "border-indigo-600 bg-indigo-600 text-white" : "border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50"
                  }`}
                >
                  {c} <span className="font-normal opacity-75">· {n === 1 ? t.roleLine : t.roleLines.replace("{n}", String(n))}</span>
                </button>
              )
            })}
          </div>
          {role && (
            <p className="text-sm text-muted-foreground">
              {t.reviewRoleSummary
                .replace("{n}", String(passages.length))
                .replace("{w}", String(myWords))}
            </p>
          )}
        </div>
      )}

      {/* 3. The cues you'll get */}
      {role && passages.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">{t.reviewCuePreview}</p>
          {passages.slice(0, 2).map((p, i) => (
            <div key={i} className="space-y-1 rounded-xl border border-border bg-white p-3 text-sm">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-400">{t.reviewCard.replace("{n}", String(i + 1))}</p>
              {p.dialogue.map((d, k) => (
                <p key={k} className={`line-clamp-2 ${d.mine ? "font-medium text-indigo-800" : "italic text-amber-800"}`}>
                  {d.speaker} : {d.text}
                </p>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* 4. Every line, correctable */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">{t.reviewAllLines}</p>
          {role && (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />
              {t.reviewOnlyMine}
            </label>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{t.reviewFixHint}</p>
        <ol className="max-h-[480px] space-y-1.5 overflow-y-auto rounded-xl border border-border bg-white p-2">
          {rows.slice(0, shown).map(({ l, i }) => (
            <li key={i} className={`flex gap-2 rounded-lg p-2 text-sm ${l.speaker && l.speaker === role ? "bg-indigo-50" : ""}`}>
              <select
                value={l.speaker}
                onChange={(e) => setSpeaker(i, e.target.value)}
                className={`h-7 max-w-[9rem] shrink-0 rounded-md border border-border bg-white px-1 text-xs font-bold ${
                  l.speaker ? (l.speaker === role ? "text-indigo-700" : "text-slate-700") : "italic text-slate-400"
                }`}
              >
                <option value="">{t.reviewDirection}</option>
                {characters.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <p className={`line-clamp-3 whitespace-pre-line ${l.speaker ? "text-slate-800" : "italic text-slate-500"}`}>{l.text}</p>
            </li>
          ))}
        </ol>
        {rows.length > shown && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setShown(rows.length)}>
            {t.reviewShowAll.replace("{n}", String(rows.length))}
          </Button>
        )}
      </div>
    </div>
  )
}
