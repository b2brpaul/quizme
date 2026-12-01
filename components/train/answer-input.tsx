"use client"

import { useRef, useEffect } from "react"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Loader2, Send } from "lucide-react"
import { useI18n } from "@/components/i18n/locale-provider"

interface AnswerInputProps {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  loading: boolean
  disabled?: boolean
}

export function AnswerInput({
  value,
  onChange,
  onSubmit,
  loading,
  disabled,
}: AnswerInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const { dict } = useI18n()

  useEffect(() => {
    textareaRef.current?.focus()
  }, [])

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      if (value.trim() && !loading && !disabled) {
        onSubmit()
      }
    }
  }

  return (
    <div className="w-full max-w-2xl mx-auto space-y-3">
      <Textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={dict.train.placeholder}
        rows={4}
        disabled={loading || disabled}
        className="text-base resize-none"
      />
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {dict.train.press}{" "}
          <kbd className="px-1.5 py-0.5 text-xs bg-muted border border-border rounded">
            ⌘ Enter
          </kbd>{" "}
          {dict.train.toSubmit}
        </p>
        <Button
          onClick={onSubmit}
          disabled={!value.trim() || loading || disabled}
          className="gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {dict.train.checking}
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              {dict.train.submit}
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
