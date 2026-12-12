import React, { useEffect, useState } from "react";
import { Bookmark, ExternalLink, MessageSquare, Trash2 } from "lucide-react";

import type {
  NoteAnnotation,
  NoteAnnotationType,
} from "@bloom-notes/api/notesTypes";

interface NotesAnnotationPanelProps {
  annotations: NoteAnnotation[];
  pendingSelectedText: string;
  defaultSourceDocumentId?: string | null;
  defaultSourcePageNumber?: number | null;
  onCreate: (payload: {
    selected_text: string;
    annotation_type: NoteAnnotationType;
    annotation_content: string;
    source_document_id?: string | null;
    source_page_number?: number | null;
  }) => Promise<void>;
  onUpdate: (
    annotationId: string,
    payload: { annotation_content: string }
  ) => Promise<void>;
  onDelete: (annotationId: string) => Promise<void>;
  onOpenReaderSource: (documentId: string, pageNumber?: number | null) => void;
}

export const NotesAnnotationPanel: React.FC<NotesAnnotationPanelProps> = ({
  annotations,
  pendingSelectedText,
  defaultSourceDocumentId,
  defaultSourcePageNumber,
  onCreate,
  onUpdate,
  onDelete,
  onOpenReaderSource,
}) => {
  const [selectedSnippet, setSelectedSnippet] = useState(pendingSelectedText);
  const [annType, setAnnType] = useState<NoteAnnotationType>("comment");
  const [comment, setComment] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  useEffect(() => {
    if (pendingSelectedText) setSelectedSnippet(pendingSelectedText);
  }, [pendingSelectedText]);

  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-4">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-600">
        <MessageSquare className="w-4 h-4 text-amber-800" aria-hidden="true" />
        <span>Annotations &amp; Bookmarks ({annotations.length})</span>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!selectedSnippet.trim()) return;
          await onCreate({
            selected_text: selectedSnippet.trim(),
            annotation_type: annType,
            annotation_content: comment.trim(),
            source_document_id: defaultSourceDocumentId ?? null,
            source_page_number: defaultSourcePageNumber ?? null,
          });
          setSelectedSnippet("");
          setComment("");
        }}
        className="space-y-2 border-b border-stone-200 pb-3"
      >
        <input
          type="text"
          value={selectedSnippet}
          onChange={(e) => setSelectedSnippet(e.target.value)}
          placeholder="Selected text or concept to annotate..."
          className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
        />
        <div className="flex gap-2">
          <select
            aria-label="Annotation type"
            value={annType}
            onChange={(e) => setAnnType(e.target.value as NoteAnnotationType)}
            className="px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-xs"
          >
            <option value="highlight">Highlight</option>
            <option value="comment">Personal Comment</option>
            <option value="question">Question</option>
            <option value="important">Important Concept</option>
            <option value="bookmark">Bookmark</option>
          </select>
          <button
            type="submit"
            disabled={!selectedSnippet.trim()}
            className="px-3 py-1.5 rounded-lg bg-amber-900 text-white text-xs font-semibold disabled:opacity-45"
          >
            Add
          </button>
        </div>
        <textarea
          rows={2}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Write your explanation, question, or reminder..."
          className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
        />
      </form>

      {annotations.length === 0 ? (
        <p className="text-xs text-stone-500">
          Select text in the note editor and click “Annotate Selection”, or add a bookmark above.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {annotations.map((ann) => (
            <li
              key={ann.id}
              className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-200 space-y-1.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-bold uppercase text-amber-950">
                  <Bookmark className="w-3 h-3" aria-hidden="true" />
                  <span>{ann.annotation_type}</span>
                </span>
                <div className="flex items-center gap-1">
                  {ann.source_document_id && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenReaderSource(
                          ann.source_document_id!,
                          ann.source_page_number
                        )
                      }
                      className="inline-flex items-center gap-0.5 text-sky-800 hover:underline font-semibold"
                    >
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      <span>Source</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(ann.id);
                      setEditingText(ann.annotation_content);
                    }}
                    className="text-stone-600 hover:underline px-1"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    aria-label="Delete annotation"
                    onClick={() => void onDelete(ann.id)}
                    className="text-stone-500 hover:text-rose-700"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <p className="italic text-stone-800">“{ann.selected_text}”</p>
              {editingId === ann.id ? (
                <div className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    value={editingText}
                    onChange={(e) => setEditingText(e.target.value)}
                    className="flex-1 px-2 py-1 rounded border border-stone-300 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await onUpdate(ann.id, { annotation_content: editingText });
                      setEditingId(null);
                    }}
                    className="px-2 py-1 rounded bg-stone-900 text-white text-xs"
                  >
                    Save
                  </button>
                </div>
              ) : (
                ann.annotation_content && (
                  <p className="text-stone-700">{ann.annotation_content}</p>
                )
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
