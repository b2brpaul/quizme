// Leitner Box System
// Box 0: New cards — review immediately
// Box 1-7: Increasing review intervals (1, 2, 4, 8, 16, 32, 64 days)

export const LEITNER_INTERVALS: Record<number, number> = {
  0: 0,  // New card — review immediately
  1: 1,  // 1 day
  2: 2,  // 2 days
  3: 4,  // 4 days
  4: 8,  // 8 days
  5: 16, // 16 days
  6: 32, // 32 days
  7: 64, // 64 days (mastered)
}

export const MAX_BOX = 7

/**
 * Calculate the next review date based on the box number.
 */
export function calculateNextReviewDate(box: number): Date {
  const now = new Date()
  const intervalDays = LEITNER_INTERVALS[box] ?? 1

  if (intervalDays === 0) return now

  const next = new Date(now)
  next.setDate(next.getDate() + intervalDays)
  return next
}

/**
 * Returns the next box when the user answers correctly.
 * Moves up one box, maxing out at BOX 7.
 */
export function getNextBoxOnCorrect(currentBox: number): number {
  return Math.min(currentBox + 1, MAX_BOX)
}

/**
 * Returns the next box when the user answers incorrectly.
 * Always moves back to Box 1 (not Box 0, which is for unseen cards).
 */
export function getNextBoxOnIncorrect(_currentBox: number): number {
  return 1
}

/**
 * Returns true if a card is due for review now.
 */
export function isCardDue(nextReviewAt: string | Date): boolean {
  return new Date(nextReviewAt) <= new Date()
}

/**
 * Returns a Tailwind bg color class for the given box number.
 */
export function getBoxColor(box: number): string {
  const colors: Record<number, string> = {
    0: 'bg-gray-400',
    1: 'bg-red-500',
    2: 'bg-orange-500',
    3: 'bg-yellow-500',
    4: 'bg-lime-500',
    5: 'bg-green-500',
    6: 'bg-teal-500',
    7: 'bg-indigo-600',
  }
  return colors[box] ?? 'bg-gray-400'
}

/**
 * Returns a human-readable label for a box number.
 */
export function getBoxLabel(box: number, locale: 'fr' | 'en' = 'en'): string {
  if (locale === 'fr') {
    if (box === 0) return 'Nouvelle'
    if (box === MAX_BOX) return 'Ma\u00eetris\u00e9e'.normalize()
    return `Bo\u00eete ${box}`.normalize()
  }
  if (box === 0) return 'New'
  if (box === MAX_BOX) return 'Mastered'
  return `Box ${box}`
}

/**
 * Returns the interval description for a box.
 */
export function getBoxInterval(box: number, locale: 'fr' | 'en' = 'en'): string {
  const days = LEITNER_INTERVALS[box] ?? 0
  if (locale === 'fr') {
    if (days === 0) return '\u00e0 r\u00e9viser maintenant'.normalize()
    if (days === 1) return '1 jour'
    return `${days} jours`
  }
  if (days === 0) return 'review now'
  if (days === 1) return '1 day'
  return `${days} days`
}
