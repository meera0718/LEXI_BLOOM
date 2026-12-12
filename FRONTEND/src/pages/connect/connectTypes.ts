export type ConnectSectionTab =
  | "learn"
  | "material"
  | "tools"
  | "library"
  | "recent"
  | "settings";

export type ConnectLibraryCategory =
  | "captured_webpages"
  | "reader_documents"
  | "simplifications"
  | "visuals"
  | "quizzes"
  | "vocabulary"
  | "notes"
  | "learning_packs";

export interface ConnectCapabilities {
  extension_version: string;
  min_chrome_version: string;
  api_version: string;
  max_selection_chars: number;
  max_page_chars: number;
  privacy_summary: string;
}

export interface ConnectSessionItem {
  id: string;
  device_label: string;
  extension_version: string;
  last_active_at: string;
  expires_at: string;
}

export interface ConnectPreferences {
  default_simplification_mode: "simple" | "very_simple" | "balanced";
  preferred_speech_rate: number;
  allow_page_extraction: boolean;
  save_history_in_app: boolean;
  web_app_base_url: string;
}

export interface ConnectCapturedSource {
  document_id?: string | null;
  title: string;
  source_url: string;
  domain: string;
  source_mode: string;
  source_type: string;
  capture_status: string;
  character_count: number;
  extracted_text: string;
  captured_at: string;
  adapter_id?: string | null;
}

export interface ConnectUrlFetchResponse {
  title: string;
  source_url: string;
  domain: string;
  content: string;
  character_count: number;
  warnings: string[];
  document_id?: string | null;
}

export interface ConnectLibraryItem {
  category: ConnectLibraryCategory;
  feature: string;
  item_id: string;
  title: string;
  source_website?: string | null;
  content_type: string;
  status: string;
  created_at: string;
  last_activity: string;
  app_path: string;
}

export interface ConnectActivityItem {
  feature: string;
  item_id: string;
  title: string;
  subtitle: string;
  status: string;
  created_at: string;
  app_path: string;
}
