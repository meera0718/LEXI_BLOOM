export type SimplificationMode = "simple" | "very_simple" | "balanced";

export type SimplifyOutputStyle = "paragraphs" | "bullet_points";

export interface DifficultTermItem {
  word: string;
  simple_definition: string;
  contextual_meaning: string;
  example_sentence: string | null;
}

export interface ConceptExplanationItem {
  concept: string;
  explanation: string;
}

export interface SimplificationJob {
  id: string;
  status: string;
  simplification_mode: SimplificationMode | string;
  source_type: string;
  source_document_id: string | null;
  source_page_number: number | null;
  source_section_id: string | null;
  input_character_count: number;
  processing_stage: string;
  error_code: string | null;
  error_message: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

export interface SimplificationResult {
  id: string;
  job_id: string;
  source_document_id: string | null;
  source_page_number: number | null;
  source_section_id: string | null;
  original_text: string;
  simplified_text: string;
  simplification_mode: SimplificationMode | string;
  key_concepts: string[];
  difficult_terms: DifficultTermItem[];
  explanation_notes: ConceptExplanationItem[];
  warnings: string[];
  provider_metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface SimplificationSubmitResponse {
  job: SimplificationJob;
  result: SimplificationResult | null;
}

export interface SimplificationHistoryItem {
  id: string;
  job_id: string;
  simplification_mode: SimplificationMode | string;
  source_document_id: string | null;
  source_page_number: number | null;
  source_section_id: string | null;
  original_preview: string;
  simplified_preview: string;
  created_at: string;
}

export interface SimplificationHistoryListResponse {
  items: SimplificationHistoryItem[];
  pagination: {
    page: number;
    page_size: number;
    total_items: number;
    total_pages: number;
  };
}

export interface AlignedParagraphPair {
  index: number;
  original: string;
  simplified: string;
}

export interface SimplificationCompareResponse {
  result_id: string;
  simplification_mode: string;
  original_text: string;
  simplified_text: string;
  paragraph_pairs: AlignedParagraphPair[];
  key_concepts: string[];
  warnings: string[];
}

export interface SimplificationPreferences {
  id: string;
  user_id: string;
  default_simplification_mode: SimplificationMode;
  preserve_technical_terms: boolean;
  include_vocabulary_support: boolean;
  include_concept_explanations: boolean;
  preferred_output_style: SimplifyOutputStyle;
  updated_at: string;
}

export type SimplificationPreferenceUpdate = Partial<
  Omit<SimplificationPreferences, "id" | "user_id" | "updated_at">
>;
