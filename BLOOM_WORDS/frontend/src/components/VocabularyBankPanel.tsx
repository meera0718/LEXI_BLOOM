import React, { useState } from "react";
import { BookOpen, FolderPlus, Plus, Search, Trash2 } from "lucide-react";

import type { VocabularyCollection, VocabularyEntry } from "@bloom-words/types/words";

interface VocabularyBankPanelProps {
  entries: VocabularyEntry[];
  collections: VocabularyCollection[];
  search: string;
  filterCollectionId: string;
  filterStatus: string;
  difficultOnly: boolean;
  onSearchChange: (value: string) => void;
  onFilterCollectionChange: (id: string) => void;
  onFilterStatusChange: (status: string) => void;
  onDifficultOnlyChange: (value: boolean) => void;
  onOpenEntry: (entry: VocabularyEntry) => void;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onCreateManualEntry: (payload: {
    word: string;
    simple_definition: string;
    category?: string;
    collection_id?: string | null;
  }) => Promise<void>;
  onCreateCollection: (name: string, description?: string) => Promise<void>;
  onDeleteCollection: (collectionId: string) => Promise<void>;
}

export const VocabularyBankPanel: React.FC<VocabularyBankPanelProps> = ({
  entries,
  collections,
  search,
  filterCollectionId,
  filterStatus,
  difficultOnly,
  onSearchChange,
  onFilterCollectionChange,
  onFilterStatusChange,
  onDifficultOnlyChange,
  onOpenEntry,
  onDeleteEntry,
  onCreateManualEntry,
  onCreateCollection,
  onDeleteCollection,
}) => {
  const [newCollectionName, setNewCollectionName] = useState("");
  const [newWord, setNewWord] = useState("");
  const [newDefinition, setNewDefinition] = useState("");
  const [newCategory, setNewCategory] = useState("personal");
  const [submittingWord, setSubmittingWord] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-4">
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search vocabulary bank"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search saved words..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>
            <select
              aria-label="Filter by collection"
              value={filterCollectionId}
              onChange={(e) => onFilterCollectionChange(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
            >
              <option value="">All Collections</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.entry_count})
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by review status"
              value={filterStatus}
              onChange={(e) => onFilterStatusChange(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
            >
              <option value="">All Statuses</option>
              <option value="new">New</option>
              <option value="learning">Learning</option>
              <option value="needs_practice">Needs Practice</option>
              <option value="known">Known</option>
              <option value="mastered">Mastered</option>
            </select>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700">
            <input
              type="checkbox"
              checked={difficultOnly}
              onChange={(e) => onDifficultOnlyChange(e.target.checked)}
              className="accent-violet-700"
            />
            <span>Show only words marked difficult</span>
          </label>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
          {entries.length === 0 ? (
            <p className="text-sm text-stone-600 py-8 text-center">
              No saved vocabulary entries match your filters.
            </p>
          ) : (
            <ul className="divide-y divide-stone-200">
              {entries.map((entry) => (
                <li
                  key={entry.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-stone-900">{entry.word}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-violet-100 text-violet-900 font-semibold">
                        {entry.syllable_breakdown.segmented_display}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 capitalize">
                        {entry.review_status.replace(/_/g, " ")}
                      </span>
                      {entry.is_difficult && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold">
                          Difficult
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-stone-700">{entry.simple_definition}</p>
                    {entry.personal_notes && (
                      <p className="text-xs text-stone-500">Note: {entry.personal_notes}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenEntry(entry)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-bloom-border text-xs font-semibold text-bloom-ink hover:bg-bloom-sand"
                    >
                      <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Details</span>
                    </button>
                    {confirmDeleteId === entry.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteEntry(entry.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800"
                        >
                          Confirm Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 rounded-xl border border-bloom-border text-xs font-semibold text-bloom-ink"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Delete word ${entry.word}`}
                        onClick={() => setConfirmDeleteId(entry.id)}
                        className="p-2 rounded-xl border border-bloom-border text-bloom-ink hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="space-y-5">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newWord.trim() || !newDefinition.trim()) return;
            setSubmittingWord(true);
            try {
              await onCreateManualEntry({
                word: newWord.trim(),
                simple_definition: newDefinition.trim(),
                category: newCategory.trim() || "personal",
                collection_id: filterCollectionId || null,
              });
              setNewWord("");
              setNewDefinition("");
            } finally {
              setSubmittingWord(false);
            }
          }}
          className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3"
        >
          <h3 className="text-sm font-bold text-stone-900">Add Custom Word</h3>
          <input
            type="text"
            value={newWord}
            onChange={(e) => setNewWord(e.target.value)}
            placeholder="Word..."
            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
          />
          <textarea
            rows={2}
            value={newDefinition}
            onChange={(e) => setNewDefinition(e.target.value)}
            placeholder="Simple meaning..."
            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
          />
          <input
            type="text"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="Category (e.g., science)"
            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
          />
          <button
            type="submit"
            disabled={submittingWord || !newWord.trim() || !newDefinition.trim()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-violet-800 text-white text-sm font-semibold hover:bg-violet-900 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Save Custom Word</span>
          </button>
        </form>

        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-stone-900">Collections</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newCollectionName.trim()) return;
              await onCreateCollection(newCollectionName.trim());
              setNewCollectionName("");
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
              placeholder="New collection name..."
              className="flex-1 px-3 py-2 rounded-xl border border-stone-300 text-sm"
            />
            <button
              type="submit"
              aria-label="Create collection"
              disabled={!newCollectionName.trim()}
              className="p-2 rounded-xl bg-stone-900 text-white disabled:opacity-50"
            >
              <FolderPlus className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
          {collections.length === 0 ? (
            <p className="text-xs text-stone-500">No collections created yet.</p>
          ) : (
            <ul className="divide-y divide-stone-200">
              {collections.map((c) => (
                <li key={c.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                  <button
                    type="button"
                    onClick={() => onFilterCollectionChange(c.id)}
                    className="font-medium text-stone-800 hover:underline text-left"
                  >
                    {c.name} ({c.entry_count})
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete collection ${c.name}`}
                    onClick={() => void onDeleteCollection(c.id)}
                    className="text-stone-400 hover:text-rose-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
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
