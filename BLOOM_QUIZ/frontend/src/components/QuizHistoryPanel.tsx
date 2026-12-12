import React from "react";
import { PlayCircle, Trophy } from "lucide-react";

import type { QuizHistoryResponse } from "@bloom-quiz/types/quiz";

interface QuizHistoryPanelProps {
  history: QuizHistoryResponse | null;
  onResumeAttempt: (attemptId: string, quizId: string) => void;
  onViewResults: (attemptId: string) => void;
}

export const QuizHistoryPanel: React.FC<QuizHistoryPanelProps> = ({
  history,
  onResumeAttempt,
  onViewResults,
}) => {
  if (!history || history.attempts.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center">
        <p className="text-base font-semibold text-stone-800">No quiz attempts recorded yet</p>
        <p className="text-sm text-stone-600 mt-1">
          Start a quiz to track your attempts, scores, and revision progress over time.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-stone-200 p-4">
          <p className="text-xs uppercase font-semibold text-stone-500">Completed Attempts</p>
          <p className="text-2xl font-bold text-stone-900 mt-1">{history.completed_attempts}</p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-4">
          <p className="text-xs uppercase font-semibold text-stone-500">Average Score</p>
          <p className="text-2xl font-bold text-stone-900 mt-1">
            {history.average_percentage.toFixed(1)}%
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-4">
          <p className="text-xs uppercase font-semibold text-stone-500">Total Attempts</p>
          <p className="text-2xl font-bold text-emerald-800 mt-1">{history.total_attempts}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase text-stone-600">
            <tr>
              <th className="px-4 py-3">Quiz</th>
              <th className="px-4 py-3">Difficulty</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Score</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {history.attempts.map((a) => (
              <tr key={a.attempt_id}>
                <td className="px-4 py-3 font-semibold text-stone-900">{a.quiz_title}</td>
                <td className="px-4 py-3 capitalize text-stone-700">{a.difficulty}</td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                      a.status === "completed"
                        ? "bg-emerald-100 text-emerald-900"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {a.status === "completed" ? "Completed" : "In Progress"}
                  </span>
                </td>
                <td className="px-4 py-3 font-medium text-stone-800">
                  {a.status === "completed"
                    ? `${a.percentage.toFixed(1)}% (${a.score}/${a.total_questions})`
                    : "In progress"}
                </td>
                <td className="px-4 py-3 text-right">
                  {a.status === "completed" ? (
                    <button
                      type="button"
                      onClick={() => onViewResults(a.attempt_id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline"
                    >
                      <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Review Results</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onResumeAttempt(a.attempt_id, a.quiz_id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 hover:underline"
                    >
                      <PlayCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Resume</span>
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
