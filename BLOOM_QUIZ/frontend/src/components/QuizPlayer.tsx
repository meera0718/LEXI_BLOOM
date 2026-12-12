import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Send,
  SkipForward,
  Square,
  Volume2,
} from "lucide-react";

import type {
  MatchingAnswerOptions,
  Quiz,
  QuizAttempt,
  QuizPreferences,
  QuizQuestionLearner,
  QuizResponseLearnerState,
} from "@bloom-quiz/types/quiz";
import { WebSpeechSynthesisAdapter } from "@bloom-voice/speech_engine/webSpeechAdapter";

interface QuizPlayerProps {
  quiz: Quiz;
  attempt: QuizAttempt;
  preferences: QuizPreferences | null;
  savingResponse: boolean;
  submittingQuiz: boolean;
  onSaveResponse: (payload: {
    questionId: string;
    userAnswer?: unknown;
    isSkipped?: boolean;
    markedForReview?: boolean;
    currentQuestionIndex: number;
  }) => Promise<QuizResponseLearnerState>;
  onSaveAndExit: () => void;
  onSubmitQuiz: () => Promise<void>;
  onSaveTypographyPref: (patch: { font_size?: number; line_spacing?: number }) => void;
}

function isMatchingOptions(value: unknown): value is MatchingAnswerOptions {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Array.isArray((value as MatchingAnswerOptions).left_items) &&
    Array.isArray((value as MatchingAnswerOptions).right_items)
  );
}

