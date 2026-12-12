import { API_BASE_URL, ApiError, apiFetch, getStoredToken } from "@frontend/api/client";
import type {
  LensExportFormat,
  LensJob,
  LensJobListResponse,
  LensJobProgress,
  LensPreferences,
  LensPreset,
  LensPresetType,
  LensSourceItem,
  LensSourcePreview,
  LensSourceType,
  LensTransformationType,
} from "@bloom-lens/api/lensTypes";

export async function listLensSources(): Promise<{ items: LensSourceItem[] }> {
  return apiFetch<{ items: LensSourceItem[] }>("/lens/sources");
}

export async function getLensSourcePreview(
  sourceType: LensSourceType,
  sourceId: string,
  pageNumber?: number
): Promise<LensSourcePreview> {
  const qs = pageNumber ? `?page_number=${pageNumber}` : "";
  return apiFetch<LensSourcePreview>(`/lens/sources/${sourceType}/${sourceId}${qs}`);
}

export async function listLensPresets(): Promise<{ items: LensPreset[] }> {
  return apiFetch<{ items: LensPreset[] }>("/lens/presets");
}

export async function getLensPreferences(): Promise<LensPreferences> {
  return apiFetch<LensPreferences>("/lens/preferences");
}

export async function updateLensPreferences(
  payload: Partial<
    Pick<
      LensPreferences,
      "default_preset" | "default_transformations" | "preferred_detail_level"
    >
  >
): Promise<LensPreferences> {
  return apiFetch<LensPreferences>("/lens/preferences", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function createLensJob(payload: {
  source_type: LensSourceType;
  source_id?: string | null;
  page_number?: number | null;
  source_title?: string;
  source_text?: string;
  preset?: LensPresetType | null;
  transformations: LensTransformationType[];
  configuration?: Record<string, unknown>;
  auto_start?: boolean;
  async_execution?: boolean;
}): Promise<LensJob> {
  return apiFetch<LensJob>("/lens/jobs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function listLensJobs(params?: {
  status?: string;
  pageSize?: number;
}): Promise<LensJobListResponse> {
  const query = new URLSearchParams();
  if (params?.status) query.set("status", params.status);
  if (params?.pageSize) query.set("page_size", String(params.pageSize));
  const qs = query.toString();
  return apiFetch<LensJobListResponse>(`/lens/jobs${qs ? `?${qs}` : ""}`);
}

export async function getLensJob(jobId: string): Promise<LensJob> {
  return apiFetch<LensJob>(`/lens/jobs/${jobId}`);
}

export async function startLensJob(
  jobId: string,
  asyncExecution = false
): Promise<LensJob> {
  return apiFetch<LensJob>(`/lens/jobs/${jobId}/start`, {
    method: "POST",
    body: JSON.stringify({ async_execution: asyncExecution }),
  });
}

export async function cancelLensJob(jobId: string): Promise<LensJob> {
  return apiFetch<LensJob>(`/lens/jobs/${jobId}/cancel`, { method: "POST" });
}

export async function deleteLensJob(
  jobId: string
): Promise<{ deleted: boolean; job_id: string }> {
  return apiFetch<{ deleted: boolean; job_id: string }>(`/lens/jobs/${jobId}`, {
    method: "DELETE",
  });
}

export async function retryLensJob(
  jobId: string,
  transformationRunId?: string | null,
  asyncExecution = false
): Promise<LensJob> {
  return apiFetch<LensJob>(`/lens/jobs/${jobId}/retry`, {
    method: "POST",
    body: JSON.stringify({
      transformation_run_id: transformationRunId ?? null,
      async_execution: asyncExecution,
    }),
  });
}

export async function getLensJobProgress(jobId: string): Promise<LensJobProgress> {
  return apiFetch<LensJobProgress>(`/lens/jobs/${jobId}/progress`);
}

export async function exportLensJobFile(
  jobId: string,
  exportFormat: LensExportFormat
): Promise<{ blob: Blob; filename: string }> {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE_URL}/lens/jobs/${jobId}/export`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ export_format: exportFormat }),
  });
  if (!res.ok) {
    throw new ApiError(
      `Failed to export ${exportFormat.toUpperCase()} package.`,
      res.status,
      "EXPORT_ERROR"
    );
  }
  const blob = await res.blob();
  const disp = res.headers.get("Content-Disposition") || "";
  const match = /filename="([^"]+)"/.exec(disp);
  const ext = exportFormat === "markdown" ? "md" : exportFormat;
  return { blob, filename: match?.[1] || `lens_pack.${ext}` };
}
