import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { X } from "lucide-react";
import { CustomizationToolbar } from "@bloom-reader/components/CustomizationToolbar";
import { DocumentLibrary } from "@bloom-reader/components/DocumentLibrary";
import { DocumentUploadZone } from "@bloom-reader/components/DocumentUploadZone";
import { ReaderTopToolbar } from "@bloom-reader/components/ReaderTopToolbar";
import { ReadingWorkspace } from "@bloom-reader/components/ReadingWorkspace";
import { useReaderWorkspace } from "@bloom-reader/hooks/useReaderWorkspace";
import type { ExtractionStatusResponse, ReaderToSimplifyTransfer } from "@bloom-reader/types/reader";
import type { QuizTransfer } from "@bloom-quiz/types/quiz";
import type { NotesTransfer } from "@bloom-notes/api/notesTypes";
import { WebSpeechSynthesisAdapter } from "@bloom-voice/speech_engine/webSpeechAdapter";
import type { WordsTransfer } from "@bloom-words/types/words";
import { StateNotice } from "@frontend/components/ui/WorkspacePrimitives";
import { useDashboardLayout } from "@frontend/contexts/AppearanceContext";

function splitSentences(text: string): string[] {
  return text
    .replace(/\r\n/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export const ReaderWorkspacePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialDocId = searchParams.get("docId");
  const initialPageRaw = searchParams.get("page");
  const initialPage = initialPageRaw ? Number(initialPageRaw) : 1;

  const { layoutMode } = useDashboardLayout("reader");

  const {
    documents,
    allDocumentsCount,
    formatFilter,
    setFormatFilter,
    statusFilter,
    setStatusFilter,
    sortBy,
    setSortBy,
    librarySearch,
    setLibrarySearch,
    isLoadingDocs,
    isUploading,
    uploadProgress,
    uploadError,
    clearUploadError,
    activeJob,
    documentContent,
    currentPage,
    currentPageNumber,
    isLoadingContent,
    preferences,
    isSavingPrefs,
    behavior,
    updateBehavior,
    workspaceError,
    inDocSearchQuery,
    setInDocSearchQuery,
    searchMatches,
    activeMatchIdx,
    jumpToMatch,
    handleUpload,
    openDocument,
    selectPage,
    handleRename,
    handleDelete,
    handleReprocess,
    fetchProcessingDetails,
    handleUpdatePrefs,
    handleResetPrefs,
    handleApplyPreset,
  } = useReaderWorkspace(
    initialDocId,
    Number.isFinite(initialPage) ? initialPage : 1
  );

  // Panels default to reading-first: Settings closed until requested;
  // Library visible only while choosing a doc, collapsing automatically once reading starts!
  const [showLibrary, setShowLibrary] = useState(!initialDocId);
  const [showUpload, setShowUpload] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [focusWorkspace, setFocusWorkspace] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Inline modals for Rename & Processing/OCR Details
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const [detailsModal, setDetailsModal] = useState<ExtractionStatusResponse | null>(null);

  // Embedded BLOOM VOICE state using shared WebSpeechSynthesisAdapter
  const speechRef = useRef<WebSpeechSynthesisAdapter>(new WebSpeechSynthesisAdapter());
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  const [voicePlaying, setVoicePlaying] = useState(false);
  const [voicePaused, setVoicePaused] = useState(false);
  const [voiceRate, setVoiceRate] = useState(0.9);
  const [voiceAutoScroll, setVoiceAutoScroll] = useState(true);
  const [voiceScope, setVoiceScope] = useState<"page" | "selection" | "document">("page");
  const [selectedPassageText, setSelectedPassageText] = useState("");
  const [voiceSentenceIdx, setVoiceSentenceIdx] = useState<number | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const voiceQueueRef = useRef<string[]>([]);

  useEffect(() => () => speechRef.current.cancel(), []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isFullscreen) setIsFullscreen(false);
        else if (focusWorkspace) setFocusWorkspace(false);
        else if (renameModalOpen) setRenameModalOpen(false);
        else if (detailsModal) setDetailsModal(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [detailsModal, focusWorkspace, isFullscreen, renameModalOpen]);

  // Collapse library when a document is opened (focus on reading canvas!)
  const handleOpenDocAndFocus = async (documentId: string) => {
    speechRef.current.cancel();
    setVoicePlaying(false);
    setVoiceSentenceIdx(null);
    await openDocument(documentId, 1);
    setShowLibrary(false);
    setShowUpload(false);
  };

  // Also collapse upload modal once upload completes and opens a document
  useEffect(() => {
    if (documentContent && activeJob?.status === "completed") {
      setShowUpload(false);
      setShowLibrary(false);
    }
  }, [activeJob?.status, documentContent]);

  const stopVoice = useCallback(() => {
    speechRef.current.cancel();
    voiceQueueRef.current = [];
    setVoicePlaying(false);
    setVoicePaused(false);
    setVoiceSentenceIdx(null);
  }, []);

  const speakQueueAt = useCallback(
    (sentences: string[], idx: number, rate: number) => {
      if (idx >= sentences.length) {
        setVoicePlaying(false);
        setVoicePaused(false);
        setVoiceSentenceIdx(null);
        return;
      }
      setVoicePlaying(true);
      setVoicePaused(false);
      setVoiceSentenceIdx(idx);
      speechRef.current.speakSentence({
        text: sentences[idx],
        rate,
        pitch: 1,
        volume: 1,
        onEnd: () => {
          speakQueueAt(sentences, idx + 1, rate);
        },
        onError: (msg) => {
          setVoiceError(msg);
          setVoicePlaying(false);
          setVoicePaused(false);
        },
      });
    },
    []
  );

  const startVoicePlayback = useCallback(
    (overrideText?: string) => {
      setVoiceError(null);
      const sourceText =
        overrideText ||
        (voiceScope === "selection" && selectedPassageText
          ? selectedPassageText
          : voiceScope === "document" && documentContent
          ? documentContent.extracted_text
          : currentPage?.extracted_text || "");
      const sentences = splitSentences(sourceText);
      if (sentences.length === 0) {
        setVoiceError("No readable text available on this view.");
        return;
      }
      voiceQueueRef.current = sentences;
      setIsVoiceOpen(true);
      speakQueueAt(sentences, 0, voiceRate);
    },
    [currentPage?.extracted_text, documentContent, selectedPassageText, speakQueueAt, voiceRate, voiceScope]
  );

  const handleVoicePlayPause = () => {
    if (!voicePlaying) {
      startVoicePlayback();
      return;
    }
    if (voicePaused) {
      speechRef.current.resume();
      setVoicePaused(false);
    } else {
      speechRef.current.pause();
      setVoicePaused(true);
    }
  };

  const handleVoiceRepeatSentence = () => {
    if (voiceSentenceIdx === null || voiceQueueRef.current.length === 0) return;
    speakQueueAt(voiceQueueRef.current, voiceSentenceIdx, voiceRate);
  };

  const activeVoiceSentence =
    voicePlaying &&
    voiceSentenceIdx !== null &&
    voiceQueueRef.current[voiceSentenceIdx]
      ? voiceQueueRef.current[voiceSentenceIdx]
      : null;

  const totalPages = documentContent
    ? Math.max(documentContent.page_count, documentContent.pages.length)
    : 0;

  const handleInspectDetails = async (docId: string) => {
    const info = await fetchProcessingDetails(docId);
    if (info) setDetailsModal(info);
  };

  const containerShellClass = isFullscreen
    ? "fixed inset-0 z-50 overflow-y-auto bg-[#FFF8EE] p-4 sm:p-6 space-y-4"
    : layoutMode === "spacious"
    ? "space-y-6"
    : layoutMode === "compact"
    ? "space-y-3"
    : "space-y-4";

  return (
    <div className={containerShellClass}>
      {/* Part 1: Compact Reading-First Top Toolbar */}
      <ReaderTopToolbar
        documentContent={documentContent}
        documentCount={allDocumentsCount}
        currentPageNumber={currentPageNumber}
        totalPages={totalPages}
        onSelectPage={(p) => {
          stopVoice();
          void selectPage(p);
        }}
        showLibrary={showLibrary}
        onToggleLibrary={() => {
          setFocusWorkspace(false);
          setShowLibrary((v) => !v);
        }}
        onOpenUpload={() => {
          setFocusWorkspace(false);
          setShowUpload((v) => !v);
        }}
        showSettings={showSettings}
        onToggleSettings={() => setShowSettings((v) => !v)}
        isFocusWorkspace={focusWorkspace}
        onToggleFocusWorkspace={() => {
          setFocusWorkspace((prev) => {
            const next = !prev;
            if (next) {
              setShowLibrary(false);
              setShowUpload(false);
            }
            return next;
          });
        }}
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => setIsFullscreen((v) => !v)}
        searchQuery={inDocSearchQuery}
        onSearchQueryChange={setInDocSearchQuery}
        searchMatches={searchMatches}
        activeMatchIdx={activeMatchIdx}
        onJumpToMatch={jumpToMatch}
        voiceSupported={speechRef.current.isSupported()}
        isVoiceOpen={isVoiceOpen}
        onToggleVoiceBar={() => setIsVoiceOpen((v) => !v)}
        voicePlaying={voicePlaying}
        voicePaused={voicePaused}
        voiceRate={voiceRate}
        onVoiceRateChange={(r) => {
          setVoiceRate(r);
          if (voicePlaying && voiceSentenceIdx !== null && voiceQueueRef.current.length > 0) {
            speakQueueAt(voiceQueueRef.current, voiceSentenceIdx, r);
          }
        }}
        voiceAutoScroll={voiceAutoScroll}
        onVoiceAutoScrollChange={setVoiceAutoScroll}
        voiceScope={voiceScope}
        onVoiceScopeChange={setVoiceScope}
        hasSelection={Boolean(selectedPassageText)}
        onVoicePlayPause={handleVoicePlayPause}
        onVoiceStop={stopVoice}
        onVoiceRepeatSentence={handleVoiceRepeatSentence}
        voiceActiveSentenceLabel={
          voiceSentenceIdx !== null && voiceQueueRef.current.length > 0
            ? `Sentence ${voiceSentenceIdx + 1} of ${voiceQueueRef.current.length}`
            : null
        }
        voiceError={voiceError}
        onOpenDetails={() => {
          if (documentContent) void handleInspectDetails(documentContent.document_id);
        }}
        onStartRename={() => {
          if (documentContent) {
            setRenameDraft(documentContent.original_filename);
            setRenameModalOpen(true);
          }
        }}
        onReprocess={() => {
          if (documentContent) void handleReprocess(documentContent.document_id);
        }}
        onOpenFullVoice={() => {
          if (!documentContent || !currentPage) return;
          navigate("/voice", {
            state: {
              voiceTransfer: {
                source_type: "reader_document",
                source_document_id: documentContent.document_id,
                source_page_number: currentPage.page_number,
                session_title: `${documentContent.original_filename} (Page ${currentPage.page_number})`,
                source_text: selectedPassageText || currentPage.extracted_text,
              },
            },
          });
        }}
        onOpenFullSimplify={() => {
          if (!documentContent || !currentPage) return;
          const transfer: ReaderToSimplifyTransfer = {
            source_text: selectedPassageText || currentPage.extracted_text,
            source_document_id: documentContent.document_id,
            source_page_number: currentPage.page_number,
            source_section_id: currentPage.section_id,
            document_filename: documentContent.original_filename,
          };
          navigate("/simplify", { state: { readerTransfer: transfer } });
        }}
        onOpenFullLens={() => {
          if (!documentContent || !currentPage) return;
          navigate("/lens", {
            state: {
              lensTransfer: {
                source_type: selectedPassageText ? "selected_text" : "reader_page",
                source_id: documentContent.document_id,
                page_number: currentPage.page_number,
                title: `${documentContent.original_filename} (p.${currentPage.page_number})`,
                source_text: selectedPassageText || currentPage.extracted_text,
              },
            },
          });
        }}
      />

      {workspaceError && <StateNotice variant="error" message={workspaceError} />}

      {/* Compact Collapsible Upload Zone */}
      {showUpload && !focusWorkspace && (
        <DocumentUploadZone
          isUploading={isUploading}
          uploadProgress={uploadProgress}
          activeJob={activeJob}
          error={uploadError}
          onUpload={handleUpload}
          onClearError={clearUploadError}
          onClose={() => setShowUpload(false)}
        />
      )}

      {/* Separate Collapsible Document Library Drawer/View */}
      {showLibrary && !focusWorkspace && (
        <DocumentLibrary
          documents={documents}
          selectedDocumentId={documentContent?.document_id ?? null}
          isLoading={isLoadingDocs}
          onOpenDocument={(id) => void handleOpenDocAndFocus(id)}
          onRenameDocument={handleRename}
          onDeleteDocument={(id) => void handleDelete(id)}
          onReprocessDocument={(id) => {
            setShowUpload(true);
            void handleReprocess(id);
          }}
          onInspectDocument={(id) => void handleInspectDetails(id)}
          formatFilter={formatFilter}
          onFormatFilterChange={setFormatFilter}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          sortBy={sortBy}
          onSortByChange={setSortBy}
          searchQuery={librarySearch}
          onSearchQueryChange={setLibrarySearch}
          onClose={documentContent ? () => setShowLibrary(false) : undefined}
        />
      )}

      {/* Part 2 & 3: Main Centered Reading Canvas + Optional Collapsible Settings Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div
          className={
            showSettings ? "lg:col-span-8 xl:col-span-9" : "lg:col-span-12"
          }
        >
          <ReadingWorkspace
            documentContent={documentContent}
            recentDocuments={documents}
            currentPage={currentPage}
            currentPageNumber={currentPageNumber}
            isLoadingContent={isLoadingContent}
            preferences={preferences}
            scrollMode={behavior.scrollMode}
            paragraphSpacing={behavior.paragraphSpacing}
            reduceDistractions={behavior.reduceDistractions || focusWorkspace}
            autoScrollEnabled={behavior.autoScrollEnabled}
            autoScrollSpeed={behavior.autoScrollSpeed}
            searchQuery={inDocSearchQuery}
            activeSearchMatch={searchMatches[activeMatchIdx] ?? null}
            activeVoiceSentence={activeVoiceSentence}
            onSelectPage={(p) => {
              stopVoice();
              void selectPage(p);
            }}
            onOpenDocument={(id) => void handleOpenDocAndFocus(id)}
            onOpenUpload={() => {
              setFocusWorkspace(false);
              setShowUpload(true);
            }}
            onOpenLibrary={() => {
              setFocusWorkspace(false);
              setShowLibrary(true);
            }}
            onSpeakSelection={(text) => startVoicePlayback(text)}
            onSelectionChange={setSelectedPassageText}
            onSimplifyPassage={(transfer) =>
              navigate("/simplify", { state: { readerTransfer: transfer } })
            }
            onQuizPassage={(transfer: QuizTransfer) =>
              navigate("/quiz", { state: { quizTransfer: transfer } })
            }
            onExploreWord={(transfer: WordsTransfer) =>
              navigate("/words", { state: { wordsTransfer: transfer } })
            }
            onNotesPassage={(transfer: NotesTransfer) =>
              navigate("/notes", { state: { notesTransfer: transfer } })
            }
          />
        </div>

        {showSettings && (
          <div className="lg:col-span-4 xl:col-span-3">
            <CustomizationToolbar
              preferences={preferences}
              scrollMode={behavior.scrollMode}
              paragraphSpacing={behavior.paragraphSpacing}
              reduceDistractions={behavior.reduceDistractions}
              autoScrollEnabled={behavior.autoScrollEnabled}
              autoScrollSpeed={behavior.autoScrollSpeed}
              isSaving={isSavingPrefs}
              onUpdate={(patch) => void handleUpdatePrefs(patch)}
              onUpdateBehavior={updateBehavior}
              onApplyPreset={(presetId) => void handleApplyPreset(presetId)}
              onReset={() => void handleResetPrefs()}
              onClose={() => setShowSettings(false)}
            />
          </div>
        )}
      </div>

      {/* Rename Modal */}
      {renameModalOpen && documentContent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rename-doc-modal-title"
          className="fixed inset-0 z-50 bg-[#384553]/40 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#D4DFD9] bg-[#FFFDF9] p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="rename-doc-modal-title" className="text-base font-bold text-[#384553]">
                Rename Document
              </h2>
              <button
                type="button"
                aria-label="Close rename dialog"
                onClick={() => setRenameModalOpen(false)}
                className="rounded-lg p-1 text-[#566675] hover:bg-[#FFF8EE]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              aria-label="New document name"
              className="w-full rounded-xl border border-[#D4DFD9] bg-white px-3 py-2 text-sm text-[#384553]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameModalOpen(false)}
                className="rounded-xl border border-[#D4DFD9] px-3.5 py-1.5 text-xs font-semibold text-[#384553]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const clean = renameDraft.trim();
                  if (!clean) return;
                  void handleRename(documentContent.document_id, clean).then((ok) => {
                    if (ok) setRenameModalOpen(false);
                  });
                }}
                className="rounded-xl bg-[#719D91] px-4 py-1.5 text-xs font-semibold text-white"
              >
                Save Name
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Processing & OCR Details Modal */}
      {detailsModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="details-doc-modal-title"
          className="fixed inset-0 z-50 bg-[#384553]/40 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#D4DFD9] bg-[#FFFDF9] p-5 shadow-xl space-y-3 text-xs text-[#384553]">
            <div className="flex items-center justify-between">
              <h2 id="details-doc-modal-title" className="text-base font-bold">
                Processing & OCR Details
              </h2>
              <button
                type="button"
                aria-label="Close details dialog"
                onClick={() => setDetailsModal(null)}
                className="rounded-lg p-1 text-[#566675] hover:bg-[#FFF8EE]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="rounded-xl border border-[#D4DFD9] bg-[#FFF8EE] p-3 space-y-1.5">
              <p><strong>Processing Status:</strong> {detailsModal.processing_status}</p>
              <p><strong>Extraction Status:</strong> {detailsModal.extraction_status}</p>
              <p><strong>Pages / Slides:</strong> {detailsModal.page_count}</p>
              {detailsModal.latest_job && (
                <>
                  <p><strong>Latest Stage:</strong> {detailsModal.latest_job.processing_stage}</p>
                  <p><strong>Progress:</strong> {detailsModal.latest_job.progress_percentage}%</p>
                  <p><strong>Attempts:</strong> {detailsModal.latest_job.attempt_count}</p>
                  {detailsModal.latest_job.error_message && (
                    <p className="text-red-700"><strong>Error:</strong> {detailsModal.latest_job.error_message}</p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
