import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError } from "@frontend/api/client";
import {
  deleteDocument,
  getDocumentContent,
  getDocumentPage,
  getExtractionJob,
  getExtractionStatus,
  getReadingPreferences,
  listDocuments,
  renameDocument,
  reprocessDocument,
  resetReadingPreferences,
  updateReadingPreferences,
  uploadDocument,
} from "@bloom-reader/api/readerApi";
import type {
  DocumentContentResponse,
  DocumentMetadata,
  DocumentPage,
  ExtractionJob,
  ExtractionStatusResponse,
  LibrarySortBy,
  ReaderPresetId,
  ReaderScrollMode,
  ReaderSearchMatch,
  ReadingPreferenceUpdate,
  ReadingPreferences,
} from "@bloom-reader/types/reader";
import {
  blockToPlainText,
  parseStructuredDocumentBlocks,
} from "@bloom-reader/utils/documentFormatter";

const DEFAULT_LOCAL_PREFS: ReadingPreferences = {
  id: "",
  user_id: "",
  preferred_font_family: "Atkinson Hyperlegible",
  font_size: 18,
  font_weight: 400,
  line_spacing: 1.6,
  letter_spacing: 0.04,
  word_spacing: 0.12,
  text_alignment: "left",
  paragraph_width: 70,
  text_color: "#1F2937",
  background_color: "#FDF8EE",
  reading_ruler_enabled: false,
  reading_focus_mode: "none",
  keyword_highlighting_enabled: false,
  updated_at: "",
};

const READER_PRESET_PATCHES: Record<ReaderPresetId, ReadingPreferenceUpdate> = {
  comfortable: {
    preferred_font_family: "Atkinson Hyperlegible",
    font_size: 18,
    font_weight: 400,
    line_spacing: 1.7,
    letter_spacing: 0.04,
    word_spacing: 0.12,
    paragraph_width: 70,
    reading_ruler_enabled: false,
    reading_focus_mode: "none",
    keyword_highlighting_enabled: false,
    background_color: "#FDF8EE",
    text_color: "#1F2937",
  },
  wide_spacing: {
    font_size: 19,
    line_spacing: 2.1,
    letter_spacing: 0.1,
    word_spacing: 0.24,
    paragraph_width: 65,
  },
  focus_reading: {
    reading_ruler_enabled: true,
    reading_focus_mode: "paragraph",
    paragraph_width: 60,
    line_spacing: 1.9,
  },
  large_text: {
    font_size: 24,
    font_weight: 500,
    line_spacing: 1.8,
    letter_spacing: 0.05,
    word_spacing: 0.16,
    paragraph_width: 55,
  },
  low_distraction: {
    preferred_font_family: "Lexend",
    font_size: 19,
    line_spacing: 1.85,
    letter_spacing: 0.06,
    word_spacing: 0.16,
    paragraph_width: 62,
    reading_focus_mode: "line",
    keyword_highlighting_enabled: false,
    background_color: "#FFFDF9",
    text_color: "#1F2937",
  },
};

const UI_BEHAVIOR_KEY = "lexi_bloom_reader_behavior_v2";

interface ReaderBehaviorPrefs {
  scrollMode: ReaderScrollMode;
  paragraphSpacing: number;
  reduceDistractions: boolean;
  autoScrollEnabled: boolean;
  autoScrollSpeed: number;
}

