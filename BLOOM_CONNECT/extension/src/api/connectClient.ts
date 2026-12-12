import {
  getApiBaseUrl,
  getAuthSession,
  setAuthSession,
} from "@connect/storage/extensionStorage";
import type {
  ConnectActivityItem,
  ConnectAuthSessionState,
  ConnectCapabilities,
  ConnectPreferences,
  ConnectSessionInfo,
  ConnectUser,
} from "@connect-shared/types";

export class ConnectApiError extends Error {
  status: number;
  errorCode: string;

  constructor(message: string, status: number, errorCode = "CONNECT_API_ERROR") {
    super(message);
    this.name = "ConnectApiError";
    this.status = status;
    this.errorCode = errorCode;
  }
}

interface RawConnectAuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in_minutes: number;
  session: ConnectSessionInfo;
  user: ConnectUser;
}

function toSessionState(raw: RawConnectAuthResponse): ConnectAuthSessionState {
  const expiresMs = Date.now() + raw.expires_in_minutes * 60 * 1000;
  return {
    accessToken: raw.access_token,
    refreshToken: raw.refresh_token,
    expiresAtIso: new Date(expiresMs).toISOString(),
    session: raw.session,
    user: raw.user,
  };
}

let inFlightRefresh: Promise<ConnectAuthSessionState | null> | null = null;

