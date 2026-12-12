import type { ConnectFeatureAction } from "../types";

export const BLOOM_CONNECT_VERSION = "0.1.0";
export const BLOOM_CONNECT_MIN_CHROME_VERSION = "114";
export const DEFAULT_API_BASE_URL = "http://localhost:8000/api/v1";
export const DEFAULT_WEB_APP_URL = "http://localhost:5173";

export const MAX_SELECTION_CHARS = 12000;
export const MAX_PAGE_CHARS = 24000;
export const MIN_ACTIONABLE_CHARS = 1;
export const MIN_DOCUMENT_INGEST_CHARS = 15;

export const STORAGE_KEYS = {
  AUTH_SESSION: "bloom_connect_auth_session",
  API_BASE_URL: "bloom_connect_api_base_url",
  PREFERENCES: "bloom_connect_preferences",
  PENDING_WORKFLOW: "bloom_connect_pending_workflow",
  ACTIVE_SOURCE: "bloom_connect_active_source",
} as const;

export const CONTEXT_MENU_ACTIONS: Array<{
  id: string;
  title: string;
  action: ConnectFeatureAction;
}> = [
  { id: "bloom-connect-simplify", title: "Simplify selected text", action: "simplify" },
  { id: "bloom-connect-words", title: "Explain selected word", action: "words" },
  { id: "bloom-connect-voice", title: "Read selected text", action: "voice" },
  { id: "bloom-connect-reader", title: "Open selection in BLOOM READER", action: "reader" },
  { id: "bloom-connect-notes", title: "Save selection to Notes", action: "notes" },
  {
    id: "bloom-connect-visual",
    title: "Create visual explanation",
    action: "visual",
  },
  { id: "bloom-connect-quiz", title: "Create quiz", action: "quiz" },
  { id: "bloom-connect-lens", title: "Send selection to BLOOM LENS", action: "lens" },
];

export const BLOCKED_URL_PREFIXES = [
  "chrome://",
  "chrome-extension://",
  "edge://",
  "about:",
  "file://",
  "javascript:",
  "data:",
  "view-source:",
  "https://chrome.google.com/webstore",
  "https://chromewebstore.google.com",
] as const;

export const DEFAULT_PREFERENCES = {
  font_family: "Atkinson Hyperlegible" as const,
  font_size: 18,
  line_spacing: 1.6,
  letter_spacing: 0.04,
  word_spacing: 0.12,
  theme: "cream" as const,
  default_simplification_mode: "simple" as const,
  preferred_speech_rate: 0.9,
  selected_voice_uri: null,
  allow_page_extraction: true,
  save_history_in_app: true,
  open_links_in_new_tab: true,
  web_app_base_url: DEFAULT_WEB_APP_URL,
};
