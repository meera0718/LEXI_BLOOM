import { apiFetch } from "@frontend/api/client";
import type {
  FlashcardReviewOutcome,
  FlashcardSession,
  VocabularyCollection,
  VocabularyEntry,
  VocabularyEntryListResponse,
  VocabularyPreferences,
  VocabularyReviewRecord,
  VocabularyReviewStatus,
  VocabularySourceType,
  VocabularyStatistics,
} from "@bloom-words/types/words";

export async function exploreWord(payload: {
  word: string;
  context_sentence?: string | null;
  language?: string;
  source_type?: VocabularySourceType;
  source_document_id?: string | null;
  source_result_id?: string | null;
  source_quiz_id?: string | null;
  source_page_number?: number | null;
  save_to_bank?: boolean;
}): Promise<VocabularyEntry> {
  return apiFetch<VocabularyEntry>("/words/explore", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getVocabularyEntry(entryId: string): Promise<VocabularyEntry> {
  return apiFetch<VocabularyEntry>(`/words/entries/${entryId}`);
}

export async function createManualVocabularyEntry(payload: {
  word: string;
  language?: string;
  part_of_speech?: string;
  simple_definition: string;
  context_sentence?: string;
  category?: string;
  personal_notes?: string;
  is_difficult?: boolean;
  is_saved?: boolean;
  collection_id?: string | null;
}): Promise<VocabularyEntry> {
  return apiFetch<VocabularyEntry>("/words/entries", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function listVocabularyEntries(params?: {
  page?: number;
  pageSize?: number;
  savedOnly?: boolean;
  difficultOnly?: boolean;
  reviewStatus?: string;
  category?: string;
  collectionId?: string;
  search?: string;
}): Promise<VocabularyEntryListResponse> {
  const query = new URLSearchParams();
  if (params?.page) query.set("page", String(params.page));
  if (params?.pageSize) query.set("page_size", String(params.pageSize));
  if (typeof params?.savedOnly === "boolean") query.set("saved_only", String(params.savedOnly));
  if (typeof params?.difficultOnly === "boolean")
    query.set("difficult_only", String(params.difficultOnly));
  if (params?.reviewStatus) query.set("review_status", params.reviewStatus);
  if (params?.category) query.set("category", params.category);
  if (params?.collectionId) query.set("collection_id", params.collectionId);
  if (params?.search) query.set("search", params.search);
  const qs = query.toString();
  return apiFetch<VocabularyEntryListResponse>(`/words/entries${qs ? `?${qs}` : ""}`);
}

export async function updateVocabularyEntry(
  entryId: string,
  payload: {
    personal_notes?: string;
    is_difficult?: boolean;
    is_saved?: boolean;
    category?: string;
    review_status?: VocabularyReviewStatus;
  }
): Promise<VocabularyEntry> {
  return apiFetch<VocabularyEntry>(`/words/entries/${entryId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function saveVocabularyEntry(
  entryId: string,
  payload: { is_saved: boolean; collection_id?: string | null }
): Promise<VocabularyEntry> {
  return apiFetch<VocabularyEntry>(`/words/entries/${entryId}/save`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteVocabularyEntry(
  entryId: string
): Promise<{ deleted: boolean; entry_id: string }> {
  return apiFetch<{ deleted: boolean; entry_id: string }>(`/words/entries/${entryId}`, {
    method: "DELETE",
  });
}

export async function listCollections(): Promise<{ items: VocabularyCollection[] }> {
  return apiFetch<{ items: VocabularyCollection[] }>("/words/collections");
}

export async function createCollection(payload: {
  name: string;
  description?: string;
  color_tag?: string;
}): Promise<VocabularyCollection> {
  return apiFetch<VocabularyCollection>("/words/collections", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteCollection(
  collectionId: string
): Promise<{ deleted: boolean; collection_id: string }> {
  return apiFetch<{ deleted: boolean; collection_id: string }>(
    `/words/collections/${collectionId}`,
    {
      method: "DELETE",
    }
  );
}

export async function attachEntryToCollection(
  collectionId: string,
  entryId: string
): Promise<VocabularyCollection> {
  return apiFetch<VocabularyCollection>(`/words/collections/${collectionId}/entries`, {
    method: "POST",
    body: JSON.stringify({ entry_id: entryId }),
  });
}

export async function detachEntryFromCollection(
  collectionId: string,
  entryId: string
): Promise<VocabularyCollection> {
  return apiFetch<VocabularyCollection>(
    `/words/collections/${collectionId}/entries/${entryId}`,
    {
      method: "DELETE",
    }
  );
}

export async function createFlashcardSession(payload: {
  title?: string;
  collection_id?: string | null;
  only_saved?: boolean;
  only_due?: boolean;
  only_difficult?: boolean;
  shuffle?: boolean;
  limit?: number;
}): Promise<FlashcardSession> {
  return apiFetch<FlashcardSession>("/words/flashcards/sessions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getFlashcardSession(sessionId: string): Promise<FlashcardSession> {
  return apiFetch<FlashcardSession>(`/words/flashcards/sessions/${sessionId}`);
}

export async function submitFlashcardReview(
  sessionId: string,
  payload: {
    entry_id: string;
    outcome: FlashcardReviewOutcome;
    response_time_ms?: number;
  }
): Promise<{ session: FlashcardSession; review: VocabularyReviewRecord }> {
  return apiFetch<{ session: FlashcardSession; review: VocabularyReviewRecord }>(
    `/words/flashcards/sessions/${sessionId}/review`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function listDueReviews(): Promise<VocabularyEntryListResponse> {
  return apiFetch<VocabularyEntryListResponse>("/words/reviews/due");
}

export async function getVocabularyStatistics(): Promise<VocabularyStatistics> {
  return apiFetch<VocabularyStatistics>("/words/statistics");
}

export async function getWordsPreferences(): Promise<VocabularyPreferences> {
  return apiFetch<VocabularyPreferences>("/words/preferences");
}

export async function updateWordsPreferences(
  payload: Partial<
    Pick<
      VocabularyPreferences,
      | "preferred_language"
      | "show_syllables_by_default"
      | "auto_pronounce"
      | "speech_rate"
      | "font_size"
      | "daily_review_goal"
    >
  >
): Promise<VocabularyPreferences> {
  return apiFetch<VocabularyPreferences>("/words/preferences", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}
