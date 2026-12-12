import React from "react";
import type { Editor } from "@tiptap/react";
import {
  Bold,
  CheckSquare,
  Code,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  Mic,
  MicOff,
  Quote,
  Redo2,
  Square,
  Table2,
  Underline,
  Undo2,
  Volume2,
} from "lucide-react";

interface NotesToolbarProps {
  editor: Editor | null;
  speaking: boolean;
  dictating: boolean;
  dictationSupported: boolean;
  onToggleSpeak: () => void;
  onStopSpeak: () => void;
  onToggleDictation: () => void;
}

export const NotesToolbar: React.FC<NotesToolbarProps> = ({
  editor,
  speaking,
  dictating,
  dictationSupported,
  onToggleSpeak,
  onStopSpeak,
  onToggleDictation,
}) => {
  if (!editor) return null;

  const btnClass = (active = false) =>
    `p-2 rounded-lg border text-xs font-semibold transition ${
      active
        ? "bg-amber-900 text-white border-amber-950"
        : "bg-white text-stone-800 border-stone-300 hover:bg-stone-100"
    }`;

  const insertLink = () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Enter link URL:", prev || "https://");
    if (url === null) return;
    if (url.trim() === "") {
      editor.chain().focus().unsetLink().run();
      return;
    }
    editor.chain().focus().setLink({ href: url.trim() }).run();
  };

  return (
    <div
      role="toolbar"
      aria-label="Rich text formatting toolbar"
      className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-xl bg-stone-50 border border-stone-200"
    >
      <button
        type="button"
        title="Heading 2"
        aria-label="Heading 2"
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        className={btnClass(editor.isActive("heading", { level: 2 }))}
      >
        <Heading2 className="w-4 h-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Heading 3"
        aria-label="Heading 3"
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        className={btnClass(editor.isActive("heading", { level: 3 }))}
      >
        <Heading3 className="w-4 h-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Bold"
        aria-label="Bold"
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={btnClass(editor.isActive("bold"))}
      >
        <Bold className="w-4 h-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Italic"
        aria-label="Italic"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={btnClass(editor.isActive("italic"))}
      >
        <Italic className="w-4 h-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Underline"
        aria-label="Underline"
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        className={btnClass(editor.isActive("underline"))}
      >
        <Underline className="w-4 h-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Highlight text"
        aria-label="Highlight text"
        onClick={() => editor.chain().focus().toggleHighlight().run()}
        className={btnClass(editor.isActive("highlight"))}
      >
        <Highlighter className="w-4 h-4" aria-hidden="true" />
      </button>

      <span className="h-5 w-px bg-stone-300 mx-0.5" aria-hidden="true" />

      <button
        type="button"
        title="Bullet list"
        aria-label="Bullet list"
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        className={btnClass(editor.isActive("bulletList"))}
      >
        <List className="w-4 h-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Numbered list"
        aria-label="Numbered list"
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        className={btnClass(editor.isActive("orderedList"))}
      >
        <ListOrdered className="w-4 h-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Checklist"
        aria-label="Checklist"
        onClick={() => editor.chain().focus().toggleTaskList().run()}
        className={btnClass(editor.isActive("taskList"))}
      >
        <CheckSquare className="w-4 h-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Quote"
        aria-label="Blockquote"
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        className={btnClass(editor.isActive("blockquote"))}
      >
        <Quote className="w-4 h-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Code block"
        aria-label="Code block"
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        className={btnClass(editor.isActive("codeBlock"))}
      >
        <Code className="w-4 h-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Link"
        aria-label="Insert link"
        onClick={insertLink}
        className={btnClass(editor.isActive("link"))}
      >
        <Link2 className="w-4 h-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Insert Table"
        aria-label="Insert table"
        onClick={() =>
          editor
            .chain()
            .focus()
            .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
            .run()
        }
        className={btnClass(editor.isActive("table"))}
      >
        <Table2 className="w-4 h-4" aria-hidden="true" />
      </button>

      <span className="h-5 w-px bg-stone-300 mx-0.5" aria-hidden="true" />

      <button
        type="button"
        title="Undo"
        aria-label="Undo"
        disabled={!editor.can().undo()}
        onClick={() => editor.chain().focus().undo().run()}
        className={btnClass(false)}
      >
        <Undo2 className="w-4 h-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Redo"
        aria-label="Redo"
        disabled={!editor.can().redo()}
        onClick={() => editor.chain().focus().redo().run()}
        className={btnClass(false)}
      >
        <Redo2 className="w-4 h-4" aria-hidden="true" />
      </button>

      <span className="h-5 w-px bg-stone-300 mx-0.5" aria-hidden="true" />

      {!speaking ? (
        <button
          type="button"
          onClick={onToggleSpeak}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-stone-800 hover:bg-stone-100"
        >
          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Read Aloud</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onStopSpeak}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-100 text-rose-900 text-xs font-semibold"
        >
          <Square className="w-3 h-3" aria-hidden="true" />
          <span>Stop Audio</span>
        </button>
      )}

      <button
        type="button"
        onClick={onToggleDictation}
        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
          dictating
            ? "bg-rose-700 text-white border-rose-800"
            : dictationSupported
              ? "bg-white text-stone-800 border-stone-300 hover:bg-stone-100"
              : "bg-stone-100 text-stone-500 border-stone-200"
        }`}
      >
        {dictating ? (
          <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
        ) : (
          <Mic className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        <span>{dictating ? "Stop Dictation" : "Dictate"}</span>
      </button>
    </div>
  );
};
