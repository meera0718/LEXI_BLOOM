import React from "react";
import {
  BookCheck,
  Clock,
  Play,
  Plus,
  Search,
  Trash2,
  Trophy,
} from "lucide-react";

import type { QuizHistoryResponse, QuizSummaryItem } from "@bloom-quiz/types/quiz";

interface QuizDashboardProps {
  quizzes: QuizSummaryItem[];
  history: QuizHistoryResponse | null;
  search: string;
  difficultyFilter: string;
  statusFilter: string;
  loading: boolean;
  onSearchChange: (value: string) => void;
  onDifficultyFilterChange: (value: string) => void;
  onStatusFilterChange: (value: string) => void;
  onCreateNew: () => void;
  onStartQuiz: (quizId: string) => void;
  onDeleteQuiz: (quizId: string) => void;
  onOpenHistoryTab: () => void;
}

export const QuizDashboard: React.FC<QuizDashboardProps> = ({
  quizzes,
  history,
  search,
  difficultyFilter,
  statusFilter,
  loading,
  onSearchChange,
  onDifficultyFilterChange,
  onStatusFilterChange,
  onCreateNew,
  onStartQuiz,
  onDeleteQuiz,
  onOpenHistoryTab,
}) => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-stone-500 font-semibold">
            <BookCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <span>Total Quizzes</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900">{quizzes.length}</p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-stone-500 font-semibold">
            <Trophy className="w-4 h-4 text-amber-600" aria-hidden="true" />
            <span>Average Score</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900">
            {history ? `${history.average_percentage.toFixed(1)}%` : "0.0%"}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-stone-500 font-semibold">
            <Clock className="w-4 h-4 text-sky-700" aria-hidden="true" />
            <span>Completed / Total</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900">
            {history ? `${history.completed_attempts} / ${history.total_attempts}` : "0 / 0"}
          </p>
        </div>
        <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-4 flex flex-col justify-between">
          <p className="text-sm font-medium text-emerald-950">
            Build an adaptive or targeted revision quiz from your study content.
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="mt-3 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-800 text-white text-sm font-semibold hover:bg-emerald-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Create New Quiz</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search quizzes"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search saved quizzes by title..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-300 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by difficulty"
              value={difficultyFilter}
              onChange={(e) => onDifficultyFilterChange(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white text-stone-800"
            >
              <option value="">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
              <option value="adaptive">Adaptive</option>
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white text-stone-800"
            >
              <option value="">All Statuses</option>
              <option value="ready">Ready</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
            <button
              type="button"
              onClick={onOpenHistoryTab}
              className="px-3 py-2 rounded-xl border border-stone-300 text-sm font-medium text-stone-800 hover:bg-stone-100"
            >
              View Attempt History
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-stone-600 py-8 text-center">Loading your quizzes...</p>
        ) : quizzes.length === 0 ? (
          <div className="py-10 text-center space-y-3 border border-dashed border-stone-300 rounded-xl bg-stone-50">
            <p className="text-base font-semibold text-stone-800">
              No quizzes match your current view yet
            </p>
            <p className="text-sm text-stone-600 max-w-md mx-auto">
              Generate a grounded quiz from BLOOM READER documents, BLOOM SIMPLIFY passages, or your own notes.
            </p>
            <button
              type="button"
              onClick={onCreateNew}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-800 text-white text-sm font-semibold hover:bg-emerald-900"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Create First Quiz</span>
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-stone-200">
            {quizzes.map((q) => (
              <li
                key={q.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-stone-900">{q.title}</h3>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-900 uppercase">
                      {q.difficulty}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-stone-100 text-stone-700">
                      {q.question_count} questions
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-900 capitalize">
                      {q.status}
                    </span>
                  </div>
                  <p className="text-xs text-stone-600">
                    Source: {q.source_type.replace("_", " ")} · Created{" "}
                    {new Date(q.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onStartQuiz(q.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-800 text-white text-sm font-semibold hover:bg-emerald-900"
                  >
                    <Play className="w-4 h-4" aria-hidden="true" />
                    <span>Take Quiz</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete quiz ${q.title}`}
                    onClick={() => onDeleteQuiz(q.id)}
                    className="p-2 rounded-xl border border-stone-300 text-stone-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
