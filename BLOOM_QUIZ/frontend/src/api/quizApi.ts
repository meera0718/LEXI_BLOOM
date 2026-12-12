import { apiFetch } from "@frontend/api/client";
import type {
  ExplanationTiming,
  QuestionType,
  Quiz,
  QuizAttempt,
  QuizAttemptResults,
  QuizDifficulty,
  QuizHistoryResponse,
  QuizListResponse,
  QuizPreferences,
  QuizResponseLearnerState,
  QuizSourceType,
} from "@bloom-quiz/types/quiz";

export async function generateQuiz(payload: {
  title?: string;
  source_type: QuizSourceType;
  source_document_id?: string | null;
  source_result_id?: string | null;
  source_text?: string;
  question_count: number;
  question_types: QuestionType[];
  difficulty: QuizDifficulty;
  language: string;
  show_explanations_mode: ExplanationTiming;
  read_aloud_enabled: boolean;
  simplified_wording: boolean;
  instructions?: string;
}): Promise<Quiz> {
  return apiFetch<Quiz>("/quiz/generate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function listQuizzes(params?: {
  page?: number;
  pageSize?: number;
  difficulty?: string;
  status?: string;
  search?: string;
}): Promise<QuizListResponse> {
  const query = new URLSearchParams();
  if (params?.page) query.set("page", String(params.page));
  if (params?.pageSize) query.set("page_size", String(params.pageSize));
  if (params?.difficulty) query.set("difficulty", params.difficulty);
  if (params?.status) query.set("status", params.status);
  if (params?.search) query.set("search", params.search);
  const qs = query.toString();
  return apiFetch<QuizListResponse>(`/quiz/quizzes${qs ? `?${qs}` : ""}`);
}

export async function getQuiz(quizId: string): Promise<Quiz> {
  return apiFetch<Quiz>(`/quiz/quizzes/${quizId}`);
}

export async function deleteQuiz(
  quizId: string
): Promise<{ deleted: boolean; quiz_id: string }> {
  return apiFetch<{ deleted: boolean; quiz_id: string }>(`/quiz/quizzes/${quizId}`, {
    method: "DELETE",
  });
}

export async function startQuizAttempt(quizId: string): Promise<QuizAttempt> {
  return apiFetch<QuizAttempt>(`/quiz/quizzes/${quizId}/attempts`, {
    method: "POST",
  });
}

export async function getQuizAttempt(attemptId: string): Promise<QuizAttempt> {
  return apiFetch<QuizAttempt>(`/quiz/attempts/${attemptId}`);
}

export async function resumeQuizAttempt(attemptId: string): Promise<QuizAttempt> {
  return apiFetch<QuizAttempt>(`/quiz/attempts/${attemptId}/resume`, {
    method: "POST",
  });
}

export async function saveQuizResponse(
  attemptId: string,
  questionId: string,
  payload: {
    user_answer?: unknown;
    is_skipped?: boolean;
    marked_for_review?: boolean;
    current_question_index?: number;
  }
): Promise<QuizResponseLearnerState> {
  return apiFetch<QuizResponseLearnerState>(
    `/quiz/attempts/${attemptId}/responses/${questionId}`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
}

export async function submitQuizAttempt(
  attemptId: string
): Promise<QuizAttemptResults> {
  return apiFetch<QuizAttemptResults>(`/quiz/attempts/${attemptId}/submit`, {
    method: "POST",
  });
}

export async function getQuizAttemptResults(attemptId: string): Promise<QuizAttemptResults> {
  return apiFetch<QuizAttemptResults>(`/quiz/attempts/${attemptId}/results`);
}

export async function getQuizHistory(): Promise<QuizHistoryResponse> {
  return apiFetch<QuizHistoryResponse>("/quiz/history");
}

export async function getQuizPreferences(): Promise<QuizPreferences> {
  return apiFetch<QuizPreferences>("/quiz/preferences");
}

export async function updateQuizPreferences(
  payload: Partial<
    Pick<
      QuizPreferences,
      | "default_difficulty"
      | "preferred_question_types"
      | "preferred_language"
      | "default_question_count"
      | "show_explanations_mode"
      | "read_aloud_enabled"
      | "simplified_question_wording"
      | "font_size"
      | "line_spacing"
    >
  >
): Promise<QuizPreferences> {
  return apiFetch<QuizPreferences>("/quiz/preferences", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}
