import React, { useEffect, useRef, useState } from "react";
import Highlight from "@tiptap/extension-highlight";
import { TableKit } from "@tiptap/extension-table";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  BookMarked,
  CheckCircle2,
  CheckSquare,
  Layers,
  MessageSquarePlus,
  Network,
  RefreshCw,
  Save,
  Sparkles,
} from "lucide-react";

import type {
  Note,
  NoteFolder,
  NotePreferences,
  NoteTag,
  NoteTemplateType,
} from "@bloom-notes/api/notesTypes";
import { NotesToolbar } from "@bloom-notes/components/NotesToolbar";
import { NOTE_TEMPLATES } from "@bloom-notes/templates/noteTemplates";
import { WebSpeechSynthesisAdapter } from "@bloom-voice/speech_engine/webSpeechAdapter";

export type AutosaveState =
  | "saved"
  | "dirty"
  | "saving"
  | "conflict"
  | "error";

interface NotesEditorProps {
  note: Note;
  folders: NoteFolder[];
  allTags: NoteTag[];
  preferences: NotePreferences;
  saveState: AutosaveState;
  saveError: string | null;
  onSaveNote: (
    noteId: string,
    patch: {
      title: string;
      content: string;
      template_type: NoteTemplateType;
      folder_id?: string | null;
      clear_folder?: boolean;
      tag_ids?: string[];
      expected_version?: number;
    }
  ) => Promise<void>;
  onRefreshConflict: (noteId: string) => Promise<void>;
  onAnnotateSelection: (selectedText: string) => void;
  onSimplifySelection: (text: string) => void;
  onQuizSelection: (text: string, title: string) => void;
  onVisualizeSelection: (text: string, title: string) => void;
  onExploreWord: (word: string, contextSentence: string) => void;
  onSendToLens: (note: Note) => void;
}

const THEME_CLASSES: Record<string, string> = {
  warm_cream: "bg-[#FDF8EE] text-[#1F2937] border-amber-200",
  soft_mint: "bg-[#ECFDF5] text-[#064E3B] border-emerald-200",
  high_contrast: "bg-white text-black border-stone-900",
};

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

