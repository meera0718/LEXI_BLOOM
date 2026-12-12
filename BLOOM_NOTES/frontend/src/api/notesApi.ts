import { API_BASE_URL, ApiError, apiFetch, getStoredToken } from "@frontend/api/client";
import type {
  Note,
  NoteAnnotation,
  NoteAnnotationType,
  NoteDetailLevel,
  NoteExportFormat,
  NoteFolder,
  NoteGenerationJob,
  NoteGenerationMode,
  NoteListResponse,
  NotePreferences,
  NoteSourceType,
  NoteTag,
  NoteTemplateType,
} from "@bloom-notes/api/notesTypes";

export async function listNotes(params?: {
  folderId?: string;
  tagId?: string;
  sourceType?: string;
  pinnedOnly?: boolean;
  favouriteOnly?: boolean;
  archived?: boolean;
  search?: string;
  sortBy?: "title" | "created_at" | "updated_at";
  sortOrder?: "asc" | "desc";
  pageSize?: number;
}): Promise<NoteListResponse> {
  const query = new URLSearchParams();
  if (params?.folderId) query.set("folder_id", params.folderId);
  if (params?.tagId) query.set("tag_id", params.tagId);
  if (params?.sourceType) query.set("source_type", params.sourceType);
  if (typeof params?.pinnedOnly === "boolean") query.set("pinned_only", String(params.pinnedOnly));
  if (typeof params?.favouriteOnly === "boolean") query.set("favourite_only", String(params.favouriteOnly));
  if (typeof params?.archived === "boolean") query.set("archived", String(params.archived));
  if (params?.search) query.set("search", params.search);
  if (params?.sortBy) query.set("sort_by", params.sortBy);
  if (params?.sortOrder) query.set("sort_order", params.sortOrder);
  if (params?.pageSize) query.set("page_size", String(params.pageSize));
  const qs = query.toString();
  return apiFetch<NoteListResponse>(`/notes${qs ? `?${qs}` : ""}`);
}

export async function getNote(noteId: string): Promise<Note> {
  return apiFetch<Note>(`/notes/${noteId}`);
}

export async function createNote(payload: {
  title: string;
  content?: string;
  template_type?: NoteTemplateType;
  description?: string;
  folder_id?: string | null;
  tag_ids?: string[];
  sources?: Array<{
    source_type: NoteSourceType;
    source_id?: string | null;
    source_page_number?: number | null;
    source_reference?: string | null;
  }>;
}): Promise<Note> {
  return apiFetch<Note>("/notes", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function saveNote(
  noteId: string,
  payload: {
    title?: string;
    content?: string;
    template_type?: NoteTemplateType;
    description?: string;
    folder_id?: string | null;
    clear_folder?: boolean;
    tag_ids?: string[];
    expected_version?: number;
  }
): Promise<Note> {
  return apiFetch<Note>(`/notes/${noteId}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteNote(noteId: string): Promise<{ deleted: boolean; note_id: string }> {
  return apiFetch<{ deleted: boolean; note_id: string }>(`/notes/${noteId}`, {
    method: "DELETE",
  });
}

export async function duplicateNote(noteId: string): Promise<Note> {
  return apiFetch<Note>(`/notes/${noteId}/duplicate`, { method: "POST" });
}

export async function pinNote(noteId: string): Promise<Note> {
  return apiFetch<Note>(`/notes/${noteId}/pin`, { method: "POST" });
}

export async function favouriteNote(noteId: string): Promise<Note> {
  return apiFetch<Note>(`/notes/${noteId}/favourite`, { method: "POST" });
}

export async function archiveNote(noteId: string): Promise<Note> {
  return apiFetch<Note>(`/notes/${noteId}/archive`, { method: "POST" });
}

export async function listFolders(): Promise<{ items: NoteFolder[] }> {
  return apiFetch<{ items: NoteFolder[] }>("/notes/folders");
}

export async function createFolder(payload: {
  name: string;
  description?: string;
  parent_folder_id?: string | null;
}): Promise<NoteFolder> {
  return apiFetch<NoteFolder>("/notes/folders", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteFolder(folderId: string): Promise<{ deleted: boolean }> {
  return apiFetch<{ deleted: boolean }>(`/notes/folders/${folderId}`, { method: "DELETE" });
}

export async function listTags(): Promise<{ items: NoteTag[] }> {
  return apiFetch<{ items: NoteTag[] }>("/notes/tags");
}

export async function createTag(name: string): Promise<NoteTag> {
  return apiFetch<NoteTag>("/notes/tags", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export async function deleteTag(tagId: string): Promise<{ deleted: boolean }> {
  return apiFetch<{ deleted: boolean }>(`/notes/tags/${tagId}`, { method: "DELETE" });
}

export async function createAnnotation(
  noteId: string,
  payload: {
    selected_text: string;
    annotation_type: NoteAnnotationType;
    annotation_content: string;
    source_document_id?: string | null;
    source_page_number?: number | null;
  }
): Promise<NoteAnnotation> {
  return apiFetch<NoteAnnotation>(`/notes/${noteId}/annotations`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateAnnotation(
  noteId: string,
  annotationId: string,
  payload: { annotation_content?: string; annotation_type?: NoteAnnotationType }
): Promise<NoteAnnotation> {
  return apiFetch<NoteAnnotation>(`/notes/${noteId}/annotations/${annotationId}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteAnnotation(noteId: string, annotationId: string): Promise<void> {
  await apiFetch(`/notes/${noteId}/annotations/${annotationId}`, { method: "DELETE" });
}

export async function generateStudyNote(payload: {
  title?: string;
  source_type: NoteSourceType;
  source_id?: string | null;
  source_page_number?: number | null;
  source_text?: string;
  generation_mode: NoteGenerationMode;
  detail_level: NoteDetailLevel;
  template_type?: NoteTemplateType | null;
  folder_id?: string | null;
  instructions?: string;
}): Promise<{ job: NoteGenerationJob; note: Note | null }> {
  return apiFetch<{ job: NoteGenerationJob; note: Note | null }>("/notes/generate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getNotePreferences(): Promise<NotePreferences> {
  return apiFetch<NotePreferences>("/notes/preferences");
}

export async function updateNotePreferences(
  payload: Partial<Omit<NotePreferences, "id" | "user_id" | "updated_at">>
): Promise<NotePreferences> {
  return apiFetch<NotePreferences>("/notes/preferences", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function exportNoteFile(
  noteId: string,
  exportFormat: NoteExportFormat
): Promise<{ blob: Blob; filename: string }> {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE_URL}/notes/${noteId}/export`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ export_format: exportFormat }),
  });
  if (!res.ok) {
    throw new ApiError(
      `Failed to export ${exportFormat.toUpperCase()} note.`,
      res.status,
      "EXPORT_ERROR"
    );
  }
  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") || "";
  const match = /filename="([^"]+)"/.exec(disposition);
  const ext = exportFormat === "markdown" ? "md" : exportFormat;
  return { blob, filename: match?.[1] || `bloom_note.${ext}` };
}
