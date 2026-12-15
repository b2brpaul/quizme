"use client"

// Browser speech: text-to-speech (gives the cue) and speech recognition
// (recite into the mic). Free, on-device or browser-provided; nothing is
// sent to Keepla's servers.

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react"

// ------------------------------------------------------------------
// Voices: browsers ship from robotic (eSpeak, "compact") to very natural
// (Edge "Natural", Chrome "Google", Apple "Premium/Enhanced/Siri") voices.
// Pick the most natural one for the language; the user can override it.
// ------------------------------------------------------------------

const VOICE_KEY = "keepla-voice"
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

function synth(): SpeechSynthesis | null {
  return typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null
}

const langOf = (locale: string) => (locale === "fr" ? "fr" : "en")

function voiceScore(v: SpeechSynthesisVoice, locale: string): number {
  const n = v.name
  let s = 0
  if (/natural|neural|online/i.test(n)) s += 6
  if (/premium/i.test(n)) s += 5
  if (/enhanced|améliorée?/i.test(n)) s += 4
  if (/siri/i.test(n)) s += 4
  if (/google/i.test(n)) s += 3
  if (/compact|espeak|e-speak|robot/i.test(n)) s -= 6
  if (v.lang.replace("_", "-").toLowerCase() === (locale === "fr" ? "fr-fr" : "en-us")) s += 1
  if (v.default) s += 0.5
  return s
}

/** Voices for the language, most natural first. */
export function listVoices(locale: string): SpeechSynthesisVoice[] {
  const all = synth()?.getVoices() ?? []
  const lang = langOf(locale)
  return all
    .filter((v) => v.lang.toLowerCase().startsWith(lang))
    .sort((a, b) => voiceScore(b, locale) - voiceScore(a, locale))
}

export function getPreferredVoice(): string {
  try {
    return localStorage.getItem(VOICE_KEY) ?? ""
  } catch {
    return ""
  }
}

export function setPreferredVoice(name: string) {
  try {
    if (name) localStorage.setItem(VOICE_KEY, name)
    else localStorage.removeItem(VOICE_KEY)
  } catch {
    // private mode: keep the automatic choice
  }
  notify()
}

function pickVoice(locale: string): SpeechSynthesisVoice | null {
  const voices = listVoices(locale)
  const preferred = getPreferredVoice()
  return voices.find((v) => v.name === preferred) ?? voices[0] ?? null
}

function subscribeVoices(cb: () => void) {
  listeners.add(cb)
  const s = synth()
  s?.addEventListener?.("voiceschanged", cb)
  return () => {
    listeners.delete(cb)
    s?.removeEventListener?.("voiceschanged", cb)
  }
}

/** Voice names for the language (best first) and the chosen one; "" = automatic. */
export function useVoices(locale: string) {
  const key = useSyncExternalStore(
    subscribeVoices,
    () => `${getPreferredVoice()}|${listVoices(locale).map((v) => v.name).join("|")}`,
    () => "",
  )
  const [preferred, ...names] = key.split("|")
  return { names: names.filter(Boolean), preferred: preferred ?? "", setPreferred: setPreferredVoice }
}

export function speak(text: string, locale: string, onEnd?: () => void): boolean {
  const s = synth()
  if (!s) return false
  s.cancel()
  const u = new SpeechSynthesisUtterance(text)
  const voice = pickVoice(locale)
  if (voice) u.voice = voice
  u.lang = voice?.lang ?? (locale === "fr" ? "fr-FR" : "en-US")
  u.rate = voice && voiceScore(voice, locale) >= 3 ? 1 : 0.95
  if (onEnd) {
    u.onend = onEnd
    u.onerror = onEnd
  }
  s.speak(u)
  return true
}

export function stopSpeaking() {
  synth()?.cancel()
}

// Minimal typing for the (still prefixed in Chrome/Safari) Web Speech API.
interface RecognitionResultList {
  length: number
  [i: number]: { isFinal: boolean; 0: { transcript: string } }
}
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: { resultIndex: number; results: RecognitionResultList }) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
  start(): void
  stop(): void
}

function recognitionCtor(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null
  const w = window as unknown as Record<string, unknown>
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as (new () => Recognition) | null
}

const noopSubscribe = () => () => {}

/** Live dictation: `transcript` grows while the user speaks. */
export function useRecognition(locale: string, onChange?: (text: string) => void) {
  const supported = useSyncExternalStore(noopSubscribe, () => recognitionCtor() !== null, () => false)
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })
  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState("")
  const rec = useRef<Recognition | null>(null)
  const finalText = useRef("")

  useEffect(() => () => rec.current?.stop(), [])

  const start = useCallback(() => {
    const Ctor = recognitionCtor()
    if (!Ctor) return false
    stopSpeaking()
    const r = new Ctor()
    r.lang = locale === "fr" ? "fr-FR" : "en-US"
    r.continuous = true
    r.interimResults = true
    finalText.current = ""
    setTranscript("")
    r.onresult = (e) => {
      let interim = ""
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]
        if (res.isFinal) finalText.current += `${res[0].transcript} `
        else interim += res[0].transcript
      }
      const text = (finalText.current + interim).trim()
      setTranscript(text)
      onChangeRef.current?.(text)
    }
    r.onend = () => setListening(false)
    r.onerror = () => setListening(false)
    rec.current = r
    r.start()
    setListening(true)
    return true
  }, [locale])

  const stop = useCallback(() => {
    rec.current?.stop()
    setListening(false)
  }, [])

  const reset = useCallback(() => {
    finalText.current = ""
    setTranscript("")
  }, [])

  return { supported, listening, transcript, start, stop, reset }
}