export const QuizPlayer: React.FC<QuizPlayerProps> = ({
  quiz,
  attempt,
  preferences,
  savingResponse,
  submittingQuiz,
  onSaveResponse,
  onSaveAndExit,
  onSubmitQuiz,
  onSaveTypographyPref,
}) => {
  const speechAdapterRef = useRef<WebSpeechSynthesisAdapter>(new WebSpeechSynthesisAdapter());
  const [questionIndex, setQuestionIndex] = useState<number>(
    Math.min(attempt.current_question_index || 0, Math.max(quiz.questions.length - 1, 0))
  );
  const [responsesByQuestion, setResponsesByQuestion] = useState<
    Record<string, QuizResponseLearnerState>
  >(() => {
    const map: Record<string, QuizResponseLearnerState> = {};
    for (const r of attempt.responses) {
      map[r.question_id] = r;
    }
    return map;
  });

  const currentQuestion: QuizQuestionLearner | undefined = quiz.questions[questionIndex];
  const savedForCurrent = currentQuestion ? responsesByQuestion[currentQuestion.id] : undefined;

  const [draftAnswer, setDraftAnswer] = useState<unknown>(savedForCurrent?.user_answer ?? "");
  const [matchingDraft, setMatchingDraft] = useState<Record<string, string>>(() =>
    savedForCurrent?.user_answer && typeof savedForCurrent.user_answer === "object"
      ? (savedForCurrent.user_answer as Record<string, string>)
      : {}
  );
  const [markedForReview, setMarkedForReview] = useState<boolean>(
    savedForCurrent?.marked_for_review ?? false
  );
  const [fontSize, setFontSize] = useState<number>(preferences?.font_size ?? 19);
  const [lineSpacing, setLineSpacing] = useState<number>(preferences?.line_spacing ?? 1.75);
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [speakingActive, setSpeakingActive] = useState<boolean>(false);
  const [speechNote, setSpeechNote] = useState<string | null>(null);

  useEffect(() => {
    if (!currentQuestion) return;
    const saved = responsesByQuestion[currentQuestion.id];
    setMarkedForReview(saved?.marked_for_review ?? false);
    if (currentQuestion.question_type === "matching") {
      setMatchingDraft(
        saved?.user_answer && typeof saved.user_answer === "object"
          ? (saved.user_answer as Record<string, string>)
          : {}
      );
      setDraftAnswer("");
    } else {
      setDraftAnswer(saved?.user_answer ?? "");
      setMatchingDraft({});
    }
    speechAdapterRef.current.cancel();
    setSpeakingActive(false);
  }, [currentQuestion?.id]);

  useEffect(() => {
    return () => {
      speechAdapterRef.current.cancel();
    };
  }, []);

  const matchingOptions = useMemo(() => {
    if (!currentQuestion || !isMatchingOptions(currentQuestion.answer_options)) {
      return null;
    }
    return {
      left_items: currentQuestion.answer_options.left_items,
      right_items: [...currentQuestion.answer_options.right_items].sort((a, b) =>
        a.localeCompare(b)
      ),
    };
  }, [currentQuestion]);

  if (!currentQuestion) {
    return (
      <div className="bg-white rounded-2xl border border-stone-200 p-6">
        <p className="text-sm text-stone-700">This quiz has no questions.</p>
      </div>
    );
  }

  const speakText = (text: string) => {
    const adapter = speechAdapterRef.current;
    if (!adapter.isSupported()) {
      setSpeechNote("Browser speech synthesis is unavailable in this environment.");
      return;
    }
    setSpeechNote(null);
    setSpeakingActive(true);
    adapter.speakSentence({
      text,
      rate: 0.92,
      pitch: 1.0,
      volume: 1.0,
      onEnd: () => setSpeakingActive(false),
      onError: (msg) => {
        setSpeakingActive(false);
        setSpeechNote(msg);
      },
    });
  };

  const stopSpeech = () => {
    speechAdapterRef.current.cancel();
    setSpeakingActive(false);
  };

  const buildPayloadAnswer = (): unknown => {
    if (currentQuestion.question_type === "matching") {
      return matchingDraft;
    }
    return draftAnswer;
  };

  const handleSaveAnswer = async (opts?: { skip?: boolean; nextIndex?: number }) => {
    const saved = await onSaveResponse({
      questionId: currentQuestion.id,
      userAnswer: opts?.skip ? null : buildPayloadAnswer(),
      isSkipped: Boolean(opts?.skip),
      markedForReview,
      currentQuestionIndex: opts?.nextIndex ?? questionIndex,
    });
    setResponsesByQuestion((prev) => ({
      ...prev,
      [currentQuestion.id]: saved,
    }));
    if (typeof opts?.nextIndex === "number" && opts.nextIndex < quiz.questions.length) {
      setQuestionIndex(opts.nextIndex);
    }
  };

  const answeredCount = Object.values(responsesByQuestion).filter((r) => !r.is_skipped).length;
  const choiceOptions = Array.isArray(currentQuestion.answer_options)
    ? currentQuestion.answer_options
    : ["True", "False"];

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
            {quiz.title} · Level: {attempt.current_adaptive_difficulty}
          </p>
          <p className="text-sm font-bold text-stone-900 mt-0.5">
            Question {questionIndex + 1} of {quiz.questions.length} ({answeredCount} answered)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs font-medium text-stone-700">
            <span>Size {fontSize}px</span>
            <input
              type="range"
              aria-label="Question font size"
              min={15}
              max={28}
              value={fontSize}
              onChange={(e) => {
                const next = Number(e.target.value);
                setFontSize(next);
                onSaveTypographyPref({ font_size: next });
              }}
            />
          </label>
          <label className="flex items-center gap-1.5 text-xs font-medium text-stone-700">
            <span>Spacing {lineSpacing.toFixed(2)}</span>
            <input
              type="range"
              aria-label="Question line spacing"
              min={1.4}
              max={2.4}
              step={0.1}
              value={lineSpacing}
              onChange={(e) => {
                const next = Number(e.target.value);
                setLineSpacing(next);
                onSaveTypographyPref({ line_spacing: next });
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => setFocusMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
              focusMode
                ? "bg-stone-900 text-white border-stone-900"
                : "bg-stone-50 text-stone-800 border-stone-300"
            }`}
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{focusMode ? "Exit Focus" : "Focus Mode"}</span>
          </button>
          <button
            type="button"
            onClick={onSaveAndExit}
            className="px-3 py-1.5 rounded-xl border border-stone-300 text-xs font-semibold text-stone-800 hover:bg-stone-100"
          >
            Save & Resume Later
          </button>
        </div>
      </div>

      {!focusMode && (
        <div
          aria-label="Question navigation"
          className="flex flex-wrap gap-2 bg-white rounded-2xl border border-stone-200 p-3"
        >
          {quiz.questions.map((q, idx) => {
            const state = responsesByQuestion[q.id];
            const isCurrent = idx === questionIndex;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setQuestionIndex(idx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                  isCurrent
                    ? "bg-emerald-800 text-white border-emerald-900"
                    : state?.marked_for_review
                      ? "bg-amber-100 text-amber-950 border-amber-400"
                      : state && !state.is_skipped
                        ? "bg-emerald-50 text-emerald-900 border-emerald-300"
                        : "bg-stone-50 text-stone-700 border-stone-300"
                }`}
              >
                Q{idx + 1}
                {state?.marked_for_review ? " ★" : ""}
              </button>
            );
          })}
        </div>
      )}

      <div
        className={`rounded-2xl border p-6 shadow-sm space-y-5 ${
          focusMode
            ? "bg-amber-50/70 border-amber-300 max-w-3xl mx-auto"
            : "bg-white border-stone-200"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 text-xs font-semibold uppercase">
              {currentQuestion.question_type.replace(/_/g, " ")}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-semibold uppercase">
              {currentQuestion.difficulty}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const optionsText = Array.isArray(currentQuestion.answer_options)
                  ? ` Options: ${currentQuestion.answer_options.join(". ")}.`
                  : "";
                speakText(`${currentQuestion.question_text}${optionsText}`);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-300 text-xs font-semibold text-stone-800 hover:bg-stone-100"
            >
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Read Question</span>
            </button>
            {speakingActive && (
              <button
                type="button"
                onClick={stopSpeech}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-100 text-rose-900 text-xs font-semibold"
              >
                <Square className="w-3 h-3" aria-hidden="true" />
                <span>Stop Audio</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setMarkedForReview((m) => !m)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                markedForReview
                  ? "bg-amber-200 border-amber-400 text-amber-950"
                  : "bg-white border-stone-300 text-stone-700"
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{markedForReview ? "Marked for Review" : "Mark for Review"}</span>
            </button>
          </div>
        </div>

        {speechNote && (
          <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            {speechNote}
          </p>
        )}

        <p
          style={{ fontSize: `${fontSize}px`, lineHeight: lineSpacing, letterSpacing: "0.02em" }}
          className="font-semibold text-stone-900"
        >
          {currentQuestion.question_text}
        </p>

        {(currentQuestion.question_type === "multiple_choice" ||
          currentQuestion.question_type === "true_false") && (
          <div className="space-y-2.5" role="radiogroup" aria-label="Answer options">
            {choiceOptions.map((option) => {
              const selected = String(draftAnswer) === option;
              return (
                <label
                  key={option}
                  style={{ fontSize: `${Math.max(15, fontSize - 2)}px`, lineHeight: lineSpacing }}
                  className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                    selected
                      ? "bg-emerald-50 border-emerald-600 text-emerald-950 font-semibold"
                      : "bg-white border-stone-300 text-stone-800 hover:bg-stone-50"
                  }`}
                >
                  <input
                    type="radio"
                    name={`question-${currentQuestion.id}`}
                    value={option}
                    checked={selected}
                    onChange={() => setDraftAnswer(option)}
                    className="accent-emerald-700 w-4 h-4"
                  />
                  <span>{option}</span>
                </label>
              );
            })}
          </div>
        )}

        {currentQuestion.question_type === "fill_in_the_blank" && (
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-stone-800">Missing word or phrase</span>
            <input
              type="text"
              value={typeof draftAnswer === "string" ? draftAnswer : ""}
              onChange={(e) => setDraftAnswer(e.target.value)}
              placeholder="Type the missing word..."
              style={{ fontSize: `${Math.max(15, fontSize - 2)}px` }}
              className="w-full px-4 py-3 rounded-xl border border-stone-300 text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </label>
        )}

        {currentQuestion.question_type === "short_answer" && (
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-stone-800">Your answer</span>
            <textarea
              rows={4}
              value={typeof draftAnswer === "string" ? draftAnswer : ""}
              onChange={(e) => setDraftAnswer(e.target.value)}
              placeholder="Explain the key ideas in your own words..."
              style={{ fontSize: `${Math.max(15, fontSize - 2)}px`, lineHeight: lineSpacing }}
              className="w-full px-4 py-3 rounded-xl border border-stone-300 text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </label>
        )}

        {currentQuestion.question_type === "matching" && matchingOptions && (
          <div className="space-y-3">
            {matchingOptions.left_items.map((leftTerm) => (
              <div
                key={leftTerm}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-stone-200 bg-stone-50"
              >
                <span className="font-semibold text-stone-900">{leftTerm}</span>
                <select
                  aria-label={`Match for ${leftTerm}`}
                  value={matchingDraft[leftTerm] ?? ""}
                  onChange={(e) =>
                    setMatchingDraft((prev) => ({
                      ...prev,
                      [leftTerm]: e.target.value,
                    }))
                  }
                  className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm text-stone-900"
                >
                  <option value="">-- Choose match --</option>
                  {matchingOptions.right_items.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}

        {quiz.show_explanations_mode === "after_each" &&
          savedForCurrent?.immediate_feedback &&
          !savedForCurrent.is_skipped && (
            <div
              className={`rounded-xl border p-4 space-y-1.5 ${
                savedForCurrent.immediate_feedback.is_correct
                  ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                  : "bg-amber-50 border-amber-300 text-amber-950"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold">
                  {savedForCurrent.immediate_feedback.is_correct ? "Nice work!" : "Needs review"}
                </p>
                {savedForCurrent.immediate_feedback.explanation && (
                  <button
                    type="button"
                    onClick={() =>
                      speakText(savedForCurrent.immediate_feedback?.explanation || "")
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold underline"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Listen to explanation</span>
                  </button>
                )}
              </div>
              <p className="text-sm">{savedForCurrent.immediate_feedback.feedback}</p>
              {savedForCurrent.immediate_feedback.explanation && (
                <p className="text-sm text-stone-800">
                  {savedForCurrent.immediate_feedback.explanation}
                </p>
              )}
            </div>
          )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-200">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={questionIndex === 0}
              onClick={() => setQuestionIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-stone-300 text-sm font-medium text-stone-800 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={savingResponse}
              onClick={() =>
                handleSaveAnswer({
                  skip: true,
                  nextIndex:
                    questionIndex + 1 < quiz.questions.length ? questionIndex + 1 : questionIndex,
                })
              }
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-stone-300 text-sm font-medium text-stone-700 hover:bg-stone-100"
            >
              <SkipForward className="w-4 h-4" aria-hidden="true" />
              <span>Skip Question</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={savingResponse}
              onClick={() => handleSaveAnswer()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-emerald-700 text-emerald-900 text-sm font-semibold hover:bg-emerald-50"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>{savingResponse ? "Saving..." : "Save Answer"}</span>
            </button>

            {questionIndex + 1 < quiz.questions.length ? (
              <button
                type="button"
                disabled={savingResponse}
                onClick={() => handleSaveAnswer({ nextIndex: questionIndex + 1 })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900 text-white text-sm font-semibold hover:bg-stone-800"
              >
                <span>Save & Next</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submittingQuiz}
                onClick={() => onSubmitQuiz()}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-800 text-white text-sm font-semibold hover:bg-emerald-900 disabled:opacity-60"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{submittingQuiz ? "Submitting..." : "Submit Quiz"}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
