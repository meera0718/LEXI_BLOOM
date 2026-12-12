import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ClipboardPaste, Eraser, History, Loader2, Sparkles } from "lucide-react";
import type { ReaderToSimplifyTransfer } from "@bloom-reader/types/reader";
import { ComparisonWorkspace } from "@bloom-simplify/components/ComparisonWorkspace";
import { ConceptExplanationPanel } from "@bloom-simplify/components/ConceptExplanationPanel";
import { ModeSelector } from "@bloom-simplify/components/ModeSelector";
import { SimplifyHistoryPanel } from "@bloom-simplify/components/SimplifyHistoryPanel";
import { SimplifyPreferencesPanel } from "@bloom-simplify/components/SimplifyPreferencesPanel";
import { VocabularySupportPanel } from "@bloom-simplify/components/VocabularySupportPanel";
import {
  MAX_SIMPLIFY_INPUT_CHARS,
  useSimplifyWorkspace,
} from "@bloom-simplify/hooks/useSimplifyWorkspace";
import { StateNotice, WorkspaceHeader } from "@frontend/components/ui/WorkspacePrimitives";
import { useDashboardLayout } from "@frontend/contexts/AppearanceContext";

export const SimplifyWorkspacePage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const deepLinkedResultId = searchParams.get("resultId");
  const readerTransfer =
    (location.state as { readerTransfer?: ReaderToSimplifyTransfer } | null)
      ?.readerTransfer ?? null;

  const { layoutMode, orderedSectionIds, isVisible } = useDashboardLayout("simplify");
  const [showSidebarDrawer, setShowSidebarDrawer] = useState(true);

  const {
    sourceText,
    setSourceText,
    selectedMode,
    setSelectedMode,
    sourceContext,
    isSimplifying,
    isRegenerating,
    error,
    activeResult,
    comparison,
    history,
    isLoadingHistory,
    preferences,
    isSavingPrefs,
    handleSimplify,
    handleCompare,
    handleRegenerate,
    handleOpenHistory,
    handleDeleteHistory,
    handleUpdatePrefs,
    clearWorkspace,
  } = useSimplifyWorkspace(readerTransfer);

  useEffect(() => {
    if (deepLinkedResultId) {
      void handleOpenHistory(deepLinkedResultId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deepLinkedResultId]);

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setSourceText(text);
    } catch {
      // Clipboard API permission unavailable in some environments
    }
  };

  const charCount = sourceText.length;
  const isOverLimit = charCount > MAX_SIMPLIFY_INPUT_CHARS;
  const showSideColumn =
    showSidebarDrawer && (isVisible("history") || isVisible("source_settings"));

  return (
    <div
      className={
        layoutMode === "spacious"
          ? "space-y-8"
          : layoutMode === "compact"
          ? "space-y-4"
          : "space-y-6"
      }
    >
      <WorkspaceHeader
        title="BLOOM SIMPLIFY"
        description="Turn dense sentences into clear, approachable language with side-by-side comparison and key concepts."
        actions={
          <>
            {sourceContext && (
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/reader?docId=${encodeURIComponent(
                      sourceContext.source_document_id
                    )}&page=${sourceContext.source_page_number}`
                  )
                }
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-bloom-border bg-bloom-paper hover:bg-bloom-sand text-xs font-semibold text-bloom-ink"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Return to BLOOM READER</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSidebarDrawer((v) => !v)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-bloom-border bg-bloom-paper hover:bg-bloom-sand text-xs font-semibold text-bloom-ink"
            >
              <History className="w-4 h-4" aria-hidden="true" />
              <span>{showSidebarDrawer ? "Focus Comparison" : "Settings & History"}</span>
            </button>
          </>
        }
      />

      {sourceContext && (
        <StateNotice
          variant="info"
          message={`Linked to ${sourceContext.document_filename} — Page ${sourceContext.source_page_number} (${sourceContext.source_section_id})`}
        />
      )}

      {error && <StateNotice variant="error" message={error} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className={`${showSideColumn ? "lg:col-span-8" : "lg:col-span-12"} space-y-6`}>
          {orderedSectionIds.map((secId) => {
            if (secId === "source_settings" && isVisible("source_settings")) {
              return (
                <section
                  key="source_settings"
                  aria-labelledby="simplify-input-heading"
                  className="bg-bloom-paper border border-bloom-border rounded-2xl p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 id="simplify-input-heading" className="text-base font-bold text-bloom-ink">
                      Source Passage &amp; Level
                    </h2>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handlePasteClipboard()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-bloom-border bg-white hover:bg-bloom-sand text-xs font-semibold text-bloom-ink"
                      >
                        <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Paste text</span>
                      </button>
                      <button
                        type="button"
                        onClick={clearWorkspace}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-bloom-border bg-white hover:bg-bloom-sand text-xs font-semibold text-bloom-ink"
                      >
                        <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Clear</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="simplify-source-textarea" className="sr-only">
                      Text to simplify
                    </label>
                    <textarea
                      id="simplify-source-textarea"
                      rows={5}
                      value={sourceText}
                      onChange={(e) => setSourceText(e.target.value)}
                      placeholder="Paste or type a sentence, paragraph, or passage you want simplified..."
                      className="w-full p-4 rounded-xl border border-bloom-border bg-white text-base leading-relaxed text-bloom-ink resize-y"
                    />
                    <div className="flex items-center justify-between text-xs mt-1.5">
                      <span
                        className={
                          isOverLimit ? "text-red-700 font-semibold" : "text-bloom-muted"
                        }
                      >
                        {charCount.toLocaleString()} /{" "}
                        {MAX_SIMPLIFY_INPUT_CHARS.toLocaleString()} characters
                      </span>
                      {isOverLimit && (
                        <span className="text-red-700 font-semibold">
                          Input exceeds maximum length
                        </span>
                      )}
                    </div>
                  </div>

                  <ModeSelector
                    selectedMode={selectedMode}
                    onSelectMode={setSelectedMode}
                  />

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      disabled={isSimplifying || isOverLimit || !sourceText.trim()}
                      onClick={() => void handleSimplify()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-bloom-teal hover:bg-bloom-teal-dark text-white text-sm font-semibold disabled:opacity-50 transition-colors"
                    >
                      {isSimplifying ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          <span>Simplifying...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" aria-hidden="true" />
                          <span>Simplify text</span>
                        </>
                      )}
                    </button>
                  </div>
                </section>
              );
            }

            if (secId === "comparison_workspace" && activeResult) {
              return (
                <ComparisonWorkspace
                  key="comparison_workspace"
                  result={activeResult}
                  comparison={comparison}
                  isRegenerating={isRegenerating}
                  onRegenerate={(mode) => void handleRegenerate(mode)}
                  onCompare={() => void handleCompare()}
                  onListenResult={(transfer) =>
                    navigate("/voice", { state: { voiceTransfer: transfer } })
                  }
                  onVisualizeResult={(transfer) =>
                    navigate("/visual", { state: { visualTransfer: transfer } })
                  }
                  onQuizResult={(transfer) =>
                    navigate("/quiz", { state: { quizTransfer: transfer } })
                  }
                  onExploreWord={(transfer) =>
                    navigate("/words", { state: { wordsTransfer: transfer } })
                  }
                  onNotesResult={(transfer) =>
                    navigate("/notes", { state: { notesTransfer: transfer } })
                  }
                  onLensResult={(transfer) =>
                    navigate("/lens", { state: { lensTransfer: transfer } })
                  }
                />
              );
            }

            if (
              secId === "vocabulary_concepts" &&
              activeResult &&
              isVisible("vocabulary_concepts")
            ) {
              return (
                <div
                  key="vocabulary_concepts"
                  className="grid grid-cols-1 md:grid-cols-2 gap-6"
                >
                  <VocabularySupportPanel terms={activeResult.difficult_terms} />
                  <ConceptExplanationPanel notes={activeResult.explanation_notes} />
                </div>
              );
            }

            return null;
          })}
        </div>

        {showSideColumn && (
          <div className="lg:col-span-4 space-y-6">
            {isVisible("source_settings") && (
              <SimplifyPreferencesPanel
                preferences={preferences}
                isSaving={isSavingPrefs}
                onUpdate={(patch) => void handleUpdatePrefs(patch)}
              />
            )}

            {isVisible("history") && (
              <SimplifyHistoryPanel
                items={history}
                activeResultId={activeResult?.id ?? null}
                isLoading={isLoadingHistory}
                onOpenResult={(id) => void handleOpenHistory(id)}
                onDeleteResult={(id) => void handleDeleteHistory(id)}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
};
