import React, { useState } from "react";
import { Sparkles } from "lucide-react";

import type {
  NoteDetailLevel,
  NoteFolder,
  NoteGenerationMode,
  NoteSourceType,
  NoteSummary,
} from "@bloom-notes/api/notesTypes";

export interface NotesReaderDocOption {
  id: string;
  original_filename: string;
  page_count?: number | null;
}

export interface NotesSimplifyOption {
  id: string;
  simplification_mode: string;
  simplified_preview?: string;
}

interface NotesGeneratorProps {
  folders: NoteFolder[];
  readerDocs: NotesReaderDocOption[];
  simplifyResults: NotesSimplifyOption[];
  existingNotes: NoteSummary[];
  initialSourceType?: NoteSourceType;
  initialSourceId?: string;
  initialPageNumber?: number;
  initialTitle?: string;
  initialText?: string;
  generating: boolean;
  onGenerate: (payload: {
    title?: string;
    source_type: NoteSourceType;
    source_id?: string | null;
    source_page_number?: number | null;
    source_text?: string;
    generation_mode: NoteGenerationMode;
    detail_level: NoteDetailLevel;
    folder_id?: string | null;
    instructions?: string;
  }) => Promise<void>;
}

const MODES: { value: NoteGenerationMode; label: string; desc: string }[] = [
  { value: "quick", label: "Quick Notes", desc: "Short key points only." },
  { value: "detailed", label: "Detailed Notes", desc: "Organized sections and explanations." },
  { value: "revision", label: "Revision Notes", desc: "Exam-focused takeaways." },
  { value: "cornell", label: "Cornell Notes", desc: "Cue questions, notes, and summary." },
  { value: "question_based", label: "Question-Based Notes", desc: "Active recall questions & answers." },
  { value: "step_by_step", label: "Step-by-Step Notes", desc: "Ordered process steps." },
  { value: "visual_structure", label: "Visual-Structure Notes", desc: "Concept hierarchy & relationships." },
];

export const NotesGenerator: React.FC<NotesGeneratorProps> = ({
  folders,
  readerDocs,
  simplifyResults,
  existingNotes,
  initialSourceType = "text",
  initialSourceId = "",
  initialPageNumber,
  initialTitle = "",
  initialText = "",
  generating,
  onGenerate,
}) => {
  const [title, setTitle] = useState(initialTitle);
  const [sourceType, setSourceType] = useState<NoteSourceType>(initialSourceType);
  const [sourceId, setSourceId] = useState(initialSourceId);
  const [pageNumber, setPageNumber] = useState<string>(
    initialPageNumber ? String(initialPageNumber) : ""
  );
  const [sourceText, setSourceText] = useState(initialText);
  const [mode, setMode] = useState<NoteGenerationMode>("cornell");
  const [detailLevel, setDetailLevel] = useState<NoteDetailLevel>("standard");
  const [folderId, setFolderId] = useState("");
  const [instructions, setInstructions] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    if (sourceType === "text" && sourceText.trim().length < 20) {
      setValidationError("Enter at least 20 characters of source material.");
      return;
    }
    if (sourceType !== "text" && sourceType !== "manual" && !sourceId && !sourceText.trim()) {
      setValidationError("Select a source record or paste study text.");
      return;
    }

    await onGenerate({
      title: title.trim() || undefined,
      source_type: sourceType,
      source_id: sourceId || null,
      source_page_number: pageNumber ? Number(pageNumber) : null,
      source_text: sourceText.trim() || undefined,
      generation_mode: mode,
      detail_level: detailLevel,
      folder_id: folderId || null,
      instructions: instructions.trim() || undefined,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm space-y-5"
    >
      <div>
        <h2 className="text-xl font-bold text-stone-900">Generate Structured Study Notes</h2>
        <p className="text-sm text-stone-600 mt-1">
          Creates a new AI-generated note preserving source meaning and references without overwriting existing notes.
        </p>
      </div>

      {validationError && (
        <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          {validationError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">Note Title (optional)</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Chapter 4 Photosynthesis Notes"
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">Source Type</span>
          <select
            aria-label="Generation source type"
            value={sourceType}
            onChange={(e) => {
              setSourceType(e.target.value as NoteSourceType);
              setSourceId("");
            }}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-sm"
          >
            <option value="text">Pasted / Selected Text</option>
            <option value="reader_document">BLOOM READER Document</option>
            <option value="reader_page">Specific Reader Page</option>
            <option value="simplify_result">BLOOM SIMPLIFY Result</option>
            <option value="note">Existing BLOOM NOTE</option>
          </select>
        </label>
      </div>

      {(sourceType === "reader_document" || sourceType === "reader_page") && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="block space-y-1.5 md:col-span-2">
            <span className="text-sm font-semibold text-stone-800">Reader Document</span>
            <select
              aria-label="Select Reader document"
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-sm"
            >
              <option value="">-- Choose document --</option>
              {readerDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.original_filename}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-stone-800">Page # (optional)</span>
            <input
              type="number"
              min={1}
              value={pageNumber}
              onChange={(e) => setPageNumber(e.target.value)}
              placeholder="e.g., 1"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
            />
          </label>
        </div>
      )}

      {sourceType === "simplify_result" && (
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">Simplified Passage</span>
          <select
            aria-label="Select Simplify result"
            value={sourceId}
            onChange={(e) => setSourceId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-sm"
          >
            <option value="">-- Choose simplified text --</option>
            {simplifyResults.map((r) => (
              <option key={r.id} value={r.id}>
                {r.simplification_mode} — {(r.simplified_preview || r.id).slice(0, 60)}
              </option>
            ))}
          </select>
        </label>
      )}

      {sourceType === "note" && (
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">Existing Note</span>
          <select
            aria-label="Select existing note"
            value={sourceId}
            onChange={(e) => setSourceId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-sm"
          >
            <option value="">-- Choose a note --</option>
            {existingNotes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.title}
              </option>
            ))}
          </select>
        </label>
      )}

      {(sourceType === "text" || Boolean(sourceText)) && (
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">Study Passage Text</span>
          <textarea
            rows={4}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Paste textbook text, lecture transcript, or passage..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
          />
        </label>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">Note Generation Mode</span>
          <select
            aria-label="Note generation mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as NoteGenerationMode)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-sm"
          >
            {MODES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label} — {m.desc}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">Detail Level</span>
          <select
            aria-label="Detail level"
            value={detailLevel}
            onChange={(e) => setDetailLevel(e.target.value as NoteDetailLevel)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-sm"
          >
            <option value="brief">Brief</option>
            <option value="standard">Standard</option>
            <option value="comprehensive">Comprehensive</option>
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">Save to Folder</span>
          <select
            value={folderId}
            onChange={(e) => setFolderId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-sm"
          >
            <option value="">No Folder</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="block space-y-1.5">
        <span className="text-sm font-semibold text-stone-800">Optional Instructions</span>
        <input
          type="text"
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder="e.g., Highlight cause-and-effect definitions"
          className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
        />
      </label>

      <button
        type="submit"
        disabled={generating}
        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-900 text-white text-sm font-semibold hover:bg-amber-950 disabled:opacity-60"
      >
        <Sparkles className="w-4 h-4" aria-hidden="true" />
        <span>{generating ? "Generating Notes..." : "Generate Structured Note"}</span>
      </button>
    </form>
  );
};
