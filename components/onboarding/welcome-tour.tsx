"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/components/i18n/locale-provider"
import { Brain, Drama, Layers, Trophy } from "lucide-react"

const TOUR_KEY = "quizme_tour_v1_done"

const icons = [Brain, Drama, Layers, Trophy]

const colors = [
  {
    header: "bg-indigo-600",
    dot: "bg-indigo-600",
    btn: "bg-indigo-600 hover:bg-indigo-700",
  },
  {
    header: "bg-violet-600",
    dot: "bg-violet-600",
    btn: "bg-violet-600 hover:bg-violet-700",
  },
  {
    header: "bg-amber-500",
    dot: "bg-amber-500",
    btn: "bg-amber-500 hover:bg-amber-600",
  },
  {
    header: "bg-emerald-600",
    dot: "bg-emerald-600",
    btn: "bg-emerald-600 hover:bg-emerald-700",
  },
]

export function WelcomeTour() {
  const [step, setStep] = useState(0)
  const [visible, setVisible] = useState(false)
  const { dict } = useI18n()

  useEffect(() => {
    if (!localStorage.getItem(TOUR_KEY)) {
      setVisible(true)
    }
  }, [])

  function dismiss() {
    localStorage.setItem(TOUR_KEY, "1")
    setVisible(false)
  }

  function next() {
    if (step < dict.tour.steps.length - 1) {
      setStep(step + 1)
    } else {
      dismiss()
    }
  }

  if (!visible) return null

  const isLast = step === dict.tour.steps.length - 1
  const current = dict.tour.steps[step]
  const Icon = icons[step]
  const c = colors[step]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl overflow-hidden">
        {/* Colored header */}
        <div className={`${c.header} px-6 pt-8 pb-10 flex flex-col items-center text-center text-white`}>
          <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center mb-4">
            <Icon className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold mb-2">{current.title}</h2>
          <p className="text-white/80 text-sm leading-relaxed">{current.body}</p>
        </div>

        {/* Footer */}
        <div className="px-6 py-5 space-y-3">
          {/* Progress dots */}
          <div className="flex items-center justify-center gap-1.5">
            {dict.tour.steps.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  i === step ? `w-5 ${c.dot}` : "w-1.5 bg-slate-200"
                }`}
              />
            ))}
          </div>

          <Button
            onClick={next}
            className={`w-full text-white ${c.btn}`}
          >
            {isLast ? dict.tour.finish : dict.tour.next}
          </Button>

          {!isLast && (
            <button
              onClick={dismiss}
              className="w-full text-xs text-muted-foreground hover:text-foreground py-1 transition-colors"
            >
              {dict.tour.skip}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
