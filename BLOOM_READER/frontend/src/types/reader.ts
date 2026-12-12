export type DocumentFormat =
  | "pdf"
  | "docx"
  | "txt"
  | "pptx"
  | "jpg"
  | "jpeg"
  | "png";

export type ProcessingStatus = "queued" | "processing" | "completed" | "failed";

export interface DocumentMetadata {
  id: string;
  original_filename: string;
  original_format: DocumentFormat | string;
  mime_type: string;
  file_size: number;
  checksum: string;
  storage_provider: string;
  processing_status: ProcessingStatus | string;
  extraction_status: string;
  page_count: number;
  language: string | null;
  warnings: string[] | null;
  processing_metadata: Record<string, unknown> | null;
  last_opened_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentUploadResponse {
  document: DocumentMetadata;
  job_id: string;
  job_status: string;
  message: string;
}

export interface PaginationMeta {
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
}

export interface DocumentListResponse {
  items: DocumentMetadata[];
  pagination: PaginationMeta;
}

export interface DocumentPage {
  id: string;
  document_id: string;
  page_number: number;
  section_id: string;
  extracted_text: string;
  extraction_method: string;
  ocr_used: boolean;
  ocr_engine: string | null;
  ocr_language: string | null;
  ocr_confidence: number | null;
  processing_status: string;
  page_metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface DocumentContentResponse {
  document_id: string;
  original_filename: string;
  original_format: string;
  processing_status: string;
  extraction_status: string;
  page_count: number;
  language: string | null;
  warnings: string[];
  extracted_text: string;
  pages: DocumentPage[];
}

export interface ExtractionJob {
  id: string;
  document_id: string;
  status: ProcessingStatus | string;
  processing_stage: string;
  progress_percentage: number;
  attempt_count: number;
  error_code: string | null;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExtractionStatusResponse {
  document_id: string;
  processing_status: string;
  extraction_status: string;
  page_count: number;
  warnings: string[];
  latest_job: ExtractionJob | null;
}

export interface ReadingPreferences {
  id: string;
  user_id: string;
  preferred_font_family: string;
  font_size: number;
  font_weight: number;
  line_spacing: number;
  letter_spacing: number;
  word_spacing: number;
  text_alignment: "left" | "center" | "right" | "justify";
  paragraph_width: number;
  text_color: string;
  background_color: string;
  reading_ruler_enabled: boolean;
  reading_focus_mode: "none" | "line" | "paragraph";
  keyword_highlighting_enabled: boolean;
  updated_at: string;
}

export type ReadingPreferenceUpdate = Partial<
  Omit<ReadingPreferences, "id" | "user_id" | "updated_at">
>;

export interface ReaderToSimplifyTransfer {
  source_text: string;
  source_document_id: string;
  source_page_number: number;
  source_section_id: string;
  document_filename: string;
}

export type LibrarySortBy = "recently_opened" | "upload_date" | "alphabetical";

export type ReaderScrollMode = "paginated" | "continuous";

export type ReaderPresetId =
  | "comfortable"
  | "wide_spacing"
  | "focus_reading"
  | "large_text"
  | "low_distraction";

export interface ReaderSearchMatch {
  pageNumber: number;
  blockIndex: number;
  snippet: string;
}

export type StructuredBlock =
  | { kind: "heading"; level: 1 | 2 | 3; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "table"; headers: string[]; rows: string[][] }
  | { kind: "paragraph"; text: string };
