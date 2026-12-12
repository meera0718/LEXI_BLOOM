import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QuizWorkspacePage } from "@bloom-quiz/pages/QuizWorkspacePage";

const BASE_PREFS = {
  id: "qp-1",
  user_id: "u1",
  default_difficulty: "medium",
  preferred_question_types: ["multiple_choice", "fill_in_the_blank", "matching"],
  preferred_language: "English",
  default_question_count: 3,
  show_explanations_mode: "after_each",
  read_aloud_enabled: true,
  simplified_question_wording: true,
  font_size: 19,
  line_spacing: 1.75,
  updated_at: "2026-12-11T00:00:00Z",
};

describe("BLOOM QUIZ Frontend Workspace", () => {
  beforeEach(() => {
    window.localStorage.setItem("lexi_bloom_access_token", "test-token");
    vi.restoreAllMocks();
  });

  it("creates quiz, reads question aloud, answers multiple types, submits, and shows grounded results", async () => {
    const speakMock = vi.fn();
    class FakeUtterance {
      text: string;
      rate = 1;
      pitch = 1;
      volume = 1;
      lang = "en-US";
      voice: unknown = null;
      onend: (() => void) | null = null;
      onerror: ((ev: unknown) => void) | null = null;
      constructor(t: string) {
        this.text = t;
      }
    }
    vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [],
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      speak: speakMock,
      cancel: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
    });

    const generatedQuiz = {
      id: "quiz-1",
      user_id: "u1",
      title: "Solar System Quiz",
      description: "Grounded science check",
      source_type: "text",
      source_document_id: null,
      source_result_id: null,
      source_reference_metadata: {},
      difficulty: "medium",
      language: "English",
      question_count: 2,
      show_explanations_mode: "after_each",
      read_aloud_enabled: true,
      simplified_wording: true,
      status: "ready",
      generation_metadata: {},
      created_at: "2026-12-11T00:00:00Z",
      updated_at: "2026-12-11T00:00:00Z",
      questions: [
        {
          id: "q-1",
          question_identifier: "q1",
          question_type: "multiple_choice",
          question_text: "Which planet is closest to the Sun?",
          answer_options: ["Mercury", "Mars"],
          difficulty: "easy",
          source_reference: "Paragraph 1",
          display_order: 1,
        },
        {
          id: "q-2",
          question_identifier: "q2",
          question_type: "fill_in_the_blank",
          question_text: "The Sun provides ____ energy to Earth.",
          answer_options: null,
          difficulty: "medium",
          source_reference: "Paragraph 1",
          display_order: 2,
        },
      ],
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/quiz/quizzes") && (!init?.method || init.method === "GET")) {
        return new Response(
          JSON.stringify({
            items: [],
            pagination: { page: 1, page_size: 20, total_items: 0, total_pages: 0 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/quiz/history")) {
        return new Response(
          JSON.stringify({
            attempts: [],
            total_attempts: 0,
            completed_attempts: 0,
            average_percentage: 0,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/quiz/preferences")) {
        return new Response(JSON.stringify(BASE_PREFS), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/reader/documents")) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/simplify/history")) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/quiz/generate")) {
        return new Response(JSON.stringify(generatedQuiz), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/quiz/quizzes/quiz-1/attempts")) {
        return new Response(
          JSON.stringify({
            id: "att-1",
            quiz_id: "quiz-1",
            user_id: "u1",
            status: "in_progress",
            total_questions: 2,
            correct_count: 0,
            incorrect_count: 0,
            skipped_count: 0,
            score: 0,
            percentage: 0,
            current_question_index: 0,
            current_adaptive_difficulty: "medium",
            marked_for_review: [],
            started_at: "2026-12-11T00:00:00Z",
            completed_at: null,
            responses: [],
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/responses/q-1")) {
        return new Response(
          JSON.stringify({
            id: "resp-1",
            question_id: "q-1",
            user_answer: "Mercury",
            is_skipped: false,
            marked_for_review: false,
            answered_at: "2026-12-11T00:00:00Z",
            immediate_feedback: {
              is_correct: true,
              awarded_score: 1,
              feedback: "Correct answer selected.",
              explanation: "Mercury orbits closest to the Sun.",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/responses/q-2")) {
        return new Response(
          JSON.stringify({
            id: "resp-2",
            question_id: "q-2",
            user_answer: "solar",
            is_skipped: false,
            marked_for_review: false,
            answered_at: "2026-12-11T00:00:00Z",
            immediate_feedback: {
              is_correct: true,
              awarded_score: 1,
              feedback: "Correct answer.",
              explanation: "Solar energy reaches Earth from the Sun.",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.endsWith("/submit")) {
        return new Response(
          JSON.stringify({
            attempt_id: "att-1",
            quiz_id: "quiz-1",
            quiz_title: "Solar System Quiz",
            status: "completed",
            total_questions: 2,
            correct_count: 2,
            incorrect_count: 0,
            skipped_count: 0,
            score: 2,
            percentage: 100,
            duration_seconds: 12,
            areas_for_revision: [],
            question_results: [
              {
                question_id: "q-1",
                question_identifier: "q1",
                question_type: "multiple_choice",
                question_text: "Which planet is closest to the Sun?",
                answer_options: ["Mercury", "Mars"],
                difficulty: "easy",
                source_reference: "Paragraph 1",
                user_answer: "Mercury",
                is_skipped: false,
                correct_answer: "Mercury",
                accepted_answers: [],
                is_correct: true,
                awarded_score: 1,
                feedback: "Correct answer selected.",
                explanation: "Mercury orbits closest to the Sun.",
                evaluation_metadata: {},
              },
              {
                question_id: "q-2",
                question_identifier: "q2",
                question_type: "fill_in_the_blank",
                question_text: "The Sun provides ____ energy to Earth.",
                answer_options: null,
                difficulty: "medium",
                source_reference: "Paragraph 1",
                user_answer: "solar",
                is_skipped: false,
                correct_answer: "solar",
                accepted_answers: ["solar"],
                is_correct: true,
                awarded_score: 1,
                feedback: "Correct answer.",
                explanation: "Solar energy reaches Earth from the Sun.",
                evaluation_metadata: {},
              },
            ],
            started_at: "2026-12-11T00:00:00Z",
            completed_at: "2026-12-11T00:00:12Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter>
        <QuizWorkspacePage />
      </MemoryRouter>
    );

    const user = userEvent.setup();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /create new quiz/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /create new quiz/i }));
    await user.type(
      screen.getByPlaceholderText(/paste notes, textbook excerpts/i),
      "Mercury is the closest planet to the Sun and the Sun provides solar energy."
    );
    await user.click(screen.getByRole("button", { name: /^generate quiz$/i }));

    await waitFor(() => {
      expect(screen.getByText(/which planet is closest to the sun/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /read question/i }));
    expect(speakMock).toHaveBeenCalledTimes(1);

    await user.click(screen.getByLabelText("Mercury"));
    await user.click(screen.getByRole("button", { name: /save & next/i }));

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/type the missing word/i)).toBeInTheDocument();
    });

    await user.type(screen.getByPlaceholderText(/type the missing word/i), "solar");
    await user.click(screen.getByRole("button", { name: /save answer/i }));
    await user.click(screen.getByRole("button", { name: /submit quiz/i }));

    await waitFor(() => {
      expect(screen.getByText(/quiz completed/i)).toBeInTheDocument();
      expect(screen.getByText(/100\.0%/i)).toBeInTheDocument();
      expect(screen.getByText(/mercury orbits closest to the sun/i)).toBeInTheDocument();
    });
  });
});
