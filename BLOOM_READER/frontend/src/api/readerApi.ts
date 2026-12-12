import { API_BASE_URL, ApiError, apiFetch, getStoredToken } from "@frontend/api/client";
import type {
  DocumentContentResponse,
  DocumentListResponse,
  DocumentMetadata,
  DocumentPage,
  DocumentUploadResponse,
  ExtractionJob,
  ExtractionStatusResponse,
  ReadingPreferenceUpdate,
  ReadingPreferences,
} from "@bloom-reader/types/reader";

export async function uploadDocument(
  file: File,
  ocrLanguage?: string,
  onProgress?: (percent: number) => void
): Promise<DocumentUploadResponse> {
  const formData = new FormData();
  formData.append("file", file);
  if (ocrLanguage) {
    formData.append("ocr_language", ocrLanguage);
  }

  const isTestEnv =
    typeof import.meta !== "undefined" &&
    (import.meta as unknown as { env?: { MODE?: string } }).env?.MODE === "test";

  if (isTestEnv || typeof XMLHttpRequest === "undefined" || !onProgress) {
    onProgress?.(50);
    const res = await apiFetch<DocumentUploadResponse>("/reader/documents", {
      method: "POST",
      body: formData,
    });
    onProgress?.(100);
    return res;
  }

  return new Promise<DocumentUploadResponse>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}/reader/documents`);
    const token = getStoredToken();
    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };
    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress(100);
          resolve(parsed as DocumentUploadResponse);
        } else {
          reject(
            new ApiError(
              parsed.message || `Upload failed (${xhr.status}).`,
              xhr.status,
              parsed.error_code || "UPLOAD_ERROR",
              parsed.correlation_id || null,
              parsed.details || null
            )
          );
        }
      } catch {
        reject(new ApiError(`Upload failed (${xhr.status}).`, xhr.status));
      }
    };
    xhr.onerror = () => {
      reject(new ApiError("Network error while uploading document.", 0));
    };
    xhr.send(formData);
  });
}

export async function listDocuments(params?: {
  page?: number;
  pageSize?: number;
  format?: string;
  processingStatus?: string;
}): Promise<DocumentListResponse> {
  const query = new URLSearchParams();
  if (params?.page) query.set("page", String(params.page));
  if (params?.pageSize) query.set("page_size", String(params.pageSize));
  if (params?.format) query.set("format", params.format);
  if (params?.processingStatus) {
    query.set("processing_status", params.processingStatus);
  }
  const qs = query.toString();
  return apiFetch<DocumentListResponse>(
    `/reader/documents${qs ? `?${qs}` : ""}`
  );
}

export async function getDocument(
  documentId: string
): Promise<DocumentMetadata> {
  return apiFetch<DocumentMetadata>(`/reader/documents/${documentId}`);
}

export async function getDocumentContent(
  documentId: string
): Promise<DocumentContentResponse> {
  return apiFetch<DocumentContentResponse>(
    `/reader/documents/${documentId}/content`
  );
}

export async function getDocumentPage(
  documentId: string,
  pageNumber: number
): Promise<DocumentPage> {
  return apiFetch<DocumentPage>(
    `/reader/documents/${documentId}/pages/${pageNumber}`
  );
}

export async function renameDocument(
  documentId: string,
  filename: string
): Promise<DocumentMetadata> {
  return apiFetch<DocumentMetadata>(`/reader/documents/${documentId}`, {
    method: "PATCH",
    body: JSON.stringify({ filename }),
  });
}

export async function deleteDocument(documentId: string): Promise<void> {
  await apiFetch(`/reader/documents/${documentId}`, { method: "DELETE" });
}

export async function getExtractionStatus(
  documentId: string
): Promise<ExtractionStatusResponse> {
  return apiFetch<ExtractionStatusResponse>(
    `/reader/documents/${documentId}/status`
  );
}

export async function reprocessDocument(
  documentId: string,
  ocrLanguage?: string
): Promise<{ document_id: string; job_id: string; status: string }> {
  return apiFetch(`/reader/documents/${documentId}/reprocess`, {
    method: "POST",
    body: JSON.stringify(ocrLanguage ? { ocr_language: ocrLanguage } : {}),
  });
}

export async function getExtractionJob(
  jobId: string
): Promise<ExtractionJob> {
  return apiFetch<ExtractionJob>(`/reader/jobs/${jobId}`);
}

export async function getReadingPreferences(): Promise<ReadingPreferences> {
  return apiFetch<ReadingPreferences>("/reader/preferences");
}

export async function updateReadingPreferences(
  payload: ReadingPreferenceUpdate
): Promise<ReadingPreferences> {
  return apiFetch<ReadingPreferences>("/reader/preferences", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function resetReadingPreferences(): Promise<ReadingPreferences> {
  return apiFetch<ReadingPreferences>("/reader/preferences/reset", {
    method: "POST",
  });
}
