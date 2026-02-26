"use client"

import { useRef, useEffect } from "react"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Loader2, Send } from "lucide-react"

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
        placeholder="Type your answer here..."
        rows={4}
        disabled={loading || disabled}
        className="text-base resize-none"
      />
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          Press{" "}
          <kbd className="px-1.5 py-0.5 text-xs bg-muted border border-border rounded">
            ⌘ Enter
          </kbd>{" "}
          to submit
        </p>
        <Button
          onClick={onSubmit}
          disabled={!value.trim() || loading || disabled}
          className="gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Checking...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              Submit Answer
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
