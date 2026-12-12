import React, { useState } from "react";
import { connectApi, ConnectApiError } from "@connect/api/connectClient";

interface ConnectQuizPanelProps {
  title: string;
  text: string;
  onOpenQuizApp: (quizId?: string) => void;
}

type QuizData = Awaited<ReturnType<typeof connectApi.generateQuiz>>;
type QuizResults = Awaited<ReturnType<typeof connectApi.submitQuizAttempt>>;

export const ConnectQuizPanel: React.FC<ConnectQuizPanelProps> = ({
  title,
  text,
  onOpenQuizApp,
}) => {
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard" | "adaptive">("medium");
  const [questionCount, setQuestionCount] = useState(3);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([
    "multiple_choice",
    "true_false",
    "fill_in_the_blank",
  ]);
  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [results, setResults] = useState<QuizResults | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleType = (t: string) => {
    setSelectedTypes((prev) =>
      prev.includes(t)
        ? prev.length > 1
          ? prev.filter((item) => item !== t)
          : prev
        : [...prev, t]
    );
  };

  const handleGenerate = async () => {
    setBusy(true);
    setError(null);
    setResults(null);
    try {
      const created = await connectApi.generateQuiz({
        source_text: text,
        title: title ? `Quiz: ${title}` : "Webpage Practice Quiz",
        question_count: questionCount,
        question_types: selectedTypes,
        difficulty,
      });
      const attempt = await connectApi.startQuizAttempt(created.id);
      setQuiz(created);
      setAttemptId(attempt.id);
      setAnswers({});
    } catch (err) {
      setError(
        err instanceof ConnectApiError ? err.message : "Failed to generate quiz."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAnswer = async (questionId: string, val: unknown) => {
    setAnswers((prev) => ({ ...prev, [questionId]: val }));
    if (!attemptId) return;
    try {
      await connectApi.saveQuizAnswer(attemptId, questionId, val);
    } catch (err) {
      setError(
        err instanceof ConnectApiError ? err.message : "Failed to save response."
      );
    }
  };

  const handleSubmit = async () => {
    if (!attemptId) return;
    setBusy(true);
    setError(null);
    try {
      const graded = await connectApi.submitQuizAttempt(attemptId);
      setResults(graded);
    } catch (err) {
      setError(
        err instanceof ConnectApiError ? err.message : "Failed to submit quiz."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {error && (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-2.5 text-xs text-red-900">
          {error}
        </div>
      )}

      <div className="rounded-lg border border-bloom-border bg-white p-3 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="connect-quiz-diff" className="block text-[11px] font-semibold">
              Difficulty
            </label>
            <select
              id="connect-quiz-diff"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
              className="w-full rounded border border-bloom-border bg-white px-2 py-1 text-xs"
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
              <option value="adaptive">Adaptive</option>
            </select>
          </div>
          <div>
            <label htmlFor="connect-quiz-count" className="block text-[11px] font-semibold">
              Questions
            </label>
            <select
              id="connect-quiz-count"
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              className="w-full rounded border border-bloom-border bg-white px-2 py-1 text-xs"
            >
              {[1, 2, 3, 5].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-[11px]">
          {[
            { id: "multiple_choice", label: "Multiple Choice" },
            { id: "true_false", label: "True / False" },
            { id: "fill_in_the_blank", label: "Fill Blank" },
            { id: "short_answer", label: "Short Answer" },
          ].map((qt) => (
            <label key={qt.id} className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={selectedTypes.includes(qt.id)}
                onChange={() => toggleType(qt.id)}
              />
              {qt.label}
            </label>
          ))}
        </div>

        <button
          type="button"
          disabled={busy || !text.trim()}
          onClick={() => void handleGenerate()}
          className="rounded-lg bg-bloom-teal px-3 py-1.5 text-xs font-semibold text-white hover:bg-bloom-teal-dark disabled:opacity-50"
        >
          {busy ? "Generating Quiz..." : "Generate Practice Quiz"}
        </button>
      </div>

      {quiz && !results && (
        <div className="space-y-2.5">
          {quiz.questions.map((q, idx) => {
            const options = Array.isArray(q.answer_options)
              ? (q.answer_options as string[])
              : [];
            return (
              <div
                key={q.id}
                className="rounded-lg border border-bloom-border bg-white p-3 space-y-2"
              >
                <p className="text-xs font-bold">
                  {idx + 1}. {q.question_text}
                </p>
                {options.length > 0 ? (
                  <div className="space-y-1">
                    {options.map((opt) => (
                      <label
                        key={String(opt)}
                        className="flex items-center gap-2 text-xs cursor-pointer"
                      >
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          checked={answers[q.id] === opt}
                          onChange={() => void handleSaveAnswer(q.id, opt)}
                        />
                        {String(opt)}
                      </label>
                    ))}
                  </div>
                ) : (
                  <input
                    type="text"
                    value={String(answers[q.id] ?? "")}
                    onChange={(e) => void handleSaveAnswer(q.id, e.target.value)}
                    placeholder="Type your answer..."
                    className="w-full rounded border border-bloom-border px-2.5 py-1.5 text-xs"
                  />
                )}
              </div>
            );
          })}

          <div className="flex items-center justify-between">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSubmit()}
              className="rounded-lg bg-bloom-teal px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-bloom-teal-dark"
            >
              Submit Answers
            </button>
            <button
              type="button"
              onClick={() => onOpenQuizApp(quiz.id)}
              className="text-xs font-semibold text-bloom-teal underline"
            >
              Open in BLOOM QUIZ
            </button>
          </div>
        </div>
      )}

      {results && (
        <div className="rounded-lg border border-bloom-teal bg-bloom-teal-soft p-3 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-bloom-teal-dark">
              Score: {Math.round(results.attempt.percentage)}% ({results.attempt.correct_count} correct)
            </p>
            <button
              type="button"
              onClick={() => onOpenQuizApp(quiz?.id)}
              className="text-xs font-semibold text-bloom-teal-dark underline"
            >
              Open Full Results
            </button>
          </div>
          {results.items.map((item) => (
            <div key={item.question_id} className="rounded bg-white p-2 text-xs space-y-0.5">
              <p className="font-semibold">
                {item.is_correct ? "Correct" : "Needs review"} · {item.question_text}
              </p>
              <p className="text-bloom-muted">{item.explanation}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