async function refreshSessionSingleFlight(
  apiBaseUrl: string
): Promise<ConnectAuthSessionState | null> {
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    const current = await getAuthSession();
    if (!current?.refreshToken) return null;

    const response = await fetch(`${apiBaseUrl}/connect/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: current.refreshToken }),
    });
    if (!response.ok) {
      await setAuthSession(null);
      return null;
    }
    const raw = (await response.json()) as RawConnectAuthResponse;
    const updated = toSessionState(raw);
    await setAuthSession(updated);
    return updated;
  })();

  try {
    return await inFlightRefresh;
  } finally {
    inFlightRefresh = null;
  }
}

function parseErrorPayload(payload: unknown, status: number): ConnectApiError {
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    const message =
      (typeof obj.message === "string" && obj.message) ||
      (typeof obj.detail === "string" && obj.detail) ||
      `Request failed with status ${status}.`;
    const code =
      typeof obj.error_code === "string" ? obj.error_code : "CONNECT_API_ERROR";
    return new ConnectApiError(message, status, code);
  }
  return new ConnectApiError(
    status === 429
      ? "Too many requests right now. Please wait a moment and try again."
      : `Request failed with status ${status}.`,
    status
  );
}

export async function connectRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    requiresAuth?: boolean;
    timeoutMs?: number;
    signal?: AbortSignal;
    retryOnUnauthorized?: boolean;
  } = {}
): Promise<T> {
  const {
    method = "GET",
    body,
    requiresAuth = true,
    timeoutMs = 30000,
    signal,
    retryOnUnauthorized = true,
  } = options;

  const apiBaseUrl = await getApiBaseUrl();
  let session = requiresAuth ? await getAuthSession() : null;

  if (requiresAuth && !session?.accessToken) {
    throw new ConnectApiError(
      "Please sign in to your LEXI BLOOM account first.",
      401,
      "AUTHENTICATION_REQUIRED"
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener("abort", onExternalAbort, { once: true });

  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (session?.accessToken) {
    headers.Authorization = `Bearer ${session.accessToken}`;
  }

  try {
    const res = await fetch(`${apiBaseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (res.status === 401 && requiresAuth && retryOnUnauthorized) {
      const refreshed = await refreshSessionSingleFlight(apiBaseUrl);
      if (refreshed) {
        return connectRequest<T>(path, {
          ...options,
          retryOnUnauthorized: false,
        });
      }
      throw new ConnectApiError(
        "Your LEXI BLOOM session expired. Please sign in again.",
        401,
        "AUTHENTICATION_REQUIRED"
      );
    }

    const rawText = await res.text();
    let parsed: unknown = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = null;
    }

    if (!res.ok) {
      throw parseErrorPayload(parsed, res.status);
    }

    return parsed as T;
  } catch (err) {
    if (err instanceof ConnectApiError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ConnectApiError(
        "Request timed out or was cancelled.",
        408,
        "REQUEST_TIMEOUT"
      );
    }
    throw new ConnectApiError(
      "Unable to reach the LEXI BLOOM backend server. Check your API URL and server status.",
      0,
      "NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onExternalAbort);
  }
}

export const connectApi = {
  getCapabilities(): Promise<ConnectCapabilities> {
    return connectRequest<ConnectCapabilities>("/connect/capabilities", {
      requiresAuth: false,
    });
  },

  async loginExtension(
    email: string,
    password: string,
    deviceLabel = "Chrome Extension"
  ): Promise<ConnectAuthSessionState> {
    const raw = await connectRequest<RawConnectAuthResponse>(
      "/connect/auth/login",
      {
        method: "POST",
        requiresAuth: false,
        body: {
          email,
          password,
          device_label: deviceLabel,
          extension_version: "0.1.0",
        },
      }
    );
    const state = toSessionState(raw);
    await setAuthSession(state);
    return state;
  },

  async logoutExtension(): Promise<void> {
    const session = await getAuthSession();
    try {
      if (session?.accessToken) {
        await connectRequest("/connect/auth/logout", {
          method: "POST",
          body: {
            session_id: session.session.id,
            refresh_token: session.refreshToken,
          },
          retryOnUnauthorized: false,
        });
      }
    } finally {
      await setAuthSession(null);
    }
  },

  listSessions(): Promise<{ items: ConnectSessionInfo[] }> {
    return connectRequest<{ items: ConnectSessionInfo[] }>("/connect/auth/session");
  },

  getPreferences(): Promise<ConnectPreferences> {
    return connectRequest<ConnectPreferences>("/connect/preferences");
  },

  updatePreferences(
    payload: Partial<ConnectPreferences>
  ): Promise<ConnectPreferences> {
    return connectRequest<ConnectPreferences>("/connect/preferences", {
      method: "PUT",
      body: payload,
    });
  },

  getRecentActivity(limit = 8): Promise<{ items: ConnectActivityItem[] }> {
    return connectRequest<{ items: ConnectActivityItem[] }>(
      `/connect/activity?limit=${limit}`
    );
  },

  ingestToReader(payload: {
    title: string;
    source_url: string;
    content: string;
    source_mode: "selected_text" | "full_page";
    source_type?: string;
    adapter_id?: string;
  }): Promise<{
    document: { id: string; original_filename: string; processing_status: string };
    job_id: string;
    job_status: string;
  }> {
    return connectRequest("/connect/sources/ingest-reader", {
      method: "POST",
      body: payload,
    });
  },

  simplifyText(payload: {
    source_text: string;
    simplification_mode: "simple" | "very_simple" | "balanced";
  }): Promise<{
    job: { id: string; status: string };
    result: {
      id: string;
      original_text: string;
      simplified_text: string;
      summary_points: string[];
      key_concepts: Array<{ term: string; explanation: string }>;
      difficult_terms: Array<{ term: string; meaning: string; example?: string }>;
    } | null;
  }> {
    return connectRequest("/simplify/requests", {
      method: "POST",
      body: {
        source_text: payload.source_text,
        simplification_mode: payload.simplification_mode,
        source_type: "text",
        async_mode: false,
      },
    });
  },

  createVoiceSession(payload: {
    session_title: string;
    total_sentences: number;
  }): Promise<{ id: string; session_title: string }> {
    return connectRequest("/voice/sessions", {
      method: "POST",
      body: {
        source_type: "text",
        session_title: payload.session_title,
        total_sentences: payload.total_sentences,
      },
    });
  },

  generateVisual(payload: {
    source_text: string;
    title: string;
    diagram_type: "mind_map" | "concept_map" | "flowchart" | "visual_summary";
  }): Promise<{
    id: string;
    title: string;
    diagram_type: string;
    nodes: Array<{
      node_identifier: string;
      node_type: string;
      label: string;
      description?: string | null;
    }>;
    edges: Array<{
      edge_identifier: string;
      source_node_identifier: string;
      target_node_identifier: string;
      relationship_label?: string | null;
    }>;
  }> {
    return connectRequest("/visual/generate", {
      method: "POST",
      body: {
        source_text: payload.source_text,
        title: payload.title,
        diagram_type: payload.diagram_type,
        source_type: "text",
      },
    });
  },

  generateQuiz(payload: {
    source_text: string;
    title: string;
    question_count: number;
    question_types: string[];
    difficulty: "easy" | "medium" | "hard" | "adaptive";
  }): Promise<{
    id: string;
    title: string;
    difficulty: string;
    questions: Array<{
      id: string;
      question_identifier: string;
      question_type: string;
      question_text: string;
      answer_options: unknown;
    }>;
  }> {
    return connectRequest("/quiz/generate", {
      method: "POST",
      body: {
        source_text: payload.source_text,
        title: payload.title,
        question_count: payload.question_count,
        question_types: payload.question_types,
        difficulty: payload.difficulty,
        source_type: "text",
      },
    });
  },

  startQuizAttempt(quizId: string): Promise<{ id: string; status: string }> {
    return connectRequest(`/quiz/quizzes/${quizId}/attempts`, {
      method: "POST",
      body: {},
    });
  },

  saveQuizAnswer(
    attemptId: string,
    questionId: string,
    userAnswer: unknown
  ): Promise<unknown> {
    return connectRequest(
      `/quiz/attempts/${attemptId}/responses/${questionId}`,
      {
        method: "PUT",
        body: { user_answer: userAnswer, is_skipped: false, marked_for_review: false },
      }
    );
  },

  submitQuizAttempt(attemptId: string): Promise<{
    attempt: {
      id: string;
      correct_count: number;
      incorrect_count: number;
      score: number;
      percentage: number;
    };
    items: Array<{
      question_id: string;
      question_text: string;
      is_correct: boolean | null;
      correct_answer: unknown;
      explanation: string;
      feedback: string | null;
    }>;
  }> {
    return connectRequest(`/quiz/attempts/${attemptId}/submit`, {
      method: "POST",
      body: {},
    });
  },

  exploreWord(payload: {
    word: string;
    context_sentence?: string;
    save_to_bank?: boolean;
  }): Promise<{
    id: string;
    word: string;
    part_of_speech: string;
    simple_definition: string;
    detailed_definition: string;
    context_meaning: string;
    simpler_sentence?: string | null;
    syllable_breakdown?: {
      syllables: string[];
      syllable_count: number;
      segmented_display: string;
      stressed_syllable?: string | null;
      stressed_index?: number | null;
    };
    pronunciation_metadata?: {
      pronunciation_guide: string;
      tts_text?: string;
      note: string;
    };
    example_sentences?: {
      simple?: string;
      everyday?: string;
      context_specific?: string;
    };
    word_forms?: {
      synonyms?: string[];
      antonyms?: string[];
    };
    syllables?: string[];
    pronunciation?: { pronunciation_guide: string; note: string };
    example_simple?: string | null;
    example_everyday?: string | null;
    is_saved: boolean;
  }> {
    return connectRequest("/words/explore", {
      method: "POST",
      body: {
        word: payload.word,
        context_sentence: payload.context_sentence,
        source_type: "manual",
        save_to_bank: Boolean(payload.save_to_bank),
      },
    });
  },

  saveWordToBank(entryId: string): Promise<{ id: string; is_saved: boolean }> {
    return connectRequest(`/words/entries/${entryId}/save`, {
      method: "POST",
      body: { is_saved: true },
    });
  },

  createNote(payload: {
    title: string;
    content: string;
    source_url: string;
  }): Promise<{ id: string; title: string }> {
    return connectRequest("/notes/", {
      method: "POST",
      body: {
        title: payload.title,
        content: payload.content,
        content_format: "html",
        template_type: "summary",
        sources: [
          {
            source_type: "manual",
            source_reference: payload.source_url,
          },
        ],
      },
    });
  },

  createLensJob(payload: {
    source_title: string;
    source_text: string;
    source_url: string;
    preset?: string;
    transformations?: string[];
  }): Promise<ConnectLensJobData> {
    return connectRequest<ConnectLensJobData>("/lens/jobs", {
      method: "POST",
      timeoutMs: 60000,
      body: {
        source_type: "webpage_text",
        source_title: payload.source_title,
        source_text: payload.source_text,
        preset: payload.preset && payload.preset !== "custom" ? payload.preset : null,
        transformations: payload.transformations ?? [],
        selection_boundaries: { source_url: payload.source_url },
        auto_start: true,
        async_execution: false,
      },
    });
  },

  retryLensJob(jobId: string): Promise<ConnectLensJobData> {
    return connectRequest<ConnectLensJobData>(`/lens/jobs/${jobId}/retry`, {
      method: "POST",
      timeoutMs: 60000,
      body: { async_execution: false },
    });
  },
};

export interface ConnectLensJobData {
  id: string;
  status: string;
  progress: number;
  transformation_runs: Array<{
    id: string;
    transformation_type: string;
    status: string;
    output_feature?: string | null;
    output_reference?: string | null;
    error_message?: string | null;
  }>;
  results: Array<{
    id: string;
    result_type: string;
    result_reference: string;
    result_metadata: Record<string, unknown>;
  }>;
}
