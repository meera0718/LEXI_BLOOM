export type NoteContentFormat = "html" | "markdown" | "plain_text";

export type NoteTemplateType =
  | "general"
  | "cornell"
  | "chapter"
  | "lecture"
  | "concept"
  | "revision"
  | "qa"
  | "vocabulary"
  | "summary"
  | "step_by_step";

export type NoteGenerationMode =
  | "quick"
  | "detailed"
  | "revision"
  | "cornell"
  | "question_based"
  | "step_by_step"
  | "visual_structure";

export type NoteDetailLevel = "brief" | "standard" | "comprehensive";

export type NoteAnnotationType =
  | "highlight"
  | "comment"
  | "question"
  | "important"
  | "bookmark";

export type NoteExportFormat = "pdf" | "docx" | "markdown" | "txt";

export type NoteSourceType =
  | "manual"
  | "reader_document"
  | "reader_page"
  | "simplify_result"
  | "note"
  | "text";

export interface NoteTag {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
}

export interface NoteFolder {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  parent_folder_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface NoteAnnotation {
  id: string;
  note_id: string;
  user_id: string;
  selected_text: string;
  annotation_type: NoteAnnotationType;
  annotation_content: string;
  start_position: number | null;
  end_position: number | null;
  source_document_id: string | null;
  source_page_number: number | null;
  created_at: string;
  updated_at: string;
}

export interface NoteSource {
  id: string;
  note_id: string;
  source_type: NoteSourceType;
  source_id: string | null;
  source_page_number: number | null;
  source_reference: string | null;
  created_at: string;
}

export interface Note {
  id: string;
  user_id: string;
  folder_id: string | null;
  title: string;
  content: string;
  content_format: NoteContentFormat;
  template_type: NoteTemplateType;
  description: string | null;
  version: number;
  is_pinned: boolean;
  is_favourite: boolean;
  is_archived: boolean;
  tags: NoteTag[];
  annotations: NoteAnnotation[];
  sources: NoteSource[];
  created_at: string;
  updated_at: string;
}

export interface NoteSummary {
  id: string;
  user_id: string;
  folder_id: string | null;
  title: string;
  content_format: NoteContentFormat;
  template_type: NoteTemplateType;
  description: string | null;
  version: number;
  is_pinned: boolean;
  is_favourite: boolean;
  is_archived: boolean;
  tags: NoteTag[];
  created_at: string;
  updated_at: string;
}

export interface NoteListResponse {
  items: NoteSummary[];
  pagination: {
    page: number;
    page_size: number;
    total_items: number;
    total_pages: number;
  };
}

export interface NoteGenerationJob {
  id: string;
  user_id: string;
  note_id: string | null;
  source_type: string;
  source_reference: string | null;
  generation_mode: NoteGenerationMode;
  detail_level: NoteDetailLevel;
  status: string;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface NotePreferences {
  id: string;
  user_id: string;
  font_family: string;
  font_size: number;
  line_spacing: number;
  letter_spacing: number;
  paragraph_spacing: number;
  reading_width: number;
  theme: string;
  focus_mode: boolean;
  updated_at: string;
}

export interface NotesTransfer {
  source_type: NoteSourceType;
  source_id?: string | null;
  source_page_number?: number | null;
  title?: string;
  source_text?: string;
  open_note_id?: string | null;
}
