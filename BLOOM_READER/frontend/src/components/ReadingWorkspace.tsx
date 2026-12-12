import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  BookMarked,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  FileText,
  FileUp,
  Headphones,
  Library,
  Loader2,
  Plus,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { apiFetch, ApiError } from "@frontend/api/client";
import type { LensTransfer } from "@bloom-lens/api/lensTypes";
import type { NotesTransfer } from "@bloom-notes/api/notesTypes";
import type { QuizTransfer } from "@bloom-quiz/types/quiz";
import type {
  DocumentContentResponse,
  DocumentMetadata,
  DocumentPage,
  ReaderScrollMode,
  ReaderSearchMatch,
  ReaderToSimplifyTransfer,
  ReadingPreferences,
} from "@bloom-reader/types/reader";
import { parseStructuredDocumentBlocks } from "@bloom-reader/utils/documentFormatter";
import type { VisualTransfer } from "@bloom-visual/types/visual";
import type { VoiceTransfer } from "@bloom-voice/types/voice";
import type { WordsTransfer } from "@bloom-words/types/words";

interface InlineWordInfo {
  id: string;
  word: string;
  part_of_speech: string;
  simple_definition: string;
  detailed_definition: string;
  context_meaning: string;
  is_saved: boolean;
  syllable_breakdown?: { syllables?: string[]; stressed_syllable?: string | null };
  pronunciation_metadata?: { pronunciation_guide?: string | null };
  example_sentences?: { simple?: string; everyday?: string };
}

interface InlineSimplifyInfo {
  id: string;
  simplified_text: string;
  short_summary?: string | null;
}

interface ReadingWorkspaceProps {
  documentContent: DocumentContentResponse | null;
  recentDocuments: DocumentMetadata[];
  currentPage: DocumentPage | null;
  currentPageNumber: number;
  isLoadingContent: boolean;
  preferences: ReadingPreferences;
  scrollMode: ReaderScrollMode;
  paragraphSpacing: number;
  reduceDistractions: boolean;
  autoScrollEnabled: boolean;
  autoScrollSpeed: number;
  searchQuery: string;
  activeSearchMatch: ReaderSearchMatch | null;
  activeVoiceSentence: string | null;
  onSelectPage: (pageNumber: number) => void;
  onOpenDocument: (documentId: string) => void;
  onOpenUpload: () => void;
  onOpenLibrary: () => void;
  onSpeakSelection: (text: string) => void;
  onSelectionChange?: (text: string) => void;
  onSimplifyPassage: (transfer: ReaderToSimplifyTransfer) => void;
  onListenPassage?: (transfer: VoiceTransfer) => void;
  onVisualizePassage?: (transfer: VisualTransfer) => void;
  onQuizPassage?: (transfer: QuizTransfer) => void;
  onExploreWord?: (transfer: WordsTransfer) => void;
  onNotesPassage?: (transfer: NotesTransfer) => void;
  onLensPassage?: (transfer: LensTransfer) => void;
}