function loadBehaviorPrefs(): ReaderBehaviorPrefs {
  try {
    const raw = window.localStorage.getItem(UI_BEHAVIOR_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        scrollMode: parsed.scrollMode === "continuous" ? "continuous" : "paginated",
        paragraphSpacing:
          typeof parsed.paragraphSpacing === "number" ? parsed.paragraphSpacing : 1.25,
        reduceDistractions: Boolean(parsed.reduceDistractions),
        autoScrollEnabled: Boolean(parsed.autoScrollEnabled),
        autoScrollSpeed:
          typeof parsed.autoScrollSpeed === "number" ? parsed.autoScrollSpeed : 1,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    scrollMode: "paginated",
    paragraphSpacing: 1.25,
    reduceDistractions: false,
    autoScrollEnabled: false,
    autoScrollSpeed: 1,
  };
}

export function useReaderWorkspace(initialDocId?: string | null, initialPage?: number) {
  const [documents, setDocuments] = useState<DocumentMetadata[]>([]);
  const [formatFilter, setFormatFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState<LibrarySortBy>("recently_opened");
  const [librarySearch, setLibrarySearch] = useState("");
  const [isLoadingDocs, setIsLoadingDocs] = useState(true);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<ExtractionJob | null>(null);

  const [documentContent, setDocumentContent] =
    useState<DocumentContentResponse | null>(null);
  const [currentPage, setCurrentPage] = useState<DocumentPage | null>(null);
  const [currentPageNumber, setCurrentPageNumber] = useState(1);
  const [isLoadingContent, setIsLoadingContent] = useState(false);

  const [preferences, setPreferences] =
    useState<ReadingPreferences>(DEFAULT_LOCAL_PREFS);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [behavior, setBehavior] = useState<ReaderBehaviorPrefs>(loadBehaviorPrefs);
  const [inDocSearchQuery, setInDocSearchQuery] = useState("");
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);

  const pollTimerRef = useRef<number | null>(null);

  const updateBehavior = useCallback((patch: Partial<ReaderBehaviorPrefs>) => {
    setBehavior((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(UI_BEHAVIOR_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => stopPolling(), [stopPolling]);

  const refreshDocuments = useCallback(async (fmt?: string, st?: string) => {
    setIsLoadingDocs(true);
    try {
      const res = await listDocuments({
        page: 1,
        pageSize: 50,
        format: fmt || undefined,
        processingStatus: st || undefined,
      });
      setDocuments(res.items);
    } catch (err) {
      setWorkspaceError(
        err instanceof ApiError ? err.message : "Failed to load document library."
      );
    } finally {
      setIsLoadingDocs(false);
    }
  }, []);

  const openDocument = useCallback(
    async (documentId: string, targetPage = 1) => {
      setIsLoadingContent(true);
      setWorkspaceError(null);
      try {
        const content = await getDocumentContent(documentId);
        setDocumentContent(content);
        const validPage = Math.max(
          1,
          Math.min(targetPage, Math.max(1, content.pages.length))
        );
        setCurrentPageNumber(validPage);
        const found =
          content.pages.find((p) => p.page_number === validPage) ??
          content.pages[0] ??
          null;
        setCurrentPage(found);
        setInDocSearchQuery("");
        setActiveMatchIdx(0);
        // Update local last_opened_at snapshot immediately for responsive sorting
        const nowIso = new Date().toISOString();
        setDocuments((prev) =>
          prev.map((d) =>
            d.id === documentId ? { ...d, last_opened_at: nowIso } : d
          )
        );
      } catch (err) {
        setWorkspaceError(
          err instanceof ApiError
            ? err.message
            : "Unable to load document content."
        );
      } finally {
        setIsLoadingContent(false);
      }
    },
    []
  );

  const selectPage = useCallback(
    async (pageNumber: number) => {
      if (!documentContent) return;
      setCurrentPageNumber(pageNumber);
      const cached = documentContent.pages.find(
        (p) => p.page_number === pageNumber
      );
      if (cached) {
        setCurrentPage(cached);
        return;
      }
      try {
        const fetched = await getDocumentPage(
          documentContent.document_id,
          pageNumber
        );
        setCurrentPage(fetched);
      } catch (err) {
        setWorkspaceError(
          err instanceof ApiError ? err.message : "Unable to load page."
        );
      }
    },
    [documentContent]
  );

  const pollJobUntilDone = useCallback(
    (jobId: string, documentId: string) => {
      stopPolling();
      const poll = async () => {
        try {
          const job = await getExtractionJob(jobId);
          setActiveJob(job);
          if (job.status === "completed") {
            await refreshDocuments(formatFilter, statusFilter);
            await openDocument(documentId, 1);
            return;
          }
          if (job.status === "failed") {
            await refreshDocuments(formatFilter, statusFilter);
            return;
          }
          pollTimerRef.current = window.setTimeout(poll, 1200);
        } catch {
          // Stop polling silently on transient unmount/auth change
        }
      };
      void poll();
    },
    [formatFilter, openDocument, refreshDocuments, statusFilter, stopPolling]
  );

  useEffect(() => {
    void refreshDocuments(formatFilter, statusFilter);
  }, [formatFilter, refreshDocuments, statusFilter]);

  useEffect(() => {
    getReadingPreferences()
      .then((prefs) => setPreferences(prefs))
      .catch(() => {
        // Retain safe defaults
      });
  }, []);

  useEffect(() => {
    if (initialDocId) {
      void openDocument(initialDocId, initialPage ?? 1);
    }
  }, [initialDocId, initialPage, openDocument]);

  const handleUpload = useCallback(
    async (file: File, ocrLanguage?: string): Promise<boolean> => {
      setIsUploading(true);
      setUploadProgress(0);
      setUploadError(null);
      setActiveJob(null);
      try {
        const res = await uploadDocument(file, ocrLanguage, setUploadProgress);
        await refreshDocuments(formatFilter, statusFilter);
        pollJobUntilDone(res.job_id, res.document.id);
        return true;
      } catch (err) {
        setUploadError(
          err instanceof ApiError
            ? err.message
            : "Document upload failed. Please check the file and try again."
        );
        return false;
      } finally {
        setIsUploading(false);
      }
    },
    [formatFilter, pollJobUntilDone, refreshDocuments, statusFilter]
  );

  const handleRename = useCallback(
    async (documentId: string, filename: string): Promise<boolean> => {
      setWorkspaceError(null);
      try {
        const updated = await renameDocument(documentId, filename);
        setDocuments((prev) =>
          prev.map((d) => (d.id === documentId ? updated : d))
        );
        setDocumentContent((prev) =>
          prev && prev.document_id === documentId
            ? { ...prev, original_filename: updated.original_filename }
            : prev
        );
        return true;
      } catch (err) {
        setWorkspaceError(
          err instanceof ApiError ? err.message : "Failed to rename document."
        );
        return false;
      }
    },
    []
  );

  const handleDelete = useCallback(
    async (documentId: string) => {
      setWorkspaceError(null);
      try {
        await deleteDocument(documentId);
        if (documentContent?.document_id === documentId) {
          setDocumentContent(null);
          setCurrentPage(null);
        }
        await refreshDocuments(formatFilter, statusFilter);
      } catch (err) {
        setWorkspaceError(
          err instanceof ApiError ? err.message : "Failed to delete document."
        );
      }
    },
    [documentContent?.document_id, formatFilter, refreshDocuments, statusFilter]
  );

  const handleReprocess = useCallback(
    async (documentId: string, ocrLanguage?: string) => {
      setWorkspaceError(null);
      try {
        const res = await reprocessDocument(documentId, ocrLanguage);
        pollJobUntilDone(res.job_id, documentId);
      } catch (err) {
        setWorkspaceError(
          err instanceof ApiError
            ? err.message
            : "Unable to queue document reprocessing."
        );
      }
    },
    [pollJobUntilDone]
  );

  const fetchProcessingDetails = useCallback(
    async (documentId: string): Promise<ExtractionStatusResponse | null> => {
      try {
        return await getExtractionStatus(documentId);
      } catch (err) {
        setWorkspaceError(
          err instanceof ApiError
            ? err.message
            : "Could not load processing details."
        );
        return null;
      }
    },
    []
  );

  const handleUpdatePrefs = useCallback(
    async (patch: ReadingPreferenceUpdate) => {
      setPreferences((prev) => ({ ...prev, ...patch }));
      setIsSavingPrefs(true);
      try {
        const saved = await updateReadingPreferences(patch);
        setPreferences(saved);
      } catch (err) {
        setWorkspaceError(
          err instanceof ApiError
            ? err.message
            : "Failed to save reading preferences."
        );
      } finally {
        setIsSavingPrefs(false);
      }
    },
    []
  );

  const handleResetPrefs = useCallback(async () => {
    setIsSavingPrefs(true);
    try {
      const saved = await resetReadingPreferences();
      setPreferences(saved);
      updateBehavior({
        scrollMode: "paginated",
        paragraphSpacing: 1.25,
        reduceDistractions: false,
        autoScrollEnabled: false,
        autoScrollSpeed: 1,
      });
    } catch (err) {
      setWorkspaceError(
        err instanceof ApiError
          ? err.message
          : "Failed to reset reading preferences."
      );
    } finally {
      setIsSavingPrefs(false);
    }
  }, [updateBehavior]);

  const handleApplyPreset = useCallback(
    async (presetId: ReaderPresetId) => {
      const patch = READER_PRESET_PATCHES[presetId];
      if (!patch) return;
      if (presetId === "low_distraction" || presetId === "focus_reading") {
        updateBehavior({ reduceDistractions: presetId === "low_distraction" });
      } else if (presetId === "comfortable") {
        updateBehavior({ reduceDistractions: false, paragraphSpacing: 1.25 });
      }
      await handleUpdatePrefs(patch);
    },
    [handleUpdatePrefs, updateBehavior]
  );

  const sortedDocuments = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    const list = q
      ? documents.filter(
          (d) =>
            d.original_filename.toLowerCase().includes(q) ||
            d.original_format.toLowerCase().includes(q) ||
            d.id.toLowerCase().includes(q)
        )
      : [...documents];

    list.sort((a, b) => {
      if (sortBy === "alphabetical") {
        return a.original_filename.localeCompare(b.original_filename);
      }
      if (sortBy === "recently_opened") {
        const aTime = Date.parse(a.last_opened_at || a.updated_at || a.created_at);
        const bTime = Date.parse(b.last_opened_at || b.updated_at || b.created_at);
        return bTime - aTime;
      }
      return Date.parse(b.created_at) - Date.parse(a.created_at);
    });
    return list;
  }, [documents, librarySearch, sortBy]);

  // Cross-page search inside the currently open document
  const searchMatches: ReaderSearchMatch[] = useMemo(() => {
    const q = inDocSearchQuery.trim().toLowerCase();
    if (!q || !documentContent) return [];
    const matches: ReaderSearchMatch[] = [];
    for (const page of documentContent.pages) {
      const blocks = parseStructuredDocumentBlocks(page.extracted_text);
      blocks.forEach((blk, blockIndex) => {
        const plain = blockToPlainText(blk);
        if (plain.toLowerCase().includes(q)) {
          matches.push({
            pageNumber: page.page_number,
            blockIndex,
            snippet: plain.slice(0, 110),
          });
        }
      });
    }
    return matches;
  }, [documentContent, inDocSearchQuery]);

  const jumpToMatch = useCallback(
    (index: number) => {
      if (searchMatches.length === 0) return;
      const wrapped =
        ((index % searchMatches.length) + searchMatches.length) %
        searchMatches.length;
      setActiveMatchIdx(wrapped);
      const target = searchMatches[wrapped];
      if (target && target.pageNumber !== currentPageNumber) {
        void selectPage(target.pageNumber);
      }
    },
    [currentPageNumber, searchMatches, selectPage]
  );

  return {
    documents: sortedDocuments,
    allDocumentsCount: documents.length,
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
    clearUploadError: () => setUploadError(null),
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
    setInDocSearchQuery: (q: string) => {
      setInDocSearchQuery(q);
      setActiveMatchIdx(0);
    },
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
  };
}
