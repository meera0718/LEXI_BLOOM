import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import type { VisualTransfer } from "@bloom-visual/types/visual";
import {
  attachEntryToCollection,
  createCollection,
  createFlashcardSession,
  createManualVocabularyEntry,
  deleteCollection,
  deleteVocabularyEntry,
  exploreWord,
  getFlashcardSession,
  getVocabularyEntry,
  getVocabularyStatistics,
  listCollections,
  listDueReviews,
  listVocabularyEntries,
  saveVocabularyEntry,
  submitFlashcardReview,
  updateVocabularyEntry,
} from "@bloom-words/api/wordsApi";
import { FlashcardsWorkspace } from "@bloom-words/components/FlashcardsWorkspace";
import { VocabularyBankPanel } from "@bloom-words/components/VocabularyBankPanel";
import { WordExplorerPanel } from "@bloom-words/components/WordExplorerPanel";
import { WordsDashboard } from "@bloom-words/components/WordsDashboard";
import type {
  FlashcardSession,
  VocabularyCollection,
  VocabularyEntry,
  VocabularyReviewRecord,
  VocabularyStatistics,
  WordsTransfer,
} from "@bloom-words/types/words";
import { StateNotice, WorkspaceHeader } from "@frontend/components/ui/WorkspacePrimitives";
import { useDashboardLayout } from "@frontend/contexts/AppearanceContext";
import { ApiError } from "@frontend/api/client";

type WordsTab = "dashboard" | "explorer" | "bank" | "flashcards";