function renderDecoratedText(
  text: string,
  keywordHighlight: boolean,
  searchQuery: string,
  activeVoiceSentence: string | null
): React.ReactNode {
  const cleanSearch = searchQuery.trim();
  const activeVoiceClean = activeVoiceSentence?.trim();

  // First highlight active spoken sentence if present inside this block
  if (activeVoiceClean && text.includes(activeVoiceClean)) {
    const idx = text.indexOf(activeVoiceClean);
    const before = text.slice(0, idx);
    const after = text.slice(idx + activeVoiceClean.length);
    return (
      <>
        {renderDecoratedText(before, keywordHighlight, searchQuery, null)}
        <mark
          data-voice-active="true"
          className="rounded px-1 py-0.5 bg-[#DCECF7] text-[#384553] ring-1 ring-[#719D91]"
        >
          {activeVoiceClean}
        </mark>
        {renderDecoratedText(after, keywordHighlight, searchQuery, null)}
      </>
    );
  }

  // Next highlight in-document search matches
  if (cleanSearch) {
    const escaped = cleanSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(${escaped})`, "gi");
    const parts = text.split(regex);
    if (parts.length > 1) {
      return parts.map((part, i) =>
        part.toLowerCase() === cleanSearch.toLowerCase() ? (
          <mark
            key={`m-${i}`}
            className="rounded px-0.5 bg-[#EAE2F5] text-[#384553] ring-1 ring-[#719D91]/50"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={`t-${i}`}>
            {renderKeywordTokens(part, keywordHighlight)}
          </React.Fragment>
        )
      );
    }
  }

  return renderKeywordTokens(text, keywordHighlight);
}

function renderKeywordTokens(text: string, enabled: boolean): React.ReactNode {
  if (!enabled || !text) return text;
  const tokens = text.split(/(\s+)/);
  return tokens.map((token, idx) => {
    const clean = token.replace(/[^A-Za-z]/g, "");
    if (clean.length >= 8) {
      return (
        <mark
          key={`${idx}-${token}`}
          className="bg-amber-200/60 text-inherit px-0.5 rounded"
        >
          {token}
        </mark>
      );
    }
    return token;
  });
}

export const ReadingWorkspace: React.FC<ReadingWorkspaceProps> = ({
  documentContent,
  recentDocuments,
  currentPage,
  currentPageNumber,
  isLoadingContent,
  preferences,
  scrollMode,
  paragraphSpacing,
  reduceDistractions,
  autoScrollEnabled,
  autoScrollSpeed,
  searchQuery,
  activeSearchMatch,
  activeVoiceSentence,
  onSelectPage,
  onOpenDocument,
  onOpenUpload,
  onOpenLibrary,
  onSpeakSelection,
  onSelectionChange,
  onSimplifyPassage,
  onQuizPassage,
  onExploreWord,
  onNotesPassage,
}) => {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [activeParagraphIdx, setActiveParagraphIdx] = useState(0);
  const [rulerY, setRulerY] = useState<number | null>(null);
  const [selectedText, setSelectedText] = useState("");

  // Contextual inline tool popovers
  const [toolBusy, setToolBusy] = useState<string | null>(null);
  const [toolError, setToolError] = useState<string | null>(null);
  const [inlineSimplify, setInlineSimplify] = useState<InlineSimplifyInfo | null>(null);
  const [inlineWord, setInlineWord] = useState<InlineWordInfo | null>(null);
  const [savedNoteInfo, setSavedNoteInfo] = useState<{ id: string; title: string } | null>(null);

  useEffect(() => {
    setActiveParagraphIdx(0);
    setSelectedText("");
    setInlineSimplify(null);
    setInlineWord(null);
    setSavedNoteInfo(null);
    setToolError(null);
    onSelectionChange?.("");
  }, [documentContent?.document_id, currentPageNumber]);

  // Smooth auto-scroll when enabled (respects reduced motion)
  useEffect(() => {
    if (!autoScrollEnabled || !documentContent) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      window.scrollBy({ top: Math.max(1, Math.round(autoScrollSpeed * 2)), behavior: "auto" });
    }, 60);
    return () => window.clearInterval(timer);
  }, [autoScrollEnabled, autoScrollSpeed, documentContent]);

  // Scroll spoken sentence into view cleanly
  useEffect(() => {
    if (!activeVoiceSentence || !canvasRef.current) return;
    const el = canvasRef.current.querySelector('[data-voice-active="true"]');
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeVoiceSentence]);

  // Scroll active search match into view
  useEffect(() => {
    if (!activeSearchMatch || !canvasRef.current) return;
    const el = canvasRef.current.querySelector(
      `[data-block-key="${activeSearchMatch.pageNumber}-${activeSearchMatch.blockIndex}"]`
    );
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeSearchMatch]);

  const pagesToRender = useMemo(() => {
    if (!documentContent) return [];
    if (scrollMode === "continuous") {
      return documentContent.pages;
    }
    return currentPage ? [currentPage] : documentContent.pages.slice(0, 1);
  }, [currentPage, documentContent, scrollMode]);

  const captureSelection = () => {
    const sel = window.getSelection()?.toString().trim() ?? "";
    if (sel.length >= 2) {
      setSelectedText(sel);
      onSelectionChange?.(sel);
      setToolError(null);
    }
  };

  const pickSingleWord = (text: string): string => {
    const candidate =
      text
        .trim()
        .split(/\s+/)[0]
        ?.replace(/^[^a-zA-Z0-9'-]+|[^a-zA-Z0-9'-]+$/g, "") ?? "";
    return candidate;
  };

  const handleInlineSimplify = async () => {
    if (!selectedText || !documentContent) return;
    setToolBusy("simplify");
    setToolError(null);
    setInlineSimplify(null);
    try {
      const res = await apiFetch<{ result: InlineSimplifyInfo }>("/simplify/requests", {
        method: "POST",
        body: JSON.stringify({
          source_text: selectedText,
          simplification_mode: "simple",
          source_type: "reader_passage",
          source_document_id: documentContent.document_id,
          source_page_number: currentPage?.page_number ?? 1,
          async_mode: false,
        }),
      });
      setInlineSimplify(res.result);
    } catch (err) {
      setToolError(err instanceof ApiError ? err.message : "Could not simplify selection.");
    } finally {
      setToolBusy(null);
    }
  };

  const handleInlineWord = async (saveToBank: boolean) => {
    const word = pickSingleWord(selectedText);
    if (!word || !documentContent) {
      setToolError("Highlight a word to explain.");
      return;
    }
    setToolBusy("words");
    setToolError(null);
    setInlineWord(null);
    try {
      const res = await apiFetch<InlineWordInfo>("/words/explore", {
        method: "POST",
        body: JSON.stringify({
          word,
          context_sentence:
            currentPage?.extracted_text.slice(0, 350) || selectedText,
          source_type: "reader_document",
          source_document_id: documentContent.document_id,
          source_page_number: currentPage?.page_number ?? 1,
          save_to_bank: saveToBank,
        }),
      });
      setInlineWord(res);
    } catch (err) {
      setToolError(err instanceof ApiError ? err.message : "Could not explain selected word.");
    } finally {
      setToolBusy(null);
    }
  };

  const handleSaveWordToBank = async () => {
    if (!inlineWord) return;
    try {
      const updated = await apiFetch<{ is_saved: boolean }>(`/words/${inlineWord.id}/save`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setInlineWord({ ...inlineWord, is_saved: updated.is_saved });
    } catch (err) {
      setToolError(err instanceof ApiError ? err.message : "Failed to save word.");
    }
  };

  const handleSaveNoteSelection = async () => {
    if (!selectedText || !documentContent) return;
    setToolBusy("notes");
    setToolError(null);
    setSavedNoteInfo(null);
    try {
      const pageNum = currentPage?.page_number ?? 1;
      const title = `${documentContent.original_filename} (p.${pageNum})`;
      const created = await apiFetch<{ id: string; title: string }>("/notes/", {
        method: "POST",
        body: JSON.stringify({
          title: title.slice(0, 200),
          content: `<p>${selectedText.replace(/</g, "&lt;")}</p>`,
          content_format: "html",
          template_type: "summary",
          sources: [
            {
              source_type: "reader_page",
              source_id: documentContent.document_id,
              source_page_number: pageNum,
              source_reference: documentContent.original_filename,
            },
          ],
        }),
      });
      setSavedNoteInfo({ id: created.id, title: created.title });
    } catch (err) {
      // Fallback gracefully into Notes handoff if direct create fails
      if (onNotesPassage && currentPage) {
        onNotesPassage({
          source_type: "reader_page",
          source_id: documentContent.document_id,
          source_page_number: currentPage.page_number,
          title: `${documentContent.original_filename} — Page ${currentPage.page_number}`,
          source_text: selectedText,
        });
      } else {
        setToolError(err instanceof ApiError ? err.message : "Failed to save selection to notes.");
      }
    } finally {
      setToolBusy(null);
    }
  };

  if (isLoadingContent) {
    return (
      <section
        aria-label="Reading workspace"
        className="rounded-2xl border border-[#D4DFD9] bg-[#FFFDF9] p-10 text-center space-y-2"
        role="status"
      >
        <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#719D91]" aria-hidden="true" />
        <p className="text-sm font-semibold text-[#384553]">
          Loading structured document view...
        </p>
      </section>
    );
  }

  if (!documentContent) {
    return (
      <section
        aria-label="Reading workspace"
        className="rounded-2xl border border-[#D4DFD9] bg-[#FFFDF9] p-8 sm:p-12 text-center space-y-5 shadow-sm"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DCECF7] text-[#384553]">
          <BookOpen className="h-6 w-6 text-[#719D91]" aria-hidden="true" />
        </div>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h2 className="text-lg sm:text-xl font-bold text-[#384553]">
            Open or upload a document to start reading
          </h2>
          <p className="text-sm text-[#566675] leading-relaxed">
            Enjoy distraction-free dyslexia typography, synchronized speech, OCR for scanned pages, and instant selection explanations.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex items-center gap-2 rounded-xl bg-[#719D91] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:opacity-95"
          >
            <FileUp className="h-4 w-4" aria-hidden="true" />
            <span>Upload Document</span>
          </button>
          <button
            type="button"
            onClick={onOpenLibrary}
            className="inline-flex items-center gap-2 rounded-xl border border-[#D4DFD9] bg-[#FFF8EE] px-4 py-2 text-xs sm:text-sm font-semibold text-[#384553] hover:bg-[#DCECF7]/60"
          >
            <Library className="h-4 w-4 text-[#719D91]" aria-hidden="true" />
            <span>Browse Library ({recentDocuments.length})</span>
          </button>
        </div>

        {recentDocuments.length > 0 && (
          <div className="pt-2 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#566675]">
              Pick Up Where You Left Off
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {recentDocuments.slice(0, 3).map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => onOpenDocument(doc.id)}
                  className="rounded-xl border border-[#D4DFD9] bg-[#FFF8EE] px-3 py-1.5 text-xs font-semibold text-[#384553] hover:bg-[#DCECF7]/50 truncate max-w-[240px]"
                >
                  {doc.original_filename}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-4">
      {/* Compact Warnings / OCR notice */}
      {documentContent.warnings.length > 0 && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            {documentContent.warnings.map((w, i) => (
              <p key={i}>{w}</p>
            ))}
          </div>
        </div>
      )}

      {/* Contextual Selection Toolbar (works across PDF, OCR, DOCX, TXT, PPTX) */}
      {selectedText && (
        <div
          aria-label="Selection reading actions"
          className="sticky top-[74px] z-10 rounded-2xl border border-[#719D91]/50 bg-[#FFFDF9]/95 backdrop-blur-sm p-3 shadow-md space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#384553] truncate max-w-md">
              <strong className="text-[#719D91]">Selected:</strong> “{selectedText}”
            </p>
            <button
              type="button"
              aria-label="Clear selection tools"
              onClick={() => {
                setSelectedText("");
                onSelectionChange?.("");
                setInlineSimplify(null);
                setInlineWord(null);
                setSavedNoteInfo(null);
                setToolError(null);
              }}
              className="rounded-lg p-1 text-[#566675] hover:bg-[#FFF8EE]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={toolBusy !== null}
              onClick={() => void handleInlineSimplify()}
              className="inline-flex items-center gap-1 rounded-xl bg-[#719D91] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{toolBusy === "simplify" ? "Simplifying..." : "Simplify Selection"}</span>
            </button>

            <button
              type="button"
              disabled={toolBusy !== null}
              onClick={() => void handleInlineWord(false)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#D4DFD9] bg-[#DCECF7]/65 px-3 py-1.5 text-xs font-semibold text-[#384553] hover:bg-[#DCECF7]"
            >
              <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{toolBusy === "words" ? "Explaining..." : "Explain Word"}</span>
            </button>

            <button
              type="button"
              onClick={() => onSpeakSelection(selectedText)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#D4DFD9] bg-white px-3 py-1.5 text-xs font-semibold text-[#384553] hover:bg-[#FFF8EE]"
            >
              <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Read Selection Aloud</span>
            </button>

            <button
              type="button"
              disabled={toolBusy !== null}
              onClick={() => void handleSaveNoteSelection()}
              className="inline-flex items-center gap-1 rounded-xl border border-[#D4DFD9] bg-white px-3 py-1.5 text-xs font-semibold text-[#384553] hover:bg-[#FFF8EE]"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{toolBusy === "notes" ? "Saving..." : "Save to Notes"}</span>
            </button>

            {onQuizPassage && (
              <button
                type="button"
                onClick={() =>
                  onQuizPassage({
                    source_type: "reader_document",
                    source_document_id: documentContent.document_id,
                    title: `Quiz: ${documentContent.original_filename}`,
                    source_text: selectedText,
                  })
                }
                className="inline-flex items-center gap-1 rounded-xl border border-[#D4DFD9] bg-white px-3 py-1.5 text-xs font-semibold text-[#384553] hover:bg-[#FFF8EE]"
              >
                <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Create Quiz from Selection</span>
              </button>
            )}

            <button
              type="button"
              disabled={toolBusy !== null}
              onClick={() => void handleInlineWord(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#D4DFD9] bg-[#EAE2F5]/70 px-3 py-1.5 text-xs font-semibold text-[#384553] hover:bg-[#EAE2F5]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Vocabulary</span>
            </button>
          </div>

          {toolError && (
            <p role="alert" className="text-xs text-red-700 font-medium">
              {toolError}
            </p>
          )}

          {/* Inline Simplification Preview */}
          {inlineSimplify && (
            <div className="rounded-xl border border-[#A8CBBE] bg-[#FFF8EE] p-3 space-y-1.5 text-xs text-[#384553]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#719D91]">SIMPLIFIED PASSAGE</span>
                <button
                  type="button"
                  onClick={() => navigate(`/simplify?resultId=${inlineSimplify.id}`)}
                  className="inline-flex items-center gap-1 font-semibold text-[#719D91] underline"
                >
                  <span>Open in BLOOM SIMPLIFY</span>
                  <ExternalLink className="h-3 w-3" />
                </button>
              </div>
              <p className="leading-relaxed text-sm">{inlineSimplify.simplified_text}</p>
            </div>
          )}

          {/* Inline Contextual Vocabulary Card */}
          {inlineWord && (
            <div className="rounded-xl border border-[#D4DFD9] bg-[#FFF8EE] p-3 space-y-1.5 text-xs text-[#384553]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold">{inlineWord.word}</span>
                  <span className="text-[#566675]">({inlineWord.part_of_speech})</span>
                  {(inlineWord.syllable_breakdown?.syllables?.length ?? 0) > 0 && (
                    <span className="rounded-full bg-[#DCECF7] px-2 py-0.5 font-semibold">
                      {inlineWord.syllable_breakdown!.syllables!.join(" · ")}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSpeakSelection(inlineWord.word)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D4DFD9] bg-white px-2 py-1 font-semibold"
                  >
                    <Volume2 className="h-3 w-3" />
                    <span>Pronounce</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveWordToBank()}
                    className="rounded-lg bg-[#719D91] px-2.5 py-1 font-semibold text-white"
                  >
                    {inlineWord.is_saved ? "Saved in Bank" : "Save to Bank"}
                  </button>
                  {onExploreWord && (
                    <button
                      type="button"
                      onClick={() =>
                        onExploreWord({
                          word: inlineWord.word,
                          context_sentence: selectedText,
                          source_type: "reader_document",
                          source_document_id: documentContent.document_id,
                          source_page_number: currentPage?.page_number ?? 1,
                        })
                      }
                      className="font-semibold text-[#719D91] underline"
                    >
                      Open in Words
                    </button>
                  )}
                </div>
              </div>
              <p className="text-sm">{inlineWord.simple_definition}</p>
              {inlineWord.example_sentences?.simple && (
                <p className="text-[#566675]">
                  <strong>Example:</strong> {inlineWord.example_sentences.simple}
                </p>
              )}
            </div>
          )}

          {/* Saved Note Confirmation */}
          {savedNoteInfo && (
            <div className="rounded-xl border border-[#A8CBBE] bg-[#A8CBBE]/25 px-3 py-2 flex items-center justify-between text-xs text-[#384553]">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#719D91]" />
                Saved excerpt to Notes ({savedNoteInfo.title})
              </span>
              <button
                type="button"
                onClick={() => navigate(`/notes?noteId=${savedNoteInfo.id}`)}
                className="inline-flex items-center gap-1 font-semibold text-[#719D91] underline"
              >
                <span>Open in BLOOM NOTES</span>
                <ExternalLink className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Centered Reading Canvas */}
      <article
        ref={canvasRef}
        aria-label="Document reading canvas"
        onMouseMove={(e) => {
          if (!preferences.reading_ruler_enabled) return;
          const rect = e.currentTarget.getBoundingClientRect();
          setRulerY(e.clientY - rect.top);
        }}
        onMouseLeave={() => setRulerY(null)}
        onMouseUp={captureSelection}
        onKeyUp={captureSelection}
        className={`relative rounded-2xl border border-[#D4DFD9] px-5 sm:px-10 py-8 sm:py-10 overflow-hidden transition-all ${
          reduceDistractions ? "shadow-none" : "shadow-sm"
        }`}
        style={{
          backgroundColor: preferences.background_color,
          color: preferences.text_color,
        }}
      >
        {/* Reading Ruler Overlay */}
        {preferences.reading_ruler_enabled && rulerY !== null && (
          <div
            aria-hidden="true"
            data-testid="reading-ruler-overlay"
            className="pointer-events-none absolute left-0 right-0 h-12 border-y-2 border-[#719D91]/60 bg-[#719D91]/10"
            style={{ top: `${Math.max(0, rulerY - 24)}px` }}
          />
        )}

        <div
          className="mx-auto"
          style={{
            maxWidth: `${preferences.paragraph_width}ch`,
            fontFamily: `"${preferences.preferred_font_family}", Verdana, Arial, sans-serif`,
            fontSize: `${preferences.font_size}px`,
            fontWeight: preferences.font_weight,
            lineHeight: preferences.line_spacing,
            letterSpacing: `${preferences.letter_spacing}em`,
            wordSpacing: `${preferences.word_spacing}em`,
            textAlign: preferences.text_alignment,
          }}
        >
          {pagesToRender.map((page) => {
            const blocks = parseStructuredDocumentBlocks(page.extracted_text);
            return (
              <div
                key={page.id || page.page_number}
                className="mb-10 last:mb-0"
              >
                {/* Page boundary header */}
                <div className="mb-4 pb-2 border-b border-current/15 flex flex-wrap items-center justify-between gap-2 text-xs opacity-75">
                  <span className="font-semibold uppercase tracking-wide">
                    {documentContent.original_format === "pptx" ? "Slide" : "Page"}{" "}
                    {page.page_number} of{" "}
                    {Math.max(documentContent.page_count, documentContent.pages.length)}
                  </span>
                  <span>
                    {page.extraction_method}
                    {page.ocr_used && page.ocr_engine ? ` · ${page.ocr_engine}` : ""}
                    {page.ocr_confidence !== null ? ` (${page.ocr_confidence}%)` : ""}
                  </span>
                </div>

                {blocks.length === 0 ? (
                  <p className="text-sm opacity-75">
                    No extractable text was found on this{" "}
                    {documentContent.original_format === "pptx" ? "slide" : "page"}.
                  </p>
                ) : (
                  <div
                    className="flex flex-col"
                    style={{ rowGap: `${paragraphSpacing}rem` }}
                  >
                    {blocks.map((block, bIdx) => {
                      const focusDimmed =
                        preferences.reading_focus_mode !== "none" &&
                        bIdx !== activeParagraphIdx;
                      const focusRing =
                        preferences.reading_focus_mode !== "none" &&
                        bIdx === activeParagraphIdx;

                      return (
                        <div
                          key={`${page.page_number}-${bIdx}`}
                          data-block-key={`${page.page_number}-${bIdx}`}
                          onClick={() => {
                            setActiveParagraphIdx(bIdx);
                            if (page.page_number !== currentPageNumber) {
                              onSelectPage(page.page_number);
                            }
                          }}
                          className={`group relative rounded-xl px-2 py-1 -mx-2 transition-opacity ${
                            focusDimmed ? "opacity-35" : "opacity-100"
                          } ${
                            focusRing
                              ? preferences.reading_focus_mode === "line"
                                ? "border-l-4 border-[#719D91] pl-3"
                                : "ring-2 ring-[#719D91]/45 bg-[#719D91]/5"
                              : ""
                          }`}
                        >
                          {block.kind === "heading" && (
                            <h3
                              className={`font-bold tracking-tight ${
                                block.level === 1
                                  ? "text-[1.4em]"
                                  : block.level === 2
                                  ? "text-[1.22em]"
                                  : "text-[1.1em]"
                              }`}
                            >
                              {renderDecoratedText(
                                block.text,
                                preferences.keyword_highlighting_enabled,
                                searchQuery,
                                activeVoiceSentence
                              )}
                            </h3>
                          )}

                          {block.kind === "paragraph" && (
                            <p className="whitespace-pre-wrap">
                              {renderDecoratedText(
                                block.text,
                                preferences.keyword_highlighting_enabled,
                                searchQuery,
                                activeVoiceSentence
                              )}
                            </p>
                          )}

                          {block.kind === "list" &&
                            (block.ordered ? (
                              <ol className="list-decimal pl-6 space-y-1.5">
                                {block.items.map((item, li) => (
                                  <li key={li}>
                                    {renderDecoratedText(
                                      item,
                                      preferences.keyword_highlighting_enabled,
                                      searchQuery,
                                      activeVoiceSentence
                                    )}
                                  </li>
                                ))}
                              </ol>
                            ) : (
                              <ul className="list-disc pl-6 space-y-1.5">
                                {block.items.map((item, li) => (
                                  <li key={li}>
                                    {renderDecoratedText(
                                      item,
                                      preferences.keyword_highlighting_enabled,
                                      searchQuery,
                                      activeVoiceSentence
                                    )}
                                  </li>
                                ))}
                              </ul>
                            ))}

                          {block.kind === "table" && (
                            <div className="overflow-x-auto rounded-xl border border-current/20">
                              <table className="w-full text-left border-collapse text-[0.9em]">
                                <thead>
                                  <tr className="border-b border-current/20 bg-current/5">
                                    {block.headers.map((h, hi) => (
                                      <th key={hi} className="px-3 py-2 font-bold">
                                        {h}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {block.rows.map((row, ri) => (
                                    <tr key={ri} className="border-b border-current/10 last:border-none">
                                      {row.map((cell, ci) => (
                                        <td key={ci} className="px-3 py-2">
                                          {cell}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}

                          {!reduceDistractions && block.kind === "paragraph" && (
                            <div className="mt-1 flex justify-end opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSimplifyPassage({
                                    source_text: block.text,
                                    source_document_id: documentContent.document_id,
                                    source_page_number: page.page_number,
                                    source_section_id: page.section_id,
                                    document_filename: documentContent.original_filename,
                                  });
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#719D91] px-2.5 py-1 text-xs font-semibold text-white hover:opacity-95"
                              >
                                <Sparkles className="w-3 h-3" aria-hidden="true" />
                                <span>Simplify paragraph</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </article>
    </div>
  );
};
