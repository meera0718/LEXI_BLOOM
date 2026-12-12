import { useCallback, useEffect, useState } from "react";
import type { ReaderToSimplifyTransfer } from "@bloom-reader/types/reader";
import { ApiError } from "@frontend/api/client";
import {
  compareResult,
  deleteHistoryItem,
  getSimplificationResult,
  getSimplifyPreferences,
  listSimplifyHistory,
  regenerateResult,
  submitSimplification,
  updateSimplifyPreferences,
} from "@bloom-simplify/api/simplifyApi";
import type {
  SimplificationCompareResponse,
  SimplificationHistoryItem,
  SimplificationMode,
  SimplificationPreferenceUpdate,
  SimplificationPreferences,
  SimplificationResult,
} from "@bloom-simplify/types/simplify";

export const MAX_SIMPLIFY_INPUT_CHARS = 12000;

const DEFAULT_SIMPLIFY_PREFS: SimplificationPreferences = {
  id: "",
  user_id: "",
  default_simplification_mode: "simple",
  preserve_technical_terms: true,
  include_vocabulary_support: true,
  include_concept_explanations: true,
  preferred_output_style: "paragraphs",
  updated_at: "",
};

export function useSimplifyWorkspace(readerTransfer?: ReaderToSimplifyTransfer | null) {
  const [sourceText, setSourceText] = useState(
    readerTransfer?.source_text ?? ""
  );
  const [selectedMode, setSelectedMode] =
    useState<SimplificationMode>("simple");
  const [sourceContext, setSourceContext] =
    useState<ReaderToSimplifyTransfer | null>(readerTransfer ?? null);

  const [isSimplifying, setIsSimplifying] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeResult, setActiveResult] =
    useState<SimplificationResult | null>(null);
  const [comparison, setComparison] =
    useState<SimplificationCompareResponse | null>(null);

  const [history, setHistory] = useState<SimplificationHistoryItem[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);

  const [preferences, setPreferences] = useState<SimplificationPreferences>(
    DEFAULT_SIMPLIFY_PREFS
  );
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);

  useEffect(() => {
    if (readerTransfer) {
      setSourceText(readerTransfer.source_text);
      setSourceContext(readerTransfer);
      setError(null);
    }
  }, [readerTransfer]);

  const refreshHistory = useCallback(async () => {
    setIsLoadingHistory(true);
    try {
      const res = await listSimplifyHistory({ page: 1, pageSize: 30 });
      setHistory(res.items);
    } catch {
      // Surface API errors on explicit actions
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    void refreshHistory();
    getSimplifyPreferences()
      .then((prefs) => {
        setPreferences(prefs);
        setSelectedMode(prefs.default_simplification_mode);
      })
      .catch(() => {
        // Use safe defaults
      });
  }, [refreshHistory]);

  const handleSimplify = useCallback(async () => {
    const trimmed = sourceText.trim();
    if (trimmed.length < 3) {
      setError("Please enter or paste at least 3 characters to simplify.");
      return;
    }
    if (trimmed.length > MAX_SIMPLIFY_INPUT_CHARS) {
      setError(
        `Passage exceeds the maximum length of ${MAX_SIMPLIFY_INPUT_CHARS.toLocaleString()} characters.`
      );
      return;
    }

    setIsSimplifying(true);
    setError(null);
    setComparison(null);

    try {
      const res = await submitSimplification({
        source_text: trimmed,
        simplification_mode: selectedMode,
        source_type: sourceContext ? "reader_passage" : "text",
        source_document_id: sourceContext?.source_document_id ?? null,
        source_page_number: sourceContext?.source_page_number ?? null,
        source_section_id: sourceContext?.source_section_id ?? null,
      });
      if (res.result) {
        setActiveResult(res.result);
      }
      await refreshHistory();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Simplification failed. Please try again."
      );
    } finally {
      setIsSimplifying(false);
    }
  }, [refreshHistory, selectedMode, sourceContext, sourceText]);

  const handleCompare = useCallback(async () => {
    if (!activeResult) return;
    try {
      const comp = await compareResult(activeResult.id);
      setComparison(comp);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load paragraph comparison."
      );
    }
  }, [activeResult]);

  const handleRegenerate = useCallback(
    async (mode: SimplificationMode) => {
      if (!activeResult) return;
      setIsRegenerating(true);
      setError(null);
      try {
        const res = await regenerateResult(activeResult.id, mode);
        if (res.result) {
          setActiveResult(res.result);
          setComparison(null);
        }
        await refreshHistory();
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Regeneration failed. Please try again."
        );
      } finally {
        setIsRegenerating(false);
      }
    },
    [activeResult, refreshHistory]
  );

  const handleOpenHistory = useCallback(async (resultId: string) => {
    setError(null);
    setComparison(null);
    try {
      const res = await getSimplificationResult(resultId);
      setActiveResult(res);
      setSourceText(res.original_text);
      setSelectedMode(res.simplification_mode as SimplificationMode);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load saved simplification."
      );
    }
  }, []);

  const handleDeleteHistory = useCallback(
    async (resultId: string) => {
      setError(null);
      try {
        await deleteHistoryItem(resultId);
        if (activeResult?.id === resultId) {
          setActiveResult(null);
          setComparison(null);
        }
        await refreshHistory();
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Failed to delete saved simplification."
        );
      }
    },
    [activeResult?.id, refreshHistory]
  );

  const handleUpdatePrefs = useCallback(
    async (patch: SimplificationPreferenceUpdate) => {
      setPreferences((prev) => ({ ...prev, ...patch }));
      setIsSavingPrefs(true);
      try {
        const saved = await updateSimplifyPreferences(patch);
        setPreferences(saved);
        if (patch.default_simplification_mode) {
          setSelectedMode(patch.default_simplification_mode);
        }
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Failed to save simplification preferences."
        );
      } finally {
        setIsSavingPrefs(false);
      }
    },
    []
  );

  const clearWorkspace = useCallback(() => {
    setSourceText("");
    setSourceContext(null);
    setActiveResult(null);
    setComparison(null);
    setError(null);
  }, []);

  return {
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
  };
}
