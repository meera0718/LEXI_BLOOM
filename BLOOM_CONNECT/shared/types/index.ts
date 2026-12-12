export type ConnectFeatureAction =
  | "reader"
  | "simplify"
  | "voice"
  | "visual"
  | "quiz"
  | "words"
  | "notes"
  | "lens";

export type ConnectSourceMode = "selected_text" | "full_page";

export type ConnectSourceType =
  | "selected_text"
  | "article"
  | "webpage"
  | "lms_lesson"
  | "pdf"
  | "video_transcript";

export type ConnectTheme = "cream" | "paper" | "mint" | "high_contrast";

export type ConnectSimplificationMode = "simple" | "very_simple" | "balanced";

export interface TranscriptSegment {
  timestamp?: string;
  text: string;
}

export interface PageSourceContext {
  title: string;
  url: string;
  domain: string;
  text: string;
  surroundingContext?: string;
  mode: ConnectSourceMode;
  sourceType?: ConnectSourceType;
  adapterId?: string;
  headings?: string[];
  paragraphs?: string[];
  lists?: string[];
  tables?: string[];
  transcriptSegments?: TranscriptSegment[];
  attribution?: string;
  capturedAt: string;
  truncated?: boolean;
  warnings?: string[];
}

export interface ConnectUser {
  id: string;
  email: string;
  is_active: boolean;
  created_at: string;
}

export interface ConnectSessionInfo {
  id: string;
  device_label: string;
  extension_version: string;
  last_active_at: string;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
}

export interface ConnectAuthSessionState {
  accessToken: string;
  refreshToken: string;
  expiresAtIso: string;
  session: ConnectSessionInfo;
  user: ConnectUser;
}

export interface ConnectPreferences {
  id?: string;
  user_id?: string;
  font_family:
    | "Atkinson Hyperlegible"
    | "Lexend"
    | "OpenDyslexic"
    | "Verdana"
    | "Arial";
  font_size: number;
  line_spacing: number;
  letter_spacing: number;
  word_spacing: number;
  theme: ConnectTheme;
  default_simplification_mode: ConnectSimplificationMode;
  preferred_speech_rate: number;
  selected_voice_uri: string | null;
  allow_page_extraction: boolean;
  save_history_in_app: boolean;
  open_links_in_new_tab: boolean;
  web_app_base_url: string;
}

export interface ConnectCapabilities {
  extension_version: string;
  min_chrome_version: string;
  api_version: string;
  max_selection_chars: number;
  max_page_chars: number;
  supported_themes: string[];
  supported_simplification_modes: string[];
  supported_lens_presets: string[];
  privacy_summary: string;
}

export interface ConnectActivityItem {
  feature: ConnectFeatureAction;
  item_id: string;
  title: string;
  subtitle: string;
  status: string;
  created_at: string;
  app_path: string;
}

export interface PendingConnectWorkflow {
  requestId: string;
  action: ConnectFeatureAction;
  source: PageSourceContext;
  createdAt: string;
}
