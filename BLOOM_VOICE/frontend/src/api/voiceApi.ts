import { apiFetch } from "@frontend/api/client";
import type {
  VoicePreferenceUpdate,
  VoicePreferences,
  VoiceSession,
  VoiceSessionListResponse,
  VoiceSourceType,
} from "@bloom-voice/types/voice";

export async function getVoicePreferences(): Promise<VoicePreferences> {
  return apiFetch<VoicePreferences>("/voice/preferences");
}

export async function updateVoicePreferences(
  payload: VoicePreferenceUpdate
): Promise<VoicePreferences> {
  return apiFetch<VoicePreferences>("/voice/preferences", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function createVoiceSession(payload: {
  source_type: VoiceSourceType;
  source_document_id?: string | null;
  source_result_id?: string | null;
  source_page_number?: number | null;
  session_title: string;
  total_sentences: number;
}): Promise<VoiceSession> {
  return apiFetch<VoiceSession>("/voice/sessions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function listVoiceSessions(
  page = 1,
  pageSize = 20
): Promise<VoiceSessionListResponse> {
  return apiFetch<VoiceSessionListResponse>(
    `/voice/sessions?page=${page}&page_size=${pageSize}`
  );
}

export async function getVoiceSession(sessionId: string): Promise<VoiceSession> {
  return apiFetch<VoiceSession>(`/voice/sessions/${sessionId}`);
}

export async function saveVoiceProgress(
  sessionId: string,
  payload: {
    current_sentence_index: number;
    playback_status?: string;
    event_type?: string;
  }
): Promise<VoiceSession> {
  return apiFetch<VoiceSession>(`/voice/sessions/${sessionId}/progress`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function completeVoiceSession(
  sessionId: string
): Promise<VoiceSession> {
  return apiFetch<VoiceSession>(`/voice/sessions/${sessionId}/complete`, {
    method: "POST",
  });
}

export async function deleteVoiceSession(sessionId: string): Promise<void> {
  await apiFetch(`/voice/sessions/${sessionId}`, { method: "DELETE" });
}
