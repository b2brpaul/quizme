export interface Profile {
  id: string
  first_name: string | null
  email: string | null
  avatar_url: string | null
  created_at: string
  plan?: string
  signup_channel?: string | null
  is_admin?: boolean
}

export interface Folder {
  id: string
  user_id: string
  name: string
  parent_folder_id: string | null
  created_at: string
  updated_at: string
}

export interface Card {
  id: string
  user_id: string
  folder_id: string | null
  question: string
  answer: string
  leitner_box: number
  next_review_at: string
  last_reviewed_at: string | null
  review_count: number
  correct_count: number
  created_at: string
  updated_at: string
  archived_at: string | null
  folder?: Folder | null
}

export interface ReviewHistory {
  id: string
  card_id: string
  user_id: string
  user_answer: string
  is_correct: boolean
  ai_explanation: string | null
  previous_box: number
  new_box: number
  reviewed_at: string
}

export interface EvaluationResult {
  is_correct: boolean
  explanation: string
}

export interface Stats {
  total_cards: number
  due_today: number
}

export interface CardFormData {
  question: string
  answer: string
  folder_id: string | null
}

// Mode Par cœur
export type TextKind = "theatre" | "speech" | "oral" | "pitch" | "other"

export interface LearnText {
  id: string
  user_id: string
  title: string
  kind: TextKind
  target_date: string | null
  character: string | null
  script: { speaker: string; text: string }[] | null
  created_at: string
  updated_at: string
}

export interface TextPassage {
  id: string
  text_id: string
  user_id: string
  position: number
  content: string
  cue: string | null
  cue_speaker: string | null
  /** Theatre: the short exchange this card covers (others' lines + mine). */
  dialogue: { speaker: string; text: string; mine: boolean }[] | null
  leitner_box: number
  next_review_at: string | null
  last_reviewed_at: string | null
  review_count: number
  correct_count: number
}
