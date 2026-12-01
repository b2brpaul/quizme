import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date, locale: 'fr' | 'en' = 'en'): string {
  return new Date(date).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatRelativeDate(date: string | Date, locale: 'fr' | 'en' = 'en'): string {
  const now = new Date()
  const target = new Date(date)
  const diffMs = target.getTime() - now.getTime()
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))

  if (locale === 'fr') {
    if (diffDays <= 0) return '\u00c0 r\u00e9viser maintenant'.normalize()
    if (diffDays === 1) return '\u00c0 r\u00e9viser demain'.normalize()
    if (diffDays < 7) return `\u00c0 r\u00e9viser dans ${diffDays} jours`.normalize()
    return `\u00c0 r\u00e9viser le ${formatDate(date, locale)}`.normalize()
  }

  if (diffDays <= 0) return 'Due now'
  if (diffDays === 1) return 'Due tomorrow'
  if (diffDays < 7) return `Due in ${diffDays} days`
  return `Due ${formatDate(date, locale)}`
}
