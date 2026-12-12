import React, { useState } from "react";
import {
  Archive,
  Copy,
  Pin,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";

import type {
  NoteFolder,
  NoteSummary,
  NoteTag,
  NoteTemplateType,
} from "@bloom-notes/api/notesTypes";
import { NOTE_TEMPLATES } from "@bloom-notes/templates/noteTemplates";

interface NotesDashboardProps {
  notes: NoteSummary[];
  folders: NoteFolder[];
  tags: NoteTag[];
  search: string;
  folderFilter: string;
  tagFilter: string;
  sourceFilter: string;
  pinnedOnly: boolean;
  favouriteOnly: boolean;
  showArchived: boolean;
  sortBy: "updated_at" | "created_at" | "title";
  loading: boolean;
  onSearchChange: (v: string) => void;
  onFolderFilterChange: (v: string) => void;
  onTagFilterChange: (v: string) => void;
  onSourceFilterChange: (v: string) => void;
  onPinnedOnlyChange: (v: boolean) => void;
  onFavouriteOnlyChange: (v: boolean) => void;
  onShowArchivedChange: (v: boolean) => void;
  onSortByChange: (v: "updated_at" | "created_at" | "title") => void;
  onCreateNote: (title: string, template: NoteTemplateType) => Promise<void>;
  onOpenNote: (noteId: string) => void;
  onPinNote: (noteId: string) => Promise<void>;
  onFavouriteNote: (noteId: string) => Promise<void>;
  onDuplicateNote: (noteId: string) => Promise<void>;
  onArchiveNote: (noteId: string) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
}

export const NotesDashboard: React.FC<NotesDashboardProps> = ({
  notes,
  folders,
  tags,
  search,
  folderFilter,
  tagFilter,
  sourceFilter,
  pinnedOnly,
  favouriteOnly,
  showArchived,
  sortBy,
  loading,
  onSearchChange,
  onFolderFilterChange,
  onTagFilterChange,
  onSourceFilterChange,
  onPinnedOnlyChange,
  onFavouriteOnlyChange,
  onShowArchivedChange,
  onSortByChange,
  onCreateNote,
  onOpenNote,
  onPinNote,
  onFavouriteNote,
  onDuplicateNote,
  onArchiveNote,
  onDeleteNote,
}) => {
  const [newTitle, setNewTitle] = useState("");
  const [newTemplate, setNewTemplate] = useState<NoteTemplateType>("general");
  const [creating, setCreating] = useState(false);

  return (
    <div className="space-y-5">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const title = newTitle.trim() || "Untitled Study Note";
          setCreating(true);
          try {
            await onCreateNote(title, newTemplate);
            setNewTitle("");
          } finally {
            setCreating(false);
          }
        }}
        className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
      >
        <label className="flex-1 space-y-1">
          <span className="text-xs font-semibold text-stone-700">New Note Title</span>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="e.g., Cell Respiration Lecture..."
            className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
          />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-semibold text-stone-700">Template</span>
          <select
            aria-label="New note template"
            value={newTemplate}
            onChange={(e) => setNewTemplate(e.target.value as NoteTemplateType)}
            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
          >
            {NOTE_TEMPLATES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={creating}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-900 text-white text-sm font-semibold hover:bg-amber-950 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{creating ? "Creating..." : "Create New Note"}</span>
        </button>
      </form>

      <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search notes"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search notes by title or content..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-300 text-sm"
            />
          </div>
          <select
            aria-label="Filter by folder"
            value={folderFilter}
            onChange={(e) => onFolderFilterChange(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
          >
            <option value="">All Folders</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by tag"
            value={tagFilter}
            onChange={(e) => onTagFilterChange(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
          >
            <option value="">All Tags</option>
            {tags.map((t) => (
              <option key={t.id} value={t.id}>
                #{t.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by source"
            value={sourceFilter}
            onChange={(e) => onSourceFilterChange(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
          >
            <option value="">All Sources</option>
            <option value="reader_document">Reader Document</option>
            <option value="simplify_result">Simplify Result</option>
            <option value="manual">Manual</option>
          </select>
          <select
            aria-label="Sort notes"
            value={sortBy}
            onChange={(e) =>
              onSortByChange(e.target.value as "updated_at" | "created_at" | "title")
            }
            className="px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
          >
            <option value="updated_at">Recently Edited</option>
            <option value="created_at">Newest Created</option>
            <option value="title">Title (A-Z)</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-3 text-xs font-semibold text-stone-700">
          <label className="inline-flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={pinnedOnly}
              onChange={(e) => onPinnedOnlyChange(e.target.checked)}
              className="accent-amber-800"
            />
            <span>Pinned only</span>
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={favouriteOnly}
              onChange={(e) => onFavouriteOnlyChange(e.target.checked)}
              className="accent-amber-800"
            />
            <span>Favourites only</span>
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => onShowArchivedChange(e.target.checked)}
              className="accent-amber-800"
            />
            <span>Show archived</span>
          </label>
        </div>

        {loading ? (
          <p className="text-sm text-stone-600 py-8 text-center">Loading your notes...</p>
        ) : notes.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-stone-300 rounded-xl bg-stone-50">
            <p className="text-base font-semibold text-stone-800">No notes found</p>
            <p className="text-sm text-stone-600 mt-1">
              Create a template note above or generate structured notes from your documents.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-stone-200">
            {notes.map((n) => (
              <li
                key={n.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenNote(n.id)}
                      className="text-base font-bold text-stone-900 hover:text-amber-900 hover:underline text-left"
                    >
                      {n.title}
                    </button>
                    <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 text-xs font-medium capitalize">
                      {n.template_type.replace(/_/g, " ")}
                    </span>
                    {n.tags.map((t) => (
                      <span
                        key={t.id}
                        className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs"
                      >
                        #{t.name}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-stone-500">
                    Updated {new Date(n.updated_at).toLocaleString()} · v{n.version}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Pin ${n.title}`}
                    onClick={() => void onPinNote(n.id)}
                    className={`p-2 rounded-lg border text-xs ${
                      n.is_pinned
                        ? "bg-amber-100 border-amber-400 text-amber-950"
                        : "border-stone-200 text-stone-600"
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Favourite ${n.title}`}
                    onClick={() => void onFavouriteNote(n.id)}
                    className={`p-2 rounded-lg border text-xs ${
                      n.is_favourite
                        ? "bg-yellow-100 border-yellow-400 text-yellow-900"
                        : "border-stone-200 text-stone-600"
                    }`}
                  >
                    <Star className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Duplicate ${n.title}`}
                    onClick={() => void onDuplicateNote(n.id)}
                    className="p-2 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Archive ${n.title}`}
                    onClick={() => void onArchiveNote(n.id)}
                    className="p-2 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100"
                  >
                    <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${n.title}`}
                    onClick={() => void onDeleteNote(n.id)}
                    className="p-2 rounded-lg border border-stone-200 text-stone-600 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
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
