import React, { useState } from "react";
import { FolderPlus, Hash, Trash2 } from "lucide-react";

import type {
  NoteFolder,
  NotePreferences,
  NoteTag,
} from "@bloom-notes/api/notesTypes";
import { NotesAccessibilityControls } from "@bloom-notes/components/NotesAccessibilityControls";

interface NotesSidebarProps {
  folders: NoteFolder[];
  tags: NoteTag[];
  activeFolderId: string;
  activeTagId: string;
  preferences: NotePreferences;
  onSelectFolder: (id: string) => void;
  onSelectTag: (id: string) => void;
  onCreateFolder: (name: string) => Promise<void>;
  onDeleteFolder: (id: string) => Promise<void>;
  onCreateTag: (name: string) => Promise<void>;
  onDeleteTag: (id: string) => Promise<void>;
  onUpdatePreferences: (
    patch: Partial<Omit<NotePreferences, "id" | "user_id" | "updated_at">>
  ) => void;
}

export const NotesSidebar: React.FC<NotesSidebarProps> = ({
  folders,
  tags,
  activeFolderId,
  activeTagId,
  preferences,
  onSelectFolder,
  onSelectTag,
  onCreateFolder,
  onDeleteFolder,
  onCreateTag,
  onDeleteTag,
  onUpdatePreferences,
}) => {
  const [folderName, setFolderName] = useState("");
  const [tagName, setTagName] = useState("");

  return (
    <aside className="space-y-4">
      <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-stone-600">
          Folders
        </h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!folderName.trim()) return;
            await onCreateFolder(folderName.trim());
            setFolderName("");
          }}
          className="flex gap-1.5"
        >
          <input
            type="text"
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            placeholder="New folder..."
            className="flex-1 px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs"
          />
          <button
            type="submit"
            aria-label="Add folder"
            disabled={!folderName.trim()}
            className="p-1.5 rounded-lg bg-amber-900 text-white disabled:opacity-45"
          >
            <FolderPlus className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
        <ul className="space-y-1 text-sm">
          <li>
            <button
              type="button"
              onClick={() => onSelectFolder("")}
              className={`w-full text-left px-2.5 py-1.5 rounded-lg ${
                !activeFolderId
                  ? "bg-amber-100 text-amber-950 font-semibold"
                  : "text-stone-700 hover:bg-stone-100"
              }`}
            >
              All Folders
            </button>
          </li>
          {folders.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => onSelectFolder(f.id)}
                className={`flex-1 text-left px-2.5 py-1.5 rounded-lg truncate ${
                  activeFolderId === f.id
                    ? "bg-amber-100 text-amber-950 font-semibold"
                    : "text-stone-700 hover:bg-stone-100"
                }`}
              >
                {f.name}
              </button>
              <button
                type="button"
                aria-label={`Delete folder ${f.name}`}
                onClick={() => void onDeleteFolder(f.id)}
                className="p-1 text-stone-400 hover:text-rose-700"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-stone-600">
          Tags
        </h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!tagName.trim()) return;
            await onCreateTag(tagName.trim());
            setTagName("");
          }}
          className="flex gap-1.5"
        >
          <input
            type="text"
            value={tagName}
            onChange={(e) => setTagName(e.target.value)}
            placeholder="New tag..."
            className="flex-1 px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs"
          />
          <button
            type="submit"
            aria-label="Add tag"
            disabled={!tagName.trim()}
            className="p-1.5 rounded-lg bg-stone-900 text-white disabled:opacity-45"
          >
            <Hash className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
        <div className="flex flex-wrap gap-1.5">
          {tags.map((t) => (
            <span
              key={t.id}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border ${
                activeTagId === t.id
                  ? "bg-amber-200 border-amber-400 text-amber-950 font-semibold"
                  : "bg-stone-50 border-stone-300 text-stone-700"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectTag(activeTagId === t.id ? "" : t.id)}
              >
                #{t.name}
              </button>
              <button
                type="button"
                aria-label={`Delete tag ${t.name}`}
                onClick={() => void onDeleteTag(t.id)}
                className="text-stone-400 hover:text-rose-700"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      </div>

      {!preferences.focus_mode && (
        <NotesAccessibilityControls
          preferences={preferences}
          onUpdate={onUpdatePreferences}
        />
      )}
      {preferences.focus_mode && (
        <button
          type="button"
          onClick={() => onUpdatePreferences({ focus_mode: false })}
          className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-stone-800"
        >
          Show Dyslexia Controls
        </button>
      )}
    </aside>
  );
};
