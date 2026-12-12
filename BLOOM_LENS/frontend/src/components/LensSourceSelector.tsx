import React from "react";
import { FileSearch } from "lucide-react";

import type {
  LensSourceItem,
  LensSourcePreview,
  LensSourceType,
} from "@bloom-lens/api/lensTypes";

interface LensSourceSelectorProps {
  sources: LensSourceItem[];
  sourceType: LensSourceType;
  sourceId: string;
  pageNumber: string;
  sourceTitle: string;
  sourceText: string;
  preview: LensSourcePreview | null;
  onSourceTypeChange: (type: LensSourceType) => void;
  onSelectSavedSource: (type: LensSourceType, id: string, page?: string) => void;
  onPageNumberChange: (page: string) => void;
  onSourceTitleChange: (title: string) => void;
  onSourceTextChange: (text: string) => void;
}

export const LensSourceSelector: React.FC<LensSourceSelectorProps> = ({
  sources,
  sourceType,
  sourceId,
  pageNumber,
  sourceTitle,
  sourceText,
  preview,
  onSourceTypeChange,
  onSelectSavedSource,
  onPageNumberChange,
  onSourceTitleChange,
  onSourceTextChange,
}) => {
  const isTextMode =
    sourceType === "text" ||
    sourceType === "selected_text" ||
    sourceType === "webpage_text";

  const nonWhitespaceCount = sourceText.replace(/\s+/g, "").length;
  const looksLikeBareUrl =
    sourceType === "webpage_text" && /^https?:\/\/\S+$/i.test(sourceText.trim());

  const filteredSources = sources.filter((s) =>
    sourceType === "reader_page"
      ? s.source_type === "reader_document"
      : s.source_type === sourceType
  );

  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4">
      <div className="flex items-center gap-2">
        <span className="w-6 h-6 rounded-full bg-indigo-900 text-white text-xs font-bold inline-flex items-center justify-center">
          1
        </span>
        <h2 className="text-lg font-bold text-stone-900">Choose Learning Source</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">Source Type</span>
          <select
            aria-label="Lens source type"
            value={sourceType}
            onChange={(e) => onSourceTypeChange(e.target.value as LensSourceType)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-sm"
          >
            <option value="reader_document">BLOOM READER Document</option>
            <option value="reader_page">Specific Reader Page</option>
            <option value="simplify_result">BLOOM SIMPLIFY Result</option>
            <option value="note">BLOOM NOTES Study Note</option>
            <option value="vocabulary_entry">BLOOM WORDS Vocabulary</option>
            <option value="selected_text">Selected Passage</option>
            <option value="webpage_text">Webpage Excerpt</option>
            <option value="text">Plain Learning Text</option>
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">Title (optional)</span>
          <input
            type="text"
            value={sourceTitle}
            onChange={(e) => onSourceTitleChange(e.target.value)}
            placeholder="e.g., Chapter 3 Energy Systems"
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
          />
        </label>
      </div>

      {!isTextMode && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="block space-y-1.5 md:col-span-2">
            <span className="text-sm font-semibold text-stone-800">Saved Record</span>
            <select
              aria-label="Select saved source"
              value={sourceId}
              onChange={(e) =>
                onSelectSavedSource(sourceType, e.target.value, pageNumber)
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-sm"
            >
              <option value="">-- Choose an existing record --</option>
              {filteredSources.map((s) => (
                <option key={s.source_id} value={s.source_id}>
                  {s.title} — {s.subtitle}
                </option>
              ))}
            </select>
              {filteredSources.length === 0 && (
                <p className="text-xs text-stone-500">
                  No saved records found for this source type yet.
                </p>
              )}
          </label>

          {sourceType === "reader_page" && (
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-stone-800">Page Number</span>
              <input
                type="number"
                min={1}
                value={pageNumber}
                onChange={(e) => onPageNumberChange(e.target.value)}
                placeholder="1"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
              />
                {filteredSources.length === 0 && (
                <p className="text-xs text-stone-500">
                  No saved records found for this source type yet.
                </p>
              )}
          </label>
          )}
        </div>
      )}

      {(isTextMode || Boolean(sourceText)) && (
        <label className="block space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-stone-800">Source Content</span>
            <span
              className={`text-xs font-medium ${
                nonWhitespaceCount >= 20 ? "text-emerald-800" : "text-amber-800"
              }`}
            >
              {sourceText.length} characters · {nonWhitespaceCount}/20 non-whitespace minimum
            </span>
          </div>
          <textarea
            rows={5}
            value={sourceText}
            onChange={(e) => onSourceTextChange(e.target.value)}
            placeholder={
              sourceType === "webpage_text"
                ? "Paste the extracted webpage text excerpt (not only a URL)..."
                : "Paste textbook paragraphs, webpage excerpts, or selected study notes..."
            }
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
          />
          {looksLikeBareUrl && (
            <p className="text-xs text-rose-700 font-medium">
              Please paste the extracted webpage text rather than only a bare URL.
            </p>
          )}
        </label>
      )}

      {preview && (
        <div className="rounded-xl bg-indigo-50/50 border border-indigo-200 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-indigo-900">
            <FileSearch className="w-4 h-4" aria-hidden="true" />
            <span>
              Source Preview: {preview.title}
              {preview.page_number ? ` (Page ${preview.page_number})` : ""}
            </span>
          </div>
          {typeof preview.metadata?.original_text === "string" &&
            preview.metadata.original_text.trim() !== "" && (
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase text-stone-600">
                  Original Content
                </p>
                <p className="text-xs text-stone-700 leading-relaxed whitespace-pre-line bg-white/80 rounded-lg p-2.5 border border-stone-200">
                  {preview.metadata.original_text}
                </p>
              </div>
            )}
          <div className="space-y-1">
            {typeof preview.metadata?.original_text === "string" &&
              preview.metadata.original_text.trim() !== "" && (
                <p className="text-[11px] font-bold uppercase text-indigo-900">
                  Simplified Content
                </p>
              )}
            <p className="text-xs text-stone-700 leading-relaxed whitespace-pre-line">
              {preview.preview_text}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