function getSpeechRecognitionCtor(): (new () => BrowserSpeechRecognition) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export const NotesEditor: React.FC<NotesEditorProps> = ({
  note,
  folders,
  allTags,
  preferences,
  saveState,
  saveError,
  onSaveNote,
  onRefreshConflict,
  onAnnotateSelection,
  onSimplifySelection,
  onQuizSelection,
  onVisualizeSelection,
  onExploreWord,
  onSendToLens,
}) => {
  const speechAdapterRef = useRef<WebSpeechSynthesisAdapter>(
    new WebSpeechSynthesisAdapter()
  );
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const dirtyVersionRef = useRef<number>(note.version);

  const [title, setTitle] = useState(note.title);
  const [templateType, setTemplateType] = useState<NoteTemplateType>(note.template_type);
  const [folderId, setFolderId] = useState<string>(note.folder_id || "");
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(
    note.tags.map((t) => t.id)
  );
  const [selectedText, setSelectedText] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [dictating, setDictating] = useState(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);

  const dictationSupported =
    typeof window !== "undefined" && Boolean(getSpeechRecognitionCtor());

  const editor = useEditor({
    extensions: [
      StarterKit,
      Highlight,
      TaskList,
      TaskItem.configure({ nested: true }),
      TableKit.configure({ table: { resizable: false } }),
    ],
    content: note.content || "<p></p>",
    editorProps: {
      attributes: {
        class:
          "prose prose-stone max-w-none focus:outline-none min-h-[280px] p-4 rounded-xl",
        "aria-label": "Note rich text editor",
      },
    },
    onSelectionUpdate: ({ editor: ed }) => {
      const { from, to } = ed.state.selection;
      const text = ed.state.doc.textBetween(from, to, " ").trim();
      setSelectedText(text);
    },
    onUpdate: ({ editor: ed }) => {
      scheduleAutosave(title, ed.getHTML(), templateType, folderId, selectedTagIds);
    },
  });

  useEffect(() => {
    setTitle(note.title);
    setTemplateType(note.template_type);
    setFolderId(note.folder_id || "");
    setSelectedTagIds(note.tags.map((t) => t.id));
    dirtyVersionRef.current = note.version;
    if (editor && editor.getHTML() !== (note.content || "<p></p>")) {
      editor.commands.setContent(note.content || "<p></p>", { emitUpdate: false });
    }
  }, [note.id, note.version]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
      speechAdapterRef.current.cancel();
      recognitionRef.current?.stop();
    };
  }, []);

  const scheduleAutosave = (
    nextTitle: string,
    nextHtml: string,
    nextTemplate: NoteTemplateType,
    nextFolderId: string,
    nextTags: string[]
  ) => {
    if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = window.setTimeout(() => {
      if (!nextTitle.trim()) return;
      void onSaveNote(note.id, {
        title: nextTitle.trim(),
        content: nextHtml,
        template_type: nextTemplate,
        folder_id: nextFolderId || null,
        clear_folder: !nextFolderId,
        tag_ids: nextTags,
        expected_version: dirtyVersionRef.current,
      });
    }, 900);
  };

  const handleManualSave = () => {
    if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
    const html = editor ? editor.getHTML() : note.content;
    void onSaveNote(note.id, {
      title: title.trim() || note.title,
      content: html,
      template_type: templateType,
      folder_id: folderId || null,
      clear_folder: !folderId,
      tag_ids: selectedTagIds,
      expected_version: dirtyVersionRef.current,
    });
  };

  const handleReadAloud = () => {
    const adapter = speechAdapterRef.current;
    if (!adapter.isSupported()) {
      setSpeechNotice("Browser speech synthesis is unsupported in this environment.");
      return;
    }
    const textToRead = selectedText || (editor ? editor.getText() : "");
    if (!textToRead.trim()) {
      setSpeechNotice("Add note text before reading aloud.");
      return;
    }
    setSpeechNotice(null);
    setSpeaking(true);
    adapter.speakSentence({
      text: textToRead,
      rate: 0.92,
      pitch: 1.0,
      volume: 1.0,
      onEnd: () => setSpeaking(false),
      onError: (msg) => {
        setSpeaking(false);
        setSpeechNotice(msg);
      },
    });
  };

  const handleToggleDictation = () => {
    if (dictating && recognitionRef.current) {
      recognitionRef.current.stop();
      setDictating(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechNotice(
        "Speech recognition dictation is not supported by this browser. You can still type or paste notes directly."
      );
      return;
    }
    setSpeechNotice(null);
    const rec = new Ctor();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = "en-US";
    rec.onresult = (event) => {
      const last = event.results[event.results.length - 1];
      const transcript = last?.[0]?.transcript?.trim();
      if (transcript && editor) {
        editor.chain().focus().insertContent(` ${transcript}`).run();
      }
    };
    rec.onerror = (ev) => {
      setDictating(false);
      setSpeechNotice(`Dictation interrupted: ${ev.error || "microphone error"}`);
    };
    rec.onend = () => setDictating(false);
    recognitionRef.current = rec;
    setDictating(true);
    rec.start();
  };

  const currentPlain = selectedText || (editor ? editor.getText() : "");
  const themeClass = THEME_CLASSES[preferences.theme] || THEME_CLASSES.warm_cream;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="text"
            aria-label="Note title"
            value={title}
            onChange={(e) => {
              const v = e.target.value;
              setTitle(v);
              scheduleAutosave(
                v,
                editor ? editor.getHTML() : note.content,
                templateType,
                folderId,
                selectedTagIds
              );
            }}
            className="text-xl font-bold text-stone-900 bg-transparent border-b border-transparent focus:border-amber-600 focus:outline-none flex-1 pb-1"
          />

          <div className="flex flex-wrap items-center gap-2">
            <span
              data-testid="notes-save-status"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                saveState === "saved"
                  ? "bg-emerald-100 text-emerald-900"
                  : saveState === "saving"
                    ? "bg-sky-100 text-sky-900"
                    : saveState === "conflict" || saveState === "error"
                      ? "bg-rose-100 text-rose-900"
                      : "bg-amber-100 text-amber-900"
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {saveState === "saved"
                  ? `Saved (v${note.version})`
                  : saveState === "saving"
                    ? "Saving..."
                    : saveState === "conflict"
                      ? "Version conflict"
                      : saveState === "error"
                        ? "Save failed"
                        : "Unsaved changes"}
              </span>
            </span>

            {saveState === "conflict" ? (
              <button
                type="button"
                onClick={() => void onRefreshConflict(note.id)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-700 text-white text-xs font-semibold"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Load Latest Version</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleManualSave}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-900 text-white text-xs font-semibold hover:bg-amber-950"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{saveState === "error" ? "Retry Save" : "Save"}</span>
              </button>
            )}
          </div>
        </div>

        {saveError && (
          <p role="alert" className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            {saveError}
          </p>
        )}

        <div className="flex flex-wrap gap-3 text-xs">
          <label className="flex items-center gap-1.5 text-stone-700 font-medium">
            <span>Template</span>
            <select
              aria-label="Note template"
              value={templateType}
              onChange={(e) => {
                const nextT = e.target.value as NoteTemplateType;
                setTemplateType(nextT);
                const tpl = NOTE_TEMPLATES.find((t) => t.id === nextT);
                if (
                  tpl &&
                  editor &&
                  (!editor.getText().trim() ||
                    window.confirm("Insert starter headings for this template at cursor?"))
                ) {
                  editor.chain().focus().insertContent(tpl.initialHtml).run();
                }
              }}
              className="px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
            >
              {NOTE_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-stone-700 font-medium">
            <span>Folder</span>
            <select
              aria-label="Assign folder"
              value={folderId}
              onChange={(e) => {
                const v = e.target.value;
                setFolderId(v);
                scheduleAutosave(
                  title,
                  editor ? editor.getHTML() : note.content,
                  templateType,
                  v,
                  selectedTagIds
                );
              }}
              className="px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
            >
              <option value="">No Folder</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>

          {allTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-stone-600 font-medium">Tags:</span>
              {allTags.map((t) => {
                const active = selectedTagIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      const next = active
                        ? selectedTagIds.filter((id) => id !== t.id)
                        : [...selectedTagIds, t.id];
                      setSelectedTagIds(next);
                      scheduleAutosave(
                        title,
                        editor ? editor.getHTML() : note.content,
                        templateType,
                        folderId,
                        next
                      );
                    }}
                    className={`px-2 py-0.5 rounded-full border text-xs ${
                      active
                        ? "bg-amber-200 border-amber-400 text-amber-950 font-semibold"
                        : "bg-stone-50 border-stone-300 text-stone-700"
                    }`}
                  >
                    #{t.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <NotesToolbar
          editor={editor}
          speaking={speaking}
          dictating={dictating}
          dictationSupported={dictationSupported}
          onToggleSpeak={handleReadAloud}
          onStopSpeak={() => {
            speechAdapterRef.current.cancel();
            setSpeaking(false);
          }}
          onToggleDictation={handleToggleDictation}
        />

        {speechNotice && (
          <p
            role="status"
            className="text-xs text-amber-950 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2"
          >
            {speechNotice}
          </p>
        )}

        <div
          className={`rounded-xl border p-2 ${themeClass}`}
          style={{
            fontFamily: preferences.font_family,
            fontSize: `${preferences.font_size}px`,
            lineHeight: preferences.line_spacing,
            letterSpacing: `${preferences.letter_spacing}em`,
            maxWidth: `${preferences.reading_width}ch`,
          }}
        >
          <EditorContent editor={editor} />
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-200">
          <button
            type="button"
            disabled={!selectedText}
            onClick={() => onAnnotateSelection(selectedText)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-950 text-xs font-semibold disabled:opacity-45"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Annotate Selection</span>
          </button>

          <button
            type="button"
            disabled={!currentPlain.trim()}
            onClick={() => onSimplifySelection(currentPlain)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-stone-800 hover:bg-stone-100 disabled:opacity-45"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Simplify</span>
          </button>

          <button
            type="button"
            disabled={!currentPlain.trim()}
            onClick={() => onVisualizeSelection(currentPlain, title)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-stone-800 hover:bg-stone-100 disabled:opacity-45"
          >
            <Network className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mind Map</span>
          </button>

          <button
            type="button"
            disabled={!currentPlain.trim()}
            onClick={() => onQuizSelection(currentPlain, title)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-stone-800 hover:bg-stone-100 disabled:opacity-45"
          >
            <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Quiz Me</span>
          </button>

          <button
            type="button"
            disabled={!currentPlain.trim()}
            onClick={() => {
              const word =
                (selectedText.trim().split(/\s+/)[0] ||
                  currentPlain
                    .split(/\s+/)
                    .find((w) => w.replace(/[^a-zA-Z]/g, "").length >= 6) ||
                  "")
                  .replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, "");
              if (word) onExploreWord(word, currentPlain.slice(0, 300));
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-stone-800 hover:bg-stone-100 disabled:opacity-45"
          >
            <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Explore Word</span>
          </button>

          <button
            type="button"
            onClick={() => onSendToLens(note)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-800 text-white text-xs font-semibold hover:bg-indigo-900 ml-auto"
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Send to BLOOM LENS</span>
          </button>
        </div>
      </div>
    </div>
  );
};
