import React, { useEffect, useRef, useState } from "react";
import { Award, BookOpen, Network, RotateCcw, Volume2 } from "lucide-react";

import type { QuizAttemptResults } from "@bloom-quiz/types/quiz";
import { WebSpeechSynthesisAdapter } from "@bloom-voice/speech_engine/webSpeechAdapter";

interface QuizResultsViewProps {
  results: QuizAttemptResults;
  onRetakeQuiz: (quizId: string) => void;
  onBackToDashboard: () => void;
  onExploreWordInWords: (word: string, contextSentence: string, quizId: string) => void;
  onVisualizeRevisionTopics: (summaryText: string, title: string) => void;
}

export const QuizResultsView: React.FC<QuizResultsViewProps> = ({
  results,
  onRetakeQuiz,
  onBackToDashboard,
  onExploreWordInWords,
  onVisualizeRevisionTopics,
}) => {
  const speechAdapterRef = useRef<WebSpeechSynthesisAdapter>(new WebSpeechSynthesisAdapter());
  const [selectedWord, setSelectedWord] = useState("");
  const [selectedContext, setSelectedContext] = useState("");

  useEffect(() => {
    return () => {
      speechAdapterRef.current.cancel();
    };
  }, []);

  const speakExplanation = (text: string) => {
    if (!speechAdapterRef.current.isSupported()) return;
    speechAdapterRef.current.speakSentence({
      text,
      rate: 0.92,
      pitch: 1.0,
      volume: 1.0,
      onEnd: () => undefined,
      onError: () => undefined,
    });
  };

  const revisionSummary = results.areas_for_revision.length
    ? results.areas_for_revision.join("\n")
    : results.question_results.map((q) => `${q.question_text} — ${q.explanation}`).join("\n");

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold uppercase tracking-wider">
            <Award className="w-4 h-4" aria-hidden="true" />
            <span>Quiz Completed</span>
          </div>
          <h2 className="text-2xl font-bold text-stone-900">{results.quiz_title}</h2>
          <p className="text-sm text-stone-600">
            Score: <strong>{results.percentage.toFixed(1)}%</strong> ({results.correct_count}{" "}
            correct, {results.incorrect_count} incorrect, {results.skipped_count} skipped
            {results.duration_seconds !== null ? ` · Time: ${results.duration_seconds}s` : ""})
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              onVisualizeRevisionTopics(revisionSummary, `${results.quiz_title} Revision Map`)
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-300 bg-sky-50 text-sky-900 text-sm font-semibold hover:bg-sky-100"
          >
            <Network className="w-4 h-4" aria-hidden="true" />
            <span>Visualize Revision Topics</span>
          </button>
          <button
            type="button"
            onClick={() => onRetakeQuiz(results.quiz_id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 text-sm font-semibold text-stone-800 hover:bg-stone-100"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Retake Quiz</span>
          </button>
          <button
            type="button"
            onClick={onBackToDashboard}
            className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-sm font-semibold hover:bg-emerald-900"
          >
            Back to Dashboard
          </button>
        </div>
      </div>

      {results.areas_for_revision.length > 0 && (
        <div className="bg-amber-50 rounded-2xl border border-amber-300 p-4 space-y-2">
          <h3 className="text-sm font-bold text-amber-950">Areas Requiring Revision</h3>
          <ul className="list-disc pl-5 text-sm text-amber-900 space-y-1">
            {results.areas_for_revision.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
        <label className="flex-1 space-y-1">
          <span className="text-xs font-semibold text-stone-700">
            Explore an unfamiliar word from this quiz in BLOOM WORDS
          </span>
          <input
            type="text"
            value={selectedWord}
            onChange={(e) => setSelectedWord(e.target.value)}
            placeholder="Type or pick a word below..."
            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
          />
        </label>
        <button
          type="button"
          disabled={!selectedWord.trim()}
          onClick={() =>
            onExploreWordInWords(
              selectedWord.trim(),
              selectedContext || results.question_results[0]?.question_text || "",
              results.quiz_id
            )
          }
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-violet-700 text-white text-sm font-semibold hover:bg-violet-800 disabled:opacity-50"
        >
          <BookOpen className="w-4 h-4" aria-hidden="true" />
          <span>Explore Word</span>
        </button>
      </div>

      <div className="space-y-3">
        {results.question_results.map((q, idx) => (
          <div
            key={q.question_id}
            className={`rounded-2xl border p-5 space-y-2 ${
              q.is_correct
                ? "bg-emerald-50/40 border-emerald-200"
                : "bg-rose-50/40 border-rose-200"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase text-stone-600">
                Q{idx + 1} · {q.question_type.replace(/_/g, " ")} ·{" "}
                {q.is_skipped ? "Skipped" : q.is_correct ? "Correct" : "Incorrect"}
              </span>
              <button
                type="button"
                onClick={() => speakExplanation(`${q.feedback || ""} ${q.explanation}`)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-stone-800 hover:underline"
              >
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Listen to Feedback</span>
              </button>
            </div>
            <p className="text-base font-bold text-stone-900">{q.question_text}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
              <p>
                <span className="font-semibold text-stone-700">Your answer: </span>
                <span className="text-stone-900">
                  {q.is_skipped ? "(Skipped)" : JSON.stringify(q.user_answer)}
                </span>
              </p>
              <p>
                <span className="font-semibold text-stone-700">Correct answer: </span>
                <span className="text-emerald-900 font-semibold">
                  {typeof q.correct_answer === "string"
                    ? q.correct_answer
                    : JSON.stringify(q.correct_answer)}
                </span>
              </p>
            </div>
            {q.feedback && (
              <p className="text-sm text-stone-800">
                <span className="font-semibold">Feedback: </span>
                {q.feedback}
              </p>
            )}
            <p className="text-sm text-stone-700">
              <span className="font-semibold">Explanation: </span>
              {q.explanation}
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedContext(q.question_text);
                if (!selectedWord.trim()) {
                  const firstLongWord =
                    q.question_text
                      .split(/\s+/)
                      .find((w) => w.replace(/[^a-zA-Z]/g, "").length >= 6) || "";
                  setSelectedWord(firstLongWord.replace(/[^a-zA-Z]/g, ""));
                }
              }}
              className="text-xs font-semibold text-violet-800 hover:underline"
            >
              Use this sentence as context for BLOOM WORDS
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
