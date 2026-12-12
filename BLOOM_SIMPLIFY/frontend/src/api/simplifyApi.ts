import { apiFetch } from "@frontend/api/client";
import type {
  SimplificationCompareResponse,
  SimplificationHistoryListResponse,
  SimplificationJob,
  SimplificationMode,
  SimplificationPreferenceUpdate,
  SimplificationPreferences,
  SimplificationResult,
  SimplificationSubmitResponse,
} from "@bloom-simplify/types/simplify";

export async function submitSimplification(payload: {
  source_text: string;
  simplification_mode?: SimplificationMode;
  source_type?: "text" | "reader_passage";
  source_document_id?: string | null;
  source_page_number?: number | null;
  source_section_id?: string | null;
}): Promise<SimplificationSubmitResponse> {
  return apiFetch<SimplificationSubmitResponse>("/simplify/requests", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getSimplificationJob(
  jobId: string
): Promise<SimplificationJob> {
  return apiFetch<SimplificationJob>(`/simplify/jobs/${jobId}`);
}

export async function getSimplificationResult(
  resultId: string
): Promise<SimplificationResult> {
  return apiFetch<SimplificationResult>(`/simplify/results/${resultId}`);
}

export async function listSimplifyHistory(params?: {
  page?: number;
  pageSize?: number;
  mode?: SimplificationMode;
}): Promise<SimplificationHistoryListResponse> {
  const query = new URLSearchParams();
  if (params?.page) query.set("page", String(params.page));
  if (params?.pageSize) query.set("page_size", String(params.pageSize));
  if (params?.mode) query.set("mode", params.mode);
  const qs = query.toString();
  return apiFetch<SimplificationHistoryListResponse>(
    `/simplify/history${qs ? `?${qs}` : ""}`
  );
}

export async function deleteHistoryItem(resultId: string): Promise<void> {
  await apiFetch(`/simplify/history/${resultId}`, { method: "DELETE" });
}

export async function compareResult(
  resultId: string
): Promise<SimplificationCompareResponse> {
  return apiFetch<SimplificationCompareResponse>("/simplify/compare", {
    method: "POST",
    body: JSON.stringify({ result_id: resultId }),
  });
}

export async function regenerateResult(
  resultId: string,
  simplificationMode?: SimplificationMode
): Promise<SimplificationSubmitResponse> {
  return apiFetch<SimplificationSubmitResponse>(
    `/simplify/results/${resultId}/regenerate`,
    {
      method: "POST",
      body: JSON.stringify(
        simplificationMode ? { simplification_mode: simplificationMode } : {}
      ),
    }
  );
}

export async function getSimplifyPreferences(): Promise<SimplificationPreferences> {
  return apiFetch<SimplificationPreferences>("/simplify/preferences");
}

export async function updateSimplifyPreferences(
  payload: SimplificationPreferenceUpdate
): Promise<SimplificationPreferences> {
  return apiFetch<SimplificationPreferences>("/simplify/preferences", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}
