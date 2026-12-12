export type QuestionType =
  | "multiple_choice"
  | "true_false"
  | "fill_in_the_blank"
  | "short_answer"
  | "matching";

export type QuizDifficulty = "easy" | "medium" | "hard" | "adaptive";

export type QuizSourceType = "text" | "reader_document" | "simplify_result";

export type ExplanationTiming = "after_each" | "at_end";

export type QuizAttemptStatus = "in_progress" | "completed";

export interface MatchingAnswerOptions {
  left_items: string[];
  right_items: string[];
}

export interface QuizQuestionLearner {
  id: string;
  question_identifier: string;
  question_type: QuestionType;
  question_text: string;
  answer_options: string[] | MatchingAnswerOptions | null;
  difficulty: string;
  source_reference: string | null;
  display_order: number;
}

export interface Quiz {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  source_type: string;
  source_document_id: string | null;
  source_result_id: string | null;
  source_reference_metadata: Record<string, unknown>;
  difficulty: QuizDifficulty;
  language: string;
  question_count: number;
  show_explanations_mode: ExplanationTiming;
  read_aloud_enabled: boolean;
  simplified_wording: boolean;
  status: string;
  generation_metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  questions: QuizQuestionLearner[];
}

export interface QuizSummaryItem {
  id: string;
  title: string;
  difficulty: string;
  question_count: number;
  source_type: string;
  status: string;
  created_at: string;
}

export interface QuizListResponse {
  items: QuizSummaryItem[];
  pagination: {
    page: number;
    page_size: number;
    total_items: number;
    total_pages: number;
  };
}

export interface ImmediateFeedback {
  is_correct: boolean;
  awarded_score: number;
  feedback: string;
  explanation?: string | null;
  correct_answer?: unknown;
}

export interface QuizResponseLearnerState {
  id: string;
  question_id: string;
  user_answer: unknown;
  is_skipped: boolean;
  marked_for_review: boolean;
  answered_at: string;
  immediate_feedback: ImmediateFeedback | null;
}

export interface QuizAttempt {
  id: string;
  quiz_id: string;
  user_id: string;
  status: QuizAttemptStatus;
  total_questions: number;
  correct_count: number;
  incorrect_count: number;
  skipped_count: number;
  score: number;
  percentage: number;
  current_question_index: number;
  current_adaptive_difficulty: string;
  marked_for_review: string[];
  started_at: string;
  completed_at: string | null;
  responses: QuizResponseLearnerState[];
  quiz?: Quiz | null;
}

export interface QuizQuestionResultDetail {
  question_id: string;
  question_identifier: string;
  question_type: QuestionType;
  question_text: string;
  answer_options: string[] | MatchingAnswerOptions | null;
  difficulty: string;
  source_reference: string | null;
  user_answer: unknown;
  is_skipped: boolean;
  correct_answer: unknown;
  accepted_answers: string[];
  is_correct: boolean;
  awarded_score: number;
  feedback: string | null;
  explanation: string;
  evaluation_metadata: Record<string, unknown>;
}

export interface QuizAttemptResults {
  attempt_id: string;
  quiz_id: string;
  quiz_title: string;
  status: QuizAttemptStatus;
  total_questions: number;
  correct_count: number;
  incorrect_count: number;
  skipped_count: number;
  score: number;
  percentage: number;
  duration_seconds: number | null;
  areas_for_revision: string[];
  question_results: QuizQuestionResultDetail[];
  started_at: string;
  completed_at: string | null;
}

export interface QuizHistoryAttemptSummary {
  attempt_id: string;
  quiz_id: string;
  quiz_title: string;
  difficulty: string;
  status: QuizAttemptStatus;
  score: number;
  total_questions: number;
  percentage: number;
  started_at: string;
  completed_at: string | null;
}

export interface QuizHistoryResponse {
  attempts: QuizHistoryAttemptSummary[];
  total_attempts: number;
  completed_attempts: number;
  average_percentage: number;
}

export interface QuizPreferences {
  id: string;
  user_id: string;
  default_difficulty: QuizDifficulty;
  preferred_question_types: QuestionType[];
  preferred_language: string;
  default_question_count: number;
  show_explanations_mode: ExplanationTiming;
  read_aloud_enabled: boolean;
  simplified_question_wording: boolean;
  font_size: number;
  line_spacing: number;
  updated_at: string;
}

export interface QuizTransfer {
  source_type: QuizSourceType;
  source_document_id?: string | null;
  source_result_id?: string | null;
  title?: string;
  source_text?: string;
}
