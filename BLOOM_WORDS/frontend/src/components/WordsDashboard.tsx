import React, { useState } from "react";
import { BookMarked, Layers, RotateCcw, Search, Sparkles } from "lucide-react";

import type { VocabularyEntry, VocabularyStatistics } from "@bloom-words/types/words";

interface WordsDashboardProps {
  stats: VocabularyStatistics | null;
  recentEntries: VocabularyEntry[];
  dueEntries: VocabularyEntry[];
  loading: boolean;
  exploring: boolean;
  onQuickExplore: (word: string, contextSentence?: string) => Promise<void>;
  onOpenEntry: (entry: VocabularyEntry) => void;
  onStartFlashcards: (opts?: { onlyDue?: boolean }) => void;
  onOpenBank: () => void;
}

export const WordsDashboard: React.FC<WordsDashboardProps> = ({
  stats,
  recentEntries,
  dueEntries,
  loading,
  exploring,
  onQuickExplore,
  onOpenEntry,
  onStartFlashcards,
  onOpenBank,
}) => {
  const [quickWord, setQuickWord] = useState("");
  const [quickContext, setQuickContext] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickWord.trim()) return;
    await onQuickExplore(quickWord.trim(), quickContext.trim() || undefined);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs uppercase font-semibold text-stone-500">
            <BookMarked className="w-4 h-4 text-violet-700" aria-hidden="true" />
            <span>Saved Words</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900">
            {stats?.total_saved ?? 0}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs uppercase font-semibold text-stone-500">
            <RotateCcw className="w-4 h-4 text-amber-600" aria-hidden="true" />
            <span>Due for Review</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900">
            {stats?.due_for_review_count ?? dueEntries.length}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs uppercase font-semibold text-stone-500">
            <Layers className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <span>Known / Mastered</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900">
            {(stats?.known_count ?? 0) + (stats?.mastered_count ?? 0)}
          </p>
        </div>
        <div className="bg-violet-50 rounded-2xl border border-violet-200 p-4 flex flex-col justify-between">
          <p className="text-xs font-semibold text-violet-950">
            Review Accuracy:{" "}
            {stats ? `${stats.accuracy_percentage.toFixed(1)}%` : "0.0%"} ({stats?.total_reviews_completed ?? 0} reviews)
          </p>
          <button
            type="button"
            onClick={() => onStartFlashcards({ onlyDue: dueEntries.length > 0 })}
            className="mt-3 px-4 py-2 rounded-xl bg-violet-800 text-white text-sm font-semibold hover:bg-violet-900"
          >
            {dueEntries.length > 0 ? "Practice Due Flashcards" : "Open Flashcards"}
          </button>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-3"
      >
        <h2 className="text-lg font-bold text-stone-900">Explore Any Word or Phrase</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-stone-700">Word or Phrase</span>
            <div className="relative">
              <Search
                className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={quickWord}
                onChange={(e) => setQuickWord(e.target.value)}
                placeholder="e.g., photosynthesis"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-stone-300 text-sm text-stone-900"
              />
            </div>
          </label>
          <label className="block space-y-1 md:col-span-2">
            <span className="text-xs font-semibold text-stone-700">
              Context Sentence (optional — preserved verbatim)
            </span>
            <input
              type="text"
              value={quickContext}
              onChange={(e) => setQuickContext(e.target.value)}
              placeholder="Paste the sentence where you saw this word..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm text-stone-900"
            />
          </label>
        </div>
        <button
          type="submit"
          disabled={exploring || !quickWord.trim()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-800 text-white text-sm font-semibold hover:bg-violet-900 disabled:opacity-60"
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          <span>{exploring ? "Analyzing Word & Syllables..." : "Explore Word"}</span>
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-stone-900">Recently Explored Words</h3>
            <button
              type="button"
              onClick={onOpenBank}
              className="text-xs font-semibold text-violet-800 hover:underline"
            >
              Open Full Bank
            </button>
          </div>
          {loading ? (
            <p className="text-sm text-stone-600 py-4">Loading vocabulary...</p>
          ) : recentEntries.length === 0 ? (
            <p className="text-sm text-stone-600 py-4">
              No explored words yet. Search a word above or select one while reading in BLOOM READER.
            </p>
          ) : (
            <ul className="divide-y divide-stone-200">
              {recentEntries.slice(0, 6).map((entry) => (
                <li key={entry.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-stone-900">
                      {entry.word}{" "}
                      <span className="text-xs font-normal text-stone-500">
                        ({entry.part_of_speech})
                      </span>
                    </p>
                    <p className="text-xs text-stone-600 line-clamp-1">{entry.simple_definition}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenEntry(entry)}
                    className="px-3 py-1.5 rounded-xl border border-stone-300 text-xs font-semibold text-stone-800 hover:bg-stone-100"
                  >
                    Open
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-stone-900">Words Ready to Revisit</h3>
            <button
              type="button"
              onClick={() => onStartFlashcards({ onlyDue: true })}
              className="text-xs font-semibold text-violet-800 hover:underline"
            >
              Review in Flashcards
            </button>
          </div>
          {dueEntries.length === 0 ? (
            <p className="text-sm text-stone-600 py-4">
              All saved vocabulary words are up to date for now.
            </p>
          ) : (
            <ul className="divide-y divide-stone-200">
              {dueEntries.slice(0, 6).map((entry) => (
                <li key={entry.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-stone-900">{entry.word}</p>
                    <p className="text-xs text-stone-600">
                      {entry.syllable_breakdown.segmented_display} · Status:{" "}
                      {entry.review_status.replace(/_/g, " ")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenEntry(entry)}
                    className="px-3 py-1.5 rounded-xl border border-stone-300 text-xs font-semibold text-stone-800 hover:bg-stone-100"
                  >
                    Study
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
