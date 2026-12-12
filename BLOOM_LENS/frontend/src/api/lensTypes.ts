export type LensSourceType =
  | "reader_document"
  | "reader_page"
  | "selected_text"
  | "webpage_text"
  | "simplify_result"
  | "note"
  | "vocabulary_entry"
  | "text";

export type LensTransformationType =
  | "accessible_reading"
  | "simplified_explanation"
  | "very_simple_explanation"
  | "detailed_explanation"
  | "text_to_speech"
  | "visual_mind_map"
  | "concept_map"
  | "flowchart"
  | "visual_summary"
  | "quiz"
  | "vocabulary_extraction"
  | "vocabulary_explanations"
  | "flashcards"
  | "structured_study_notes"
  | "revision_notes"
  | "qa_notes"
  | "learning_summary"
  | "key_concepts"
  | "step_by_step_explanation";

export type LensPresetType =
  | "quick_understanding"
  | "complete_learning_pack"
  | "exam_preparation"
  | "visual_learning"
  | "reading_support"
  | "custom";

export type LensJobStatus =
  | "pending"
  | "running"
  | "partial_success"
  | "completed"
  | "failed"
  | "cancelled";

export type LensRunStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export type LensExportFormat = "pdf" | "docx" | "markdown" | "txt" | "json";

export interface LensSourceItem {
  source_type: LensSourceType;
  source_id: string;
  title: string;
  subtitle: string;
  page_count: number | null;
  created_at: string;
}

export interface LensSourcePreview {
  source_type: string;
  source_id: string;
  source_document_id: string | null;
  title: string;
  page_count: number | null;
  page_number: number | null;
  preview_text: string;
  metadata: Record<string, unknown>;
}

export interface LensPreset {
  id: LensPresetType;
  name: string;
  description: string;
  transformations: LensTransformationType[];
}

export interface LensTransformationRun {
  id: string;
  lens_job_id: string;
  transformation_type: LensTransformationType;
  status: LensRunStatus;
  progress: number;
  input_reference: Record<string, unknown>;
  output_feature: string | null;
  output_reference: string | null;
  error_code: string | null;
  error_message: string | null;
  retry_count: number;
  started_at: string | null;
  completed_at: string | null;
}

export interface LensResult {
  id: string;
  lens_job_id: string;
  transformation_run_id: string;
  result_type: LensTransformationType;
  result_reference: string;
  result_metadata: {
    feature?: string;
    open_route?: string;
    title?: string;
    summary?: string;
    formatted_content?: string;
    source_text?: string;
    source_document_id?: string | null;
    source_page_number?: number | null;
    key_concepts?: string[];
    nodes_preview?: Array<{ label: string; description?: string }>;
    questions_preview?: Array<{
      prompt: string;
      question_type: string;
      options?: string[];
      explanation?: string;
    }>;
    cards_preview?: Array<{ word: string; simple_definition: string; syllables: string }>;
    terms?: Array<{
      id: string;
      word: string;
      part_of_speech?: string;
      simple_definition: string;
      detailed_definition?: string;
      syllables: string;
      stressed_syllable?: string | null;
      pronunciation_guide?: string | null;
      example?: string;
    }>;
    voice_ready?: boolean;
    audio_generated_server_side?: boolean;
    [key: string]: unknown;
  };
  provenance_metadata: {
    source_type?: string;
    source_id?: string | null;
    source_document_id?: string | null;
    page_number?: number | null;
    content_origin?: string;
    [key: string]: unknown;
  };
  created_at: string;
}

export interface LensJob {
  id: string;
  user_id: string;
  source_type: LensSourceType;
  source_id: string | null;
  source_title: string;
  source_metadata: Record<string, unknown>;
  source_snapshot_reference: string;
  selected_transformations: LensTransformationType[];
  preset: LensPresetType | null;
  configuration: Record<string, unknown>;
  status: LensJobStatus;
  progress: number;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  error_message: string | null;
  transformation_runs: LensTransformationRun[];
  results: LensResult[];
}

export interface LensJobSummary {
  id: string;
  user_id: string;
  source_type: LensSourceType;
  source_id: string | null;
  source_title: string;
  selected_transformations: LensTransformationType[];
  preset: LensPresetType | null;
  status: LensJobStatus;
  progress: number;
  created_at: string;
  completed_at: string | null;
}

export interface LensJobListResponse {
  items: LensJobSummary[];
  pagination: {
    page: number;
    page_size: number;
    total_items: number;
    total_pages: number;
  };
}

export interface LensJobProgress {
  job_id: string;
  status: LensJobStatus;
  progress: number;
  total_runs: number;
  completed_runs: number;
  failed_runs: number;
  running_runs: number;
  pending_runs: number;
  cancelled_runs: number;
  runs: LensTransformationRun[];
}

export interface LensPreferences {
  id: string;
  user_id: string;
  default_preset: LensPresetType;
  default_transformations: LensTransformationType[];
  preferred_detail_level: string;
  updated_at: string;
}

export interface LensTransfer {
  source_type: LensSourceType;
  source_id?: string | null;
  page_number?: number | null;
  title?: string;
  source_text?: string;
}