export const WordsWorkspacePage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const deepLinkedEntryId = searchParams.get("entryId");
  const deepLinkedSessionId = searchParams.get("sessionId");
  const transfer = (location.state as { wordsTransfer?: WordsTransfer } | null)?.wordsTransfer;

  const { layoutMode, isVisible } = useDashboardLayout("words");
  const [tab, setTab] = useState<WordsTab>(transfer ? "explorer" : "dashboard");
  const [stats, setStats] = useState<VocabularyStatistics | null>(null);
  const [recentEntries, setRecentEntries] = useState<VocabularyEntry[]>([]);
  const [bankEntries, setBankEntries] = useState<VocabularyEntry[]>([]);
  const [dueEntries, setDueEntries] = useState<VocabularyEntry[]>([]);
  const [collections, setCollections] = useState<VocabularyCollection[]>([]);
  const [activeEntry, setActiveEntry] = useState<VocabularyEntry | null>(null);
  const [activeSession, setActiveSession] = useState<FlashcardSession | null>(null);
  const [lastReview, setLastReview] = useState<VocabularyReviewRecord | null>(null);

  const [bankSearch, setBankSearch] = useState("");
  const [filterCollectionId, setFilterCollectionId] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [difficultOnly, setDifficultOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [exploring, setExploring] = useState(false);
  const [creatingSession, setCreatingSession] = useState(false);
  const [reviewingCard, setReviewingCard] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [lastExplorePayload, setLastExplorePayload] = useState<{
    word: string;
    context_sentence?: string;
    language?: string;
    source_type?: WordsTransfer["source_type"];
  } | null>(null);

  const refreshWorkspace = async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [statsRes, recentRes, bankRes, dueRes, colRes] = await Promise.all([
        getVocabularyStatistics(),
        listVocabularyEntries({ pageSize: 10 }),
        listVocabularyEntries({
          savedOnly: true,
          search: bankSearch || undefined,
          collectionId: filterCollectionId || undefined,
          reviewStatus: filterStatus || undefined,
          difficultOnly: difficultOnly || undefined,
        }),
        listDueReviews(),
        listCollections(),
      ]);
      setStats(statsRes);
      setRecentEntries(recentRes.items);
      setBankEntries(bankRes.items);
      setDueEntries(dueRes.items);
      setCollections(colRes.items);
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : "Could not load BLOOM WORDS workspace."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshWorkspace();
  }, [bankSearch, filterCollectionId, filterStatus, difficultOnly]);

  useEffect(() => {
    if (!deepLinkedEntryId) return;
    void (async () => {
      try {
        const entry = await getVocabularyEntry(deepLinkedEntryId);
        setActiveEntry(entry);
        setTab("explorer");
      } catch (err) {
        if (err instanceof ApiError) setErrorBanner(err.message);
      }
    })();
  }, [deepLinkedEntryId]);

  useEffect(() => {
    if (!deepLinkedSessionId) return;
    void (async () => {
      try {
        const session = await getFlashcardSession(deepLinkedSessionId);
        setActiveSession(session);
        setTab("flashcards");
      } catch (err) {
        if (err instanceof ApiError) setErrorBanner(err.message);
      }
    })();
  }, [deepLinkedSessionId]);

  useEffect(() => {
    if (!transfer?.word) return;
    let active = true;
    const autoExplore = async () => {
      setExploring(true);
      setErrorBanner(null);
      try {
        const result = await exploreWord({
          word: transfer.word,
          context_sentence: transfer.context_sentence,
          source_type: transfer.source_type,
          source_document_id: transfer.source_document_id,
          source_result_id: transfer.source_result_id,
          source_quiz_id: transfer.source_quiz_id,
          source_page_number: transfer.source_page_number,
        });
        if (!active) return;
        setActiveEntry(result);
        setTab("explorer");
        void refreshWorkspace();
      } catch (err) {
        if (active) {
          setErrorBanner(
            err instanceof ApiError ? err.message : "Could not explore selected word."
          );
        }
      } finally {
        if (active) setExploring(false);
      }
    };
    void autoExplore();
    return () => {
      active = false;
    };
  }, [transfer?.word, transfer?.context_sentence, transfer?.source_type]);

  const handleExplore = async (payload: {
    word: string;
    context_sentence?: string;
    language?: string;
    source_type?: WordsTransfer["source_type"];
  }) => {
    setLastExplorePayload(payload);
    setExploring(true);
    setErrorBanner(null);
    try {
      const result = await exploreWord({
        word: payload.word,
        context_sentence: payload.context_sentence,
        language: payload.language ?? "English",
        source_type: payload.source_type ?? "manual",
      });
      setActiveEntry(result);
      setLastExplorePayload(null);
      setTab("explorer");
      void refreshWorkspace();
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : "Could not explore word."
      );
    } finally {
      setExploring(false);
    }
  };

  return (
    <section
      aria-labelledby="bloom-words-heading"
      className={
        layoutMode === "spacious"
          ? "space-y-8"
          : layoutMode === "compact"
          ? "space-y-4"
          : "space-y-6"
      }
    >
      <WorkspaceHeader
        title="BLOOM WORDS"
        description="Contextual vocabulary meaning, syllable breakdown, voice pronunciation, and flashcards."
        actions={
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Vocabulary views">
            {(
              [
                { id: "dashboard", label: "Dashboard" },
                { id: "explorer", label: "Word Explorer" },
                ...(isVisible("vocab_bank")
                  ? [{ id: "bank", label: "Vocabulary Bank" } as const]
                  : []),
                { id: "flashcards", label: "Flashcards" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold border ${
                  tab === item.id
                    ? "bg-bloom-teal text-white border-bloom-teal-dark"
                    : "bg-bloom-paper text-bloom-ink border-bloom-border hover:bg-bloom-sand"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        }
      />

      {errorBanner && (
        <StateNotice
          variant="error"
          message={errorBanner}
          action={
            lastExplorePayload ? (
              <button
                type="button"
                disabled={exploring}
                onClick={() => void handleExplore(lastExplorePayload)}
                className="px-3 py-1.5 rounded-lg bg-red-800 text-white text-xs font-semibold hover:bg-red-900 disabled:opacity-60"
              >
                Retry
              </button>
            ) : undefined
          }
        />
      )}

      {tab === "dashboard" && (
        <WordsDashboard
          stats={stats}
          recentEntries={recentEntries}
          dueEntries={dueEntries}
          loading={loading}
          exploring={exploring}
          onQuickExplore={(w, ctx) => handleExplore({ word: w, context_sentence: ctx })}
          onOpenEntry={(entry) => {
            setActiveEntry(entry);
            setTab("explorer");
          }}
          onStartFlashcards={async (opts) => {
            setCreatingSession(true);
            try {
              const session = await createFlashcardSession({
                only_saved: true,
                only_due: Boolean(opts?.onlyDue),
              });
              setActiveSession(session);
              setTab("flashcards");
            } catch (err) {
              setTab("flashcards");
              if (err instanceof ApiError) setErrorBanner(err.message);
            } finally {
              setCreatingSession(false);
            }
          }}
          onOpenBank={() => setTab("bank")}
        />
      )}

      {tab === "explorer" && (
        <WordExplorerPanel
          entry={activeEntry}
          collections={collections}
          initialWord={transfer?.word ?? ""}
          initialContext={transfer?.context_sentence ?? ""}
          initialSourceType={transfer?.source_type ?? "manual"}
          exploring={exploring}
          onExplore={handleExplore}
          onToggleSave={async (entryId, nextSaved) => {
            const updated = await saveVocabularyEntry(entryId, { is_saved: nextSaved });
            setActiveEntry(updated);
            void refreshWorkspace();
          }}
          onUpdateEntry={async (entryId, patch) => {
            const updated = await updateVocabularyEntry(entryId, patch);
            setActiveEntry(updated);
            void refreshWorkspace();
          }}
          onAttachCollection={async (collectionId, entryId) => {
            await attachEntryToCollection(collectionId, entryId);
            void refreshWorkspace();
          }}
          onVisualizeWordWeb={(entry) => {
            const summary = [
              `Word: ${entry.word} (${entry.part_of_speech})`,
              `Definition: ${entry.simple_definition}`,
              `Context meaning: ${entry.context_meaning}`,
              entry.word_forms.synonyms?.length
                ? `Synonyms: ${entry.word_forms.synonyms.join(", ")}`
                : "",
              entry.learning_tips.related_vocabulary?.length
                ? `Related terms: ${entry.learning_tips.related_vocabulary.join(", ")}`
                : "",
            ]
              .filter(Boolean)
              .join("\n");
            const visualTransfer: VisualTransfer = {
              source_type: "text",
              title: `${entry.word} Word Web`,
              source_text: summary,
              suggested_diagram_type: "concept_map",
            };
            navigate("/visual", { state: { visualTransfer } });
          }}
        />
      )}

      {tab === "bank" && (
        <VocabularyBankPanel
          entries={bankEntries}
          collections={collections}
          search={bankSearch}
          filterCollectionId={filterCollectionId}
          filterStatus={filterStatus}
          difficultOnly={difficultOnly}
          onSearchChange={setBankSearch}
          onFilterCollectionChange={setFilterCollectionId}
          onFilterStatusChange={setFilterStatus}
          onDifficultOnlyChange={setDifficultOnly}
          onOpenEntry={(entry) => {
            setActiveEntry(entry);
            setTab("explorer");
          }}
          onDeleteEntry={async (entryId) => {
            await deleteVocabularyEntry(entryId);
            if (activeEntry?.id === entryId) setActiveEntry(null);
            void refreshWorkspace();
          }}
          onCreateManualEntry={async (payload) => {
            const created = await createManualVocabularyEntry(payload);
            setActiveEntry(created);
            void refreshWorkspace();
          }}
          onCreateCollection={async (name, description) => {
            await createCollection({ name, description });
            void refreshWorkspace();
          }}
          onDeleteCollection={async (colId) => {
            await deleteCollection(colId);
            if (filterCollectionId === colId) setFilterCollectionId("");
            void refreshWorkspace();
          }}
        />
      )}

      {tab === "flashcards" && (
        <FlashcardsWorkspace
          collections={collections}
          activeSession={activeSession}
          lastReview={lastReview}
          creating={creatingSession}
          reviewing={reviewingCard}
          onStartSession={async (opts) => {
            setCreatingSession(true);
            setErrorBanner(null);
            try {
              const session = await createFlashcardSession(opts);
              setActiveSession(session);
            } catch (err) {
              setErrorBanner(
                err instanceof ApiError ? err.message : "Could not start flashcard session."
              );
            } finally {
              setCreatingSession(false);
            }
          }}
          onSubmitReview={async (entryId, outcome) => {
            if (!activeSession) return;
            setReviewingCard(true);
            try {
              const res = await submitFlashcardReview(activeSession.id, {
                entry_id: entryId,
                outcome,
              });
              setActiveSession(res.session);
              setLastReview(res.review);
              void refreshWorkspace();
            } finally {
              setReviewingCard(false);
            }
          }}
        />
      )}
    </section>
  );
};
