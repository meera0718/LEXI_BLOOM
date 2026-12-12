export type DiagramType =
  | "mind_map"
  | "concept_map"
  | "flowchart"
  | "visual_summary";

export type DiagramNodeType =
  | "central"
  | "main_topic"
  | "sub_topic"
  | "concept"
  | "detail"
  | "start"
  | "end"
  | "process"
  | "decision"
  | "summary_group";

export type DiagramComplexity = "simple" | "standard" | "detailed";
export type DiagramDetailLevel = "concise" | "balanced" | "comprehensive";
export type VisualAudience = "beginner" | "student" | "advanced";
export type VisualPipelineStage =
  | "idle"
  | "uploading_document"
  | "extracting_text"
  | "preparing_content"
  | "generating_visual"
  | "saving_visualization"
  | "completed";

export interface VisualAIStatus {
  ai_configured: boolean;
  ai_provider: string;
  ai_model_default: string;
  has_api_key: boolean;
  supported_providers: string[];
  missing_variables: string[];
  setup_message: string;
}
export type DiagramExportFormat = "png" | "svg" | "pdf";
export type VisualSourceType = "text" | "reader_document" | "simplify_result";

export interface VisualizationNode {
  id?: string;
  node_identifier: string;
  node_type: DiagramNodeType;
  label: string;
  description: string | null;
  position_x: number;
  position_y: number;
  styling_metadata: Record<string, unknown>;
}

export interface VisualizationEdge {
  id?: string;
  edge_identifier: string;
  source_node_identifier: string;
  target_node_identifier: string;
  relationship_label: string | null;
  edge_type: string;
  styling_metadata: Record<string, unknown>;
}

export interface Visualization {
  id: string;
  user_id: string;
  title: string;
  diagram_type: DiagramType;
  source_type: VisualSourceType | string;
  source_document_id: string | null;
  source_result_id: string | null;
  source_page_number: number | null;
  source_text_reference: string | null;
  generation_instructions: string | null;
  layout_metadata: Record<string, unknown>;
  generation_metadata: Record<string, unknown>;
  warnings: string[];
  status: string;
  nodes: VisualizationNode[];
  edges: VisualizationEdge[];
  created_at: string;
  updated_at: string;
}

export interface VisualizationSummary {
  id: string;
  title: string;
  diagram_type: DiagramType;
  source_type: string;
  source_document_id: string | null;
  source_result_id: string | null;
  status: string;
  node_count: number;
  edge_count: number;
  created_at: string;
  updated_at: string;
}

export interface VisualizationListResponse {
  items: VisualizationSummary[];
  pagination: {
    page: number;
    page_size: number;
    total_items: number;
    total_pages: number;
  };
}

export interface VisualizationRevision {
  id: string;
  visualization_id: string;
  revision_number: number;
  title: string;
  snapshot_json: Record<string, unknown>;
  change_summary: string;
  created_at: string;
}

export interface VisualizationPreferences {
  id: string;
  user_id: string;
  default_diagram_type: DiagramType;
  default_complexity: DiagramComplexity;
  default_detail_level: DiagramDetailLevel;
  preferred_language: string;
  created_at: string;
  updated_at: string;
}

export type VisualizationPreferenceUpdate = Partial<
  Omit<VisualizationPreferences, "id" | "user_id" | "created_at" | "updated_at">
>;

export interface VisualTransfer {
  source_type: VisualSourceType;
  source_document_id?: string | null;
  source_result_id?: string | null;
  source_page_number?: number | null;
  title?: string;
  source_text: string;
  suggested_diagram_type?: DiagramType;
}
