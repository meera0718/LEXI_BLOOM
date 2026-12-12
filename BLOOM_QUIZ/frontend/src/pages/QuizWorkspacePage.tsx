import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import {
  deleteQuiz,
  generateQuiz,
  getQuiz,
  getQuizAttemptResults,
  getQuizHistory,
  getQuizPreferences,
  listQuizzes,
  resumeQuizAttempt,
  saveQuizResponse,
  startQuizAttempt,
  submitQuizAttempt,
  updateQuizPreferences,
} from "@bloom-quiz/api/quizApi";
import {
  QuizCreatorPanel,
  type SourceDocumentOption,
  type SourceSimplifyOption,
} from "@bloom-quiz/components/QuizCreatorPanel";
import { QuizDashboard } from "@bloom-quiz/components/QuizDashboard";
import { QuizHistoryPanel } from "@bloom-quiz/components/QuizHistoryPanel";
import { QuizPlayer } from "@bloom-quiz/components/QuizPlayer";
import { QuizResultsView } from "@bloom-quiz/components/QuizResultsView";
import type {
  Quiz,
  QuizAttempt,
  QuizAttemptResults,
  QuizHistoryResponse,
  QuizPreferences,
  QuizSummaryItem,
  QuizTransfer,
} from "@bloom-quiz/types/quiz";
import type { VisualTransfer } from "@bloom-visual/types/visual";
import { StateNotice, WorkspaceHeader } from "@frontend/components/ui/WorkspacePrimitives";
import { useDashboardLayout } from "@frontend/contexts/AppearanceContext";
import { ApiError, apiFetch } from "@frontend/api/client";

type QuizTab = "dashboard" | "create" | "play" | "results" | "history";

