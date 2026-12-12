export type VocabularySourceType =
  | "manual"
  | "reader_document"
  | "simplify_result"
  | "quiz";

export type VocabularyReviewStatus =
  | "new"
  | "learning"
  | "needs_practice"
  | "revisit"
  | "known"
  | "mastered";

export type FlashcardReviewOutcome = "known" | "needs_practice";

export interface PronunciationMetadata {
  pronunciation_guide: string;
  phonetic_transcription: string | null;
  ipa_available: boolean;
  audio_available: boolean;
  tts_provider: string;
  tts_text: string;
  language: string;
  note: string;
}

export interface SyllableBreakdown {
  syllables: string[];
  syllable_count: number;
  segmented_display: string;
  stressed_syllable?: string | null;
  stressed_index?: number | null;
  is_approximation: boolean;
  method: string;
  pronunciation_guidance: string;
  limitation_note: string;
}

export interface VocabularyEntry {
  id: string;
  user_id: string;
  word: string;
  normalized_word: string;
  language: string;
  part_of_speech: string;
  simple_definition: string;
  detailed_definition: string;
  context_sentence: string | null;
  context_meaning: string;
  context_explanation: {
    meaning_in_context?: string;
    why_used_here?: string;
    simpler_sentence?: string | null;
    has_multiple_meanings?: boolean;
    original_sentence_preserved?: string | null;
  };
  simpler_sentence: string | null;
  alternative_meanings: string[];
  example_sentences: {
    simple?: string;
    everyday?: string;
    context_specific?: string;
  };
  pronunciation_metadata: PronunciationMetadata;
  syllable_breakdown: SyllableBreakdown;
  word_forms: {
    root_word?: string | null;
    prefix?: string | null;
    suffix?: string | null;
    related_forms?: string[];
    inflections?: string[];
    synonyms?: string[];
    antonyms?: string[];
  };
  learning_tips: {
    memory_aid?: string;
    word_association?: string | null;
    common_usage_mistakes?: string | null;
    related_vocabulary?: string[];
  };
  category: string;
  difficulty_level: string;
  is_saved: boolean;
  is_difficult: boolean;
  review_status: VocabularyReviewStatus;
  personal_notes: string | null;
  source_type: VocabularySourceType;
  source_document_id: string | null;
  source_result_id: string | null;
  source_quiz_id: string | null;
  source_page_number: number | null;
  source_reference_metadata: Record<string, unknown>;
  review_count: number;
  correct_streak: number;
  next_review_at: string | null;
  last_reviewed_at: string | null;
  collection_ids: string[];
  created_at: string;
  updated_at: string;
}

export interface VocabularyEntryListResponse {
  items: VocabularyEntry[];
  pagination: {
    page: number;
    page_size: number;
    total_items: number;
    total_pages: number;
  };
}

export interface VocabularyCollection {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  color_tag: string;
  entry_count: number;
  created_at: string;
  updated_at: string;
}

export interface FlashcardSession {
  id: string;
  user_id: string;
  title: string;
  collection_id: string | null;
  entry_ids: string[];
  cards: VocabularyEntry[];
  current_index: number;
  reviewed_count: number;
  known_count: number;
  needs_practice_count: number;
  shuffled: boolean;
  status: "in_progress" | "completed";
  started_at: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface VocabularyReviewRecord {
  id: string;
  user_id: string;
  entry_id: string;
  session_id: string | null;
  outcome: FlashcardReviewOutcome;
  previous_status: string;
  new_status: string;
  scheduled_interval_days: number;
  next_review_at: string;
  response_time_ms: number | null;
  reviewed_at: string;
  updated_entry?: VocabularyEntry | null;
}

export interface VocabularyStatistics {
  total_explored: number;
  total_saved: number;
  difficult_count: number;
  new_count: number;
  learning_count: number;
  needs_practice_count: number;
  revisit_count: number;
  known_count: number;
  mastered_count: number;
  due_for_review_count: number;
  total_reviews_completed: number;
  known_reviews_count: number;
  needs_practice_reviews_count: number;
  accuracy_percentage: number;
  total_collections: number;
}

export interface VocabularyPreferences {
  id: string;
  user_id: string;
  preferred_language: string;
  show_syllables_by_default: boolean;
  auto_pronounce: boolean;
  speech_rate: number;
  font_size: number;
  daily_review_goal: number;
  updated_at: string;
}

export interface WordsTransfer {
  word: string;
  context_sentence?: string | null;
  source_type: VocabularySourceType;
  source_document_id?: string | null;
  source_result_id?: string | null;
  source_quiz_id?: string | null;
  source_page_number?: number | null;
}
