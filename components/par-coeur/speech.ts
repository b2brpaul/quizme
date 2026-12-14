"use client"

// Browser speech: text-to-speech (gives the cue) and speech recognition
// (recite into the mic). Free, on-device or browser-provided; nothing is
// sent to Keepla's servers.

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react"

export function speak(text: string, locale: string, onEnd?: () => void): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = locale === "fr" ? "fr-FR" : "en-US"
  u.rate = 0.95
  if (onEnd) {
    u.onend = onEnd
    u.onerror = onEnd
  }
  window.speechSynthesis.speak(u)
  return true
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel()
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
