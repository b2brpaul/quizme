"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Eye, Mic, Play, RotateCcw, SkipForward, Square, Type, Volume2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/components/i18n/locale-provider"
import {
  compareRecitation,
  isHeading,
  maskPassage,
  PASS_ACCURACY,
  rehearsalStarts,
  withCue,
  type ScriptLine,
} from "@/lib/par-coeur"
import { readRehearsal, writeRehearsal, type RehearsalRecord } from "@/lib/rehearsal-store"
import { speak, stopSpeaking, useRecognition } from "@/components/par-coeur/speech"
import { VoicePicker } from "@/components/par-coeur/voice-picker"

interface Props {
  textId: string
  title: string
  /** Whole scene in order. Lines whose speaker is `me` are the user's. */
  lines: ScriptLine[]
  me: string
}

type Help = "none" | "letters" | "shown"

export function Rehearsal({ textId, title, lines, me }: Props) {
  const { dict, locale } = useI18n()
  const t = dict.parCoeur
  const [started, setStarted] = useState(false)
  const [from, setFrom] = useState(0)
  const [choice, setChoice] = useState(0)
  const [saved, setSaved] = useState<RehearsalRecord>({})
  const [index, setIndex] = useState(0)
  const [help, setHelp] = useState<Help>("none")
  const [autoRead, setAutoRead] = useState(true)
  const [held, setHeld] = useState(0)
  const mic = useRecognition(locale)
  const bottom = useRef<HTMLDivElement>(null)

  const starts = useMemo(() => rehearsalStarts(lines, me), [lines, me])
  const myTotal = useMemo(() => lines.slice(from).filter((l) => l.speaker === me).length, [lines, me, from])
  const isTheatre = lines.some((l) => l.speaker && l.speaker !== me)
  const done = started && index >= lines.length

  useEffect(() => {
    const rec = readRehearsal(textId)
    setSaved(rec)
    if (rec.resume && rec.resume < lines.length) setChoice(-1)
  }, [textId, lines.length])

  // Leaving mid-way keeps the spot, so next time "resume" is offered.
  useEffect(() => {
    if (!started || done) return
    if (index > from) writeRehearsal(textId, { resume: index })
  }, [started, done, index, from, textId])

  useEffect(() => {
    if (!done) return
    const rec = { last: { at: new Date().toISOString(), ok: held, n: myTotal, full: from === 0 }, resume: undefined }
    writeRehearsal(textId, rec)
    setSaved((s) => ({ ...s, ...rec }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done])
  const line = lines[index]
  const mine = line?.speaker === me
  const result = useMemo(
    () => (mine && !mic.listening && mic.transcript ? compareRecitation(line.text, mic.transcript) : null),
    [mine, line, mic.listening, mic.transcript],
  )

  // Other parts: read aloud, then move on by themselves.
  useEffect(() => {
    if (!started || done || !line || mine) return
    if (!line.speaker) {
      // Stage directions and scene headings: shown in the past lines, never a stop.
      setIndex((i) => (i === index ? i + 1 : i))
      return
    }
    if (!autoRead) return
    const ok = speak(line.text, locale, () => setIndex((i) => (i === index ? i + 1 : i)))
    return () => {
      if (ok) stopSpeaking()
    }
  }, [started, index, line, mine, done, autoRead, locale])

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [index, help])

  function next() {
    stopSpeaking()
    mic.stop()
    if (mine) {
      const passedByVoice = result ? result.accuracy >= PASS_ACCURACY : false
      if (help === "none" || (help === "letters" && passedByVoice)) setHeld((h) => h + 1)
    }
    mic.reset()
    setHelp("none")
    setIndex((i) => i + 1)
  }

  function begin(at: number) {
    stopSpeaking()
    mic.stop()
    mic.reset()
    setHelp("none")
    setHeld(0)
    setFrom(at)
    setIndex(at)
    setStarted(true)
  }

  function startChosen() {
    if (choice === -1 && saved.resume) return begin(saved.resume)
    const s = starts[choice] ?? starts[0]
    begin(s.kind === "line" ? withCue(lines, s.index, me) : s.index)
  }

  function restart() {
    setStarted(false)
    setChoice(0)
  }

  function toggleMic() {
    if (mic.listening) return mic.stop()
    if (!mic.start()) toast.error(t.micUnsupported)
  }

  const past = lines.slice(Math.max(from, index - 6), index)

  if (!started) {
    const scenes = starts.filter((s) => s.kind === "scene")
    const myLines = starts.filter((s) => s.kind === "line")
    return (
      <div className="mx-auto max-w-2xl space-y-5 pb-10">
        <Link href={`/dashboard/par-coeur/${textId}`} className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <X className="h-5 w-5 shrink-0" />
          <span className="truncate">{title}</span>
        </Link>
        <div>
          <h1 className="text-2xl font-bold">{isTheatre ? t.rehearsalTitle : t.rehearsalTitleSolo}</h1>
          <p className="text-sm text-muted-foreground">{isTheatre ? t.rehearsalHint : t.rehearsalHintSolo}</p>
        </div>
        {saved.last && (
          <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
            {t.rehearsalLast
              .replace("{ok}", String(saved.last.ok))
              .replace("{n}", String(saved.last.n))
              .replace("{date}", new Date(saved.last.at).toLocaleDateString(locale, { day: "numeric", month: "long" }))}
          </p>
        )}
        <div className="space-y-4 rounded-2xl border bg-white p-5">
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">{t.rehearsalFrom}</span>
            <select
              className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
              value={choice}
              onChange={(e) => setChoice(Number(e.target.value))}
            >
              {saved.resume !== undefined && saved.resume < lines.length && (
                <option value={-1}>{t.rehearsalResume}</option>
              )}
              <option value={0}>{t.rehearsalFromStart}</option>
              {scenes.length > 0 && (
                <optgroup label={t.rehearsalScenes}>
                  {scenes.map((s) => (
                    <option key={s.index} value={starts.indexOf(s)}>
                      {s.label}
                    </option>
                  ))}
                </optgroup>
              )}
              {myLines.length > 1 && (
                <optgroup label={isTheatre ? t.rehearsalMyLines : t.rehearsalPassages}>
                  {myLines.map((s) => (
                    <option key={s.index} value={starts.indexOf(s)}>
                      {`${s.n}. ${s.label}`}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
          {isTheatre && (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input type="checkbox" checked={autoRead} onChange={(e) => setAutoRead(e.target.checked)} />
              {t.autoRead}
            </label>
          )}
          {isTheatre && <VoicePicker />}
          <Button size="lg" className="w-full gap-2" onClick={startChosen}>
            <Play className="h-4 w-4" />
            {t.rehearsalGo}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-10">
      <div className="flex items-center justify-between gap-3">
        <Link href={`/dashboard/par-coeur/${textId}`} className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <X className="h-5 w-5 shrink-0" />
          <span className="truncate">{title}</span>
        </Link>
        <span className="shrink-0 text-xs font-medium text-muted-foreground">
          {lines.slice(from, index).filter((l) => l.speaker === me).length}/{myTotal}
        </span>
      </div>

      <div className="space-y-3">
        {past.map((l, i) => (
          <ScriptBubble key={index - past.length + i} line={l} me={me} faded solo={!isTheatre} />
        ))}

        {!done && line && !mine && <ScriptBubble line={line} me={me} />}

        {!done && line && mine && (
          <div className="rounded-2xl border-2 border-indigo-500 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-indigo-600">
              {isTheatre ? `${me} · ` : ""}
              {t.yourTurn}
            </p>
            {help === "shown" ? (
              <p className="mt-2 whitespace-pre-line text-lg leading-relaxed">{line.text}</p>
            ) : help === "letters" ? (
              <p className="mt-2 whitespace-pre-line text-lg leading-relaxed">
                {maskPassage(line.text, 2).map((tok, i) => (
                  <span key={i} className={tok.isWord && tok.hidden ? "text-indigo-400" : ""}>
                    {tok.shown}
                  </span>
                ))}
              </p>
            ) : (
              <p className="mt-2 text-lg text-slate-300">· · ·</p>
            )}
            {(mic.listening || mic.transcript) && (
              <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm italic text-slate-600">
                {mic.transcript || t.micListening}
              </p>
            )}
            {result && (
              <p className={`mt-2 text-sm font-semibold ${result.accuracy >= PASS_ACCURACY ? "text-emerald-700" : "text-rose-700"}`}>
                {t.accuracy.replace("{n}", String(Math.round(result.accuracy * 100)))}
              </p>
            )}
          </div>
        )}

        {done && (
          <div className="rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 p-6 text-center text-white">
            <p className="text-4xl">👏</p>
            <p className="mt-2 text-lg font-semibold">
              {(isTheatre ? t.rehearsalDone : t.rehearsalDoneSolo).replace("{ok}", String(held)).replace("{n}", String(myTotal))}
            </p>
          </div>
        )}
        <div ref={bottom} />
      </div>

      <div className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-wrap justify-center gap-2 rounded-2xl bg-white/90 p-2 backdrop-blur">
        {done ? (
          <>
            <Button variant="outline" className="gap-2" onClick={restart}>
              <RotateCcw className="h-4 w-4" />
              {t.rehearsalAgain}
            </Button>
            <Button asChild>
              <Link href={`/dashboard/par-coeur/${textId}`}>{t.backToText}</Link>
            </Button>
          </>
        ) : mine ? (
          <>
            {mic.supported && (
              <Button variant={mic.listening ? "destructive" : "secondary"} className="gap-2" onClick={toggleMic}>
                {mic.listening ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {mic.listening ? t.micStop : t.mic}
              </Button>
            )}
            {help === "none" && (
              <Button variant="outline" className="gap-2" onClick={() => setHelp("letters")}>
                <Type className="h-4 w-4" />
                {t.hintLetters}
              </Button>
            )}
            {help !== "shown" && (
              <Button variant="outline" className="gap-2" onClick={() => setHelp("shown")}>
                <Eye className="h-4 w-4" />
                {t.showLine}
              </Button>
            )}
            <Button className="gap-2" onClick={next}>
              <SkipForward className="h-4 w-4" />
              {t.nextLine}
            </Button>
          </>
        ) : (
          <>
            {line?.speaker && (
              <Button variant="outline" className="gap-2" onClick={() => speak(line.text, locale)}>
                <Volume2 className="h-4 w-4" />
                {t.listenCue}
              </Button>
            )}
            <Button className="gap-2" onClick={next}>
              <SkipForward className="h-4 w-4" />
              {t.nextLine}
            </Button>
          </>
        )}
      </div>
    </div>
  )
}

function ScriptBubble({ line, me, faded = false, solo = false }: { line: ScriptLine; me: string; faded?: boolean; solo?: boolean }) {
  if (!line.speaker && isHeading(line.text)) {
    return (
      <p className="pt-2 text-center text-xs font-bold uppercase tracking-widest text-slate-400">{line.text}</p>
    )
  }
  if (!line.speaker) {
    return <p className={`text-center text-sm italic text-slate-500 ${faded ? "opacity-60" : ""}`}>({line.text})</p>
  }
  const mine = line.speaker === me
  return (
    <div className={`rounded-2xl p-4 ${mine ? "ml-8 bg-indigo-50" : "mr-8 bg-slate-100"} ${faded ? "opacity-60" : ""}`}>
      {!solo && (
        <p className={`text-xs font-bold uppercase tracking-wide ${mine ? "text-indigo-600" : "text-slate-500"}`}>{line.speaker}</p>
      )}
      <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-800">{line.text}</p>
    </div>
  )
}
