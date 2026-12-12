import { API_BASE_URL, ApiError, apiFetch, getStoredToken } from "@frontend/api/client";
import type {
  DiagramComplexity,
  DiagramDetailLevel,
  DiagramExportFormat,
  DiagramType,
  VisualAIStatus,
  VisualAudience,
  VisualSourceType,
  Visualization,
  VisualizationEdge,
  VisualizationListResponse,
  VisualizationNode,
  VisualizationPreferenceUpdate,
  VisualizationPreferences,
  VisualizationRevision,
} from "@bloom-visual/types/visual";

export async function getVisualAIStatus(): Promise<VisualAIStatus> {
  return apiFetch<VisualAIStatus>("/visual/ai-status");
}

export async function generateVisualization(payload: {
  source_text?: string;
  title?: string;
  diagram_type?: DiagramType;
  complexity?: DiagramComplexity | "balanced";
  detail_level?: DiagramDetailLevel;
  language?: string;
  instructions?: string;
  audience?: VisualAudience;
  include_definitions?: boolean;
  include_examples?: boolean;
  include_formulas?: boolean;
  include_relationships?: boolean;
  page_start?: number | null;
  page_end?: number | null;
  source_type?: VisualSourceType;
  source_document_id?: string | null;
  source_result_id?: string | null;
  source_page_number?: number | null;
}): Promise<Visualization> {
  return apiFetch<Visualization>("/visual/generate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function listVisualizations(params?: {
  page?: number;
  pageSize?: number;
  diagramType?: string;
  search?: string;
}): Promise<VisualizationListResponse> {
  const query = new URLSearchParams();
  if (params?.page) query.set("page", String(params.page));
  if (params?.pageSize) query.set("page_size", String(params.pageSize));
  if (params?.diagramType) query.set("diagram_type", params.diagramType);
  if (params?.search) query.set("search", params.search);
  const qs = query.toString();
  return apiFetch<VisualizationListResponse>(
    `/visual/visualizations${qs ? `?${qs}` : ""}`
  );
}

export async function getVisualization(id: string): Promise<Visualization> {
  return apiFetch<Visualization>(`/visual/visualizations/${id}`);
}

export async function saveVisualization(
  id: string,
  payload: {
    title: string;
    diagram_type: DiagramType;
    layout_metadata?: Record<string, unknown>;
    nodes: VisualizationNode[];
    edges: VisualizationEdge[];
    change_summary?: string;
  }
): Promise<Visualization> {
  return apiFetch<Visualization>(`/visual/visualizations/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function duplicateVisualization(id: string): Promise<Visualization> {
  return apiFetch<Visualization>(`/visual/visualizations/${id}/duplicate`, {
    method: "POST",
  });
}

export async function deleteVisualization(id: string): Promise<void> {
  await apiFetch(`/visual/visualizations/${id}`, { method: "DELETE" });
}

export async function listVisualizationRevisions(
  id: string
): Promise<VisualizationRevision[]> {
  return apiFetch<VisualizationRevision[]>(
    `/visual/visualizations/${id}/revisions`
  );
}

export async function getVisualPreferences(): Promise<VisualizationPreferences> {
  return apiFetch<VisualizationPreferences>("/visual/preferences");
}

export async function updateVisualPreferences(
  payload: VisualizationPreferenceUpdate
): Promise<VisualizationPreferences> {
  return apiFetch<VisualizationPreferences>("/visual/preferences", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function exportVisualizationFile(
  id: string,
  format: DiagramExportFormat
): Promise<{ blob: Blob; filename: string }> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/visual/visualizations/${id}/export`, {
    method: "POST",
    headers,
    body: JSON.stringify({ format }),
  });

  if (!res.ok) {
    throw new ApiError(
      `Export failed with status ${res.status}.`,
      res.status,
      "VISUALIZATION_EXPORT_FAILED"
    );
  }

  const disp = res.headers.get("Content-Disposition") ?? "";
  const match = disp.match(/filename="([^"]+)"/);
  const filename = match ? match[1] : `diagram.${format}`;
  const blob = await res.blob();
  return { blob, filename };
}
