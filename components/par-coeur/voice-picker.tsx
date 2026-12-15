"use client"

import { useState } from "react"
import { Settings2 } from "lucide-react"
import { useI18n } from "@/components/i18n/locale-provider"
import { speak, useVoices } from "@/components/par-coeur/speech"

/** Choose the voice that gives the cues (the device's voices, free). */
export function VoicePicker() {
  const { dict, locale } = useI18n()
  const t = dict.parCoeur
  const { names, preferred, setPreferred } = useVoices(locale)
  const [open, setOpen] = useState(false)
  if (names.length === 0) return null

  function choose(name: string) {
    setPreferred(name)
    speak(locale === "fr" ? "Bonjour, je te donne la réplique." : "Hello, I'll give you your cues.", locale)
  }

  return (
    <div className="text-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
      >
        <Settings2 className="h-4 w-4" />
        {t.voice} : {preferred && names.includes(preferred) ? preferred : t.voiceAuto}
      </button>
      {open && (
        <div className="mt-2 space-y-2 rounded-xl border border-border bg-white p-3">
          <select
            value={names.includes(preferred) ? preferred : ""}
            onChange={(e) => choose(e.target.value)}
            className="h-9 w-full rounded-md border border-border bg-white px-2"
          >
            <option value="">{t.voiceAuto}</option>
            {names.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">{t.voiceHint}</p>
        </div>
      )}
    </div>
  )
}
