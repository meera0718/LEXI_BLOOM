export type VoiceSourceType = "text" | "reader_document" | "simplify_result";

export type VoicePlaybackStatus =
  | "ready"
  | "playing"
  | "paused"
  | "stopped"
  | "completed";

export interface BrowserVoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
  default: boolean;
}

export interface VoicePreferences {
  id: string;
  user_id: string;
  preferred_voice_identifier: string | null;
  preferred_language: string;
  speech_rate: number;
  pitch: number;
  volume: number;
  auto_scroll: boolean;
  sentence_highlighting: boolean;
  auto_continue: boolean;
  created_at: string;
  updated_at: string;
}

export type VoicePreferenceUpdate = Partial<
  Omit<VoicePreferences, "id" | "user_id" | "created_at" | "updated_at">
>;

export interface VoiceSession {
  id: string;
  user_id: string;
  source_type: VoiceSourceType | string;
  source_document_id: string | null;
  source_result_id: string | null;
  source_page_number: number | null;
  session_title: string;
  total_sentences: number;
  current_sentence_index: number;
  progress_percentage: number;
  playback_status: VoicePlaybackStatus | string;
  started_at: string | null;
  last_position_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  resolved_text: string | null;
}

export interface VoiceSessionListResponse {
  items: VoiceSession[];
  pagination: {
    page: number;
    page_size: number;
    total_items: number;
    total_pages: number;
  };
}

export interface VoiceTransfer {
  source_type: VoiceSourceType;
  source_document_id?: string | null;
  source_result_id?: string | null;
  source_page_number?: number | null;
  session_title: string;
  source_text: string;
}