export const QuizWorkspacePage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const deepLinkedQuizId = searchParams.get("quizId");
  const transfer = (location.state as { quizTransfer?: QuizTransfer } | null)?.quizTransfer;

  const { layoutMode, isVisible } = useDashboardLayout("quiz");
  const [tab, setTab] = useState<QuizTab>(transfer ? "create" : "dashboard");
  const [quizzes, setQuizzes] = useState<QuizSummaryItem[]>([]);
  const [history, setHistory] = useState<QuizHistoryResponse | null>(null);
  const [preferences, setPreferences] = useState<QuizPreferences | null>(null);
  const [readerDocs, setReaderDocs] = useState<SourceDocumentOption[]>([]);
  const [simplifyResults, setSimplifyResults] = useState<SourceSimplifyOption[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [activeAttempt, setActiveAttempt] = useState<QuizAttempt | null>(null);
  const [activeResults, setActiveResults] = useState<QuizAttemptResults | null>(null);

  const [search, setSearch] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [savingResponse, setSavingResponse] = useState(false);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const loadDashboardData = async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [quizList, hist, prefs] = await Promise.all([
        listQuizzes({
          search: search || undefined,
          difficulty: difficultyFilter || undefined,
          status: statusFilter || undefined,
        }),
        getQuizHistory(),
        getQuizPreferences(),
      ]);
      setQuizzes(quizList.items);
      setHistory(hist);
      setPreferences(prefs);
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : "Could not load BLOOM QUIZ workspace."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboardData();
  }, [search, difficultyFilter, statusFilter]);

  useEffect(() => {
    if (deepLinkedQuizId) {
      void handleStartQuiz(deepLinkedQuizId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deepLinkedQuizId]);

  useEffect(() => {
    let mounted = true;
    const loadSources = async () => {
      try {
        const [docsRes, simpRes] = await Promise.all([
          apiFetch<{ items: SourceDocumentOption[] }>("/reader/documents?page_size=25"),
          apiFetch<{ items: SourceSimplifyOption[] }>("/simplify/history?page_size=25"),
        ]);
        if (!mounted) return;
        setReaderDocs(docsRes.items || []);
        setSimplifyResults(simpRes.items || []);
      } catch {
        // Sources are optional helpers inside quiz creation; keep workspace usable
      }
    };
    void loadSources();
    return () => {
      mounted = false;
    };
  }, []);

  const handleStartQuiz = async (quizId: string) => {
    setErrorBanner(null);
    try {
      const [quiz, attempt] = await Promise.all([
        getQuiz(quizId),
        startQuizAttempt(quizId),
      ]);
      setActiveQuiz(quiz);
      setActiveAttempt(attempt);
      setActiveResults(null);
      setTab("play");
    } catch (err) {
      setErrorBanner(err instanceof ApiError ? err.message : "Could not start quiz attempt.");
    }
  };

  const handleResumeAttempt = async (attemptId: string, quizId: string) => {
    setErrorBanner(null);
    try {
      const [quiz, attempt] = await Promise.all([
        getQuiz(quizId),
        resumeQuizAttempt(attemptId),
      ]);
      setActiveQuiz(quiz);
      setActiveAttempt(attempt);
      setTab("play");
    } catch (err) {
      setErrorBanner(err instanceof ApiError ? err.message : "Could not resume quiz attempt.");
    }
  };

  const handleViewResults = async (attemptId: string) => {
    setErrorBanner(null);
    try {
      const res = await getQuizAttemptResults(attemptId);
      setActiveResults(res);
      setTab("results");
    } catch (err) {
      setErrorBanner(err instanceof ApiError ? err.message : "Could not load quiz results.");
    }
  };

  const handleDeleteQuiz = async (quizId: string) => {
    setErrorBanner(null);
    try {
      await deleteQuiz(quizId);
      await loadDashboardData();
    } catch (err) {
      setErrorBanner(err instanceof ApiError ? err.message : "Could not delete quiz.");
    }
  };

  return (
    <section
      aria-labelledby="bloom-quiz-heading"
      className={
        layoutMode === "spacious"
          ? "space-y-8"
          : layoutMode === "compact"
          ? "space-y-4"
          : "space-y-6"
      }
    >
      <WorkspaceHeader
        title="BLOOM QUIZ"
        description="Dyslexia-friendly active recall across 5 question types with grounded explanations."
        actions={
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Quiz views">
            {(
              [
                { id: "dashboard", label: "Dashboard" },
                { id: "create", label: "Create Quiz" },
                ...(isVisible("quiz_history")
                  ? [{ id: "history", label: "Attempt History" } as const]
                  : []),
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold border ${
                  tab === item.id
                    ? "bg-bloom-teal text-white border-bloom-teal-dark"
                    : "bg-bloom-paper text-bloom-ink border-bloom-border hover:bg-bloom-sand"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        }
      />

      {errorBanner && <StateNotice variant="error" message={errorBanner} />}

      {tab === "dashboard" && (
        <QuizDashboard
          quizzes={quizzes}
          history={history}
          search={search}
          difficultyFilter={difficultyFilter}
          statusFilter={statusFilter}
          loading={loading}
          onSearchChange={setSearch}
          onDifficultyFilterChange={setDifficultyFilter}
          onStatusFilterChange={setStatusFilter}
          onCreateNew={() => setTab("create")}
          onStartQuiz={(id) => void handleStartQuiz(id)}
          onDeleteQuiz={(id) => void handleDeleteQuiz(id)}
          onOpenHistoryTab={() => setTab("history")}
        />
      )}

      {tab === "create" && (
        <QuizCreatorPanel
          preferences={preferences}
          readerDocs={readerDocs}
          simplifyResults={simplifyResults}
          initialSourceType={transfer?.source_type ?? "text"}
          initialDocumentId={transfer?.source_document_id ?? ""}
          initialResultId={transfer?.source_result_id ?? ""}
          initialTitle={transfer?.title ?? ""}
          initialText={transfer?.source_text ?? ""}
          submitting={generating}
          onGenerate={async (payload) => {
            setGenerating(true);
            setErrorBanner(null);
            try {
              const created = await generateQuiz(payload);
              const attempt = await startQuizAttempt(created.id);
              setActiveQuiz(created);
              setActiveAttempt(attempt);
              setTab("play");
              void loadDashboardData();
            } catch (err) {
              setErrorBanner(
                err instanceof ApiError ? err.message : "Could not generate quiz."
              );
            } finally {
              setGenerating(false);
            }
          }}
        />
      )}

      {tab === "play" && activeQuiz && activeAttempt && (
        <QuizPlayer
          quiz={activeQuiz}
          attempt={activeAttempt}
          preferences={preferences}
          savingResponse={savingResponse}
          submittingQuiz={submittingQuiz}
          onSaveResponse={async ({
            questionId,
            userAnswer,
            isSkipped,
            markedForReview,
            currentQuestionIndex,
          }) => {
            setSavingResponse(true);
            try {
              const saved = await saveQuizResponse(activeAttempt.id, questionId, {
                user_answer: userAnswer,
                is_skipped: isSkipped,
                marked_for_review: markedForReview,
                current_question_index: currentQuestionIndex,
              });
              return saved;
            } finally {
              setSavingResponse(false);
            }
          }}
          onSaveAndExit={() => {
            setTab("dashboard");
            void loadDashboardData();
          }}
          onSubmitQuiz={async () => {
            setSubmittingQuiz(true);
            setErrorBanner(null);
            try {
              const results = await submitQuizAttempt(activeAttempt.id);
              setActiveResults(results);
              setTab("results");
              void loadDashboardData();
            } catch (err) {
              setErrorBanner(
                err instanceof ApiError ? err.message : "Could not submit quiz attempt."
              );
            } finally {
              setSubmittingQuiz(false);
            }
          }}
          onSaveTypographyPref={async (patch) => {
            try {
              const updated = await updateQuizPreferences(patch);
              setPreferences(updated);
            } catch {
              // Non-blocking preference save
            }
          }}
        />
      )}

      {tab === "results" && activeResults && (
        <QuizResultsView
          results={activeResults}
          onRetakeQuiz={(quizId) => void handleStartQuiz(quizId)}
          onBackToDashboard={() => setTab("dashboard")}
          onExploreWordInWords={(word, contextSentence, quizId) => {
            navigate("/words", {
              state: {
                wordsTransfer: {
                  word,
                  context_sentence: contextSentence,
                  source_type: "quiz",
                  source_quiz_id: quizId,
                },
              },
            });
          }}
          onVisualizeRevisionTopics={(summaryText, title) => {
            const visualTransfer: VisualTransfer = {
              source_type: "text",
              title,
              source_text: summaryText,
              suggested_diagram_type: "mind_map",
            };
            navigate("/visual", { state: { visualTransfer } });
          }}
        />
      )}

      {tab === "history" && (
        <QuizHistoryPanel
          history={history}
          onResumeAttempt={(attemptId, quizId) => void handleResumeAttempt(attemptId, quizId)}
          onViewResults={(attemptId) => void handleViewResults(attemptId)}
        />
      )}
    </section>
  );
};
