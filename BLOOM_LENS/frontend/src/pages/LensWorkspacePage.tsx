import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import {
  cancelLensJob,
  createLensJob,
  deleteLensJob,
  exportLensJobFile,
  getLensJob,
  getLensPreferences,
  getLensSourcePreview,
  listLensJobs,
  listLensPresets,
  listLensSources,
  retryLensJob,
  startLensJob,
} from "@bloom-lens/api/lensApi";
import type {
  LensJob,
  LensJobSummary,
  LensPreset,
  LensPresetType,
  LensResult,
  LensSourceItem,
  LensSourcePreview,
  LensSourceType,
  LensTransfer,
  LensTransformationType,
} from "@bloom-lens/api/lensTypes";
import { LensDashboard } from "@bloom-lens/components/LensDashboard";
import { LensExecutionAndResults } from "@bloom-lens/components/LensExecutionAndResults";
import { LensSourceSelector } from "@bloom-lens/components/LensSourceSelector";
import { LensTransformationSelector } from "@bloom-lens/components/LensTransformationSelector";
import { StateNotice, WorkspaceHeader } from "@frontend/components/ui/WorkspacePrimitives";
import { useDashboardLayout } from "@frontend/contexts/AppearanceContext";
import { ApiError } from "@frontend/api/client";

type LensTab = "dashboard" | "builder" | "results";

export const LensWorkspacePage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const deepLinkedJobId = searchParams.get("jobId");
  const transfer = (location.state as { lensTransfer?: LensTransfer } | null)
    ?.lensTransfer;

  const { layoutMode, isVisible } = useDashboardLayout("lens");
  const [tab, setTab] = useState<LensTab>(transfer ? "builder" : "dashboard");
  const [jobs, setJobs] = useState<LensJobSummary[]>([]);
  const [sources, setSources] = useState<LensSourceItem[]>([]);
  const [presets, setPresets] = useState<LensPreset[]>([]);
  const [activeJob, setActiveJob] = useState<LensJob | null>(null);

  const [sourceType, setSourceType] = useState<LensSourceType>(
    transfer?.source_type ?? "text"
  );
  const [sourceId, setSourceId] = useState<string>(transfer?.source_id ?? "");
  const [pageNumber, setPageNumber] = useState<string>(
    transfer?.page_number ? String(transfer.page_number) : ""
  );
  const [sourceTitle, setSourceTitle] = useState<string>(transfer?.title ?? "");
  const [sourceText, setSourceText] = useState<string>(transfer?.source_text ?? "");
  const [preview, setPreview] = useState<LensSourcePreview | null>(null);

  const [selectedPreset, setSelectedPreset] = useState<LensPresetType | "">(
    "quick_understanding"
  );
  const [selectedTransformations, setSelectedTransformations] = useState<
    LensTransformationType[]
  >(["simplified_explanation", "key_concepts", "learning_summary"]);
  const [detailLevel, setDetailLevel] = useState("standard");
  const [quizDifficulty, setQuizDifficulty] = useState("adaptive");

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const loadOverview = async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [jobsRes, srcRes, presetRes, prefRes] = await Promise.all([
        listLensJobs({ pageSize: 20 }),
        listLensSources(),
        listLensPresets(),
        getLensPreferences(),
      ]);
      setJobs(jobsRes.items);
      setSources(srcRes.items);
      setPresets(presetRes.items);
      if (prefRes.preferred_detail_level) setDetailLevel(prefRes.preferred_detail_level);
      if (!transfer && prefRes.default_preset && presetRes.items.length) {
        const match = presetRes.items.find((p) => p.id === prefRes.default_preset);
        if (match) {
          setSelectedPreset(match.id);
          setSelectedTransformations(match.transformations);
        }
      }
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : "Could not load BLOOM LENS workspace."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  useEffect(() => {
    if (!deepLinkedJobId) return;
    void (async () => {
      try {
        const job = await getLensJob(deepLinkedJobId);
        setActiveJob(job);
        setTab("results");
      } catch (err) {
        if (err instanceof ApiError) setErrorBanner(err.message);
      }
    })();
  }, [deepLinkedJobId]);

  useEffect(() => {
    if (transfer?.source_id && transfer.source_type) {
      void (async () => {
        try {
          const prev = await getLensSourcePreview(
            transfer.source_type,
            transfer.source_id!,
            transfer.page_number ?? undefined
          );
          setPreview(prev);
        } catch {
          // Optional preview fetch
        }
      })();
    }
  }, [transfer?.source_id, transfer?.source_type]);

  useEffect(() => {
    if (!activeJob || (activeJob.status !== "running" && activeJob.status !== "pending")) {
      return;
    }
    const timer = window.setInterval(async () => {
      try {
        const refreshed = await getLensJob(activeJob.id);
        setActiveJob(refreshed);
        if (refreshed.status !== "running" && refreshed.status !== "pending") {
          window.clearInterval(timer);
          void loadOverview();
        }
      } catch {
        window.clearInterval(timer);
      }
    }, 1500);
    return () => window.clearInterval(timer);
  }, [activeJob?.id, activeJob?.status]);

  const handleOpenResultInFeature = (res: LensResult) => {
    const feat = res.result_metadata.feature;
    if (feat === "BLOOM_READER") {
      navigate(res.result_metadata.open_route || "/reader");
      return;
    }
    if (feat === "BLOOM_SIMPLIFY") {
      navigate(`/simplify?resultId=${encodeURIComponent(res.result_reference)}`);
      return;
    }
    if (feat === "BLOOM_QUIZ") {
      navigate(`/quiz?quizId=${encodeURIComponent(res.result_reference)}`);
      return;
    }
    if (feat === "BLOOM_VOICE") {
      navigate("/voice", {
        state: {
          voiceTransfer: {
            source_type: res.provenance_metadata.source_document_id
              ? "reader_document"
              : "text",
            source_document_id: res.provenance_metadata.source_document_id ?? undefined,
            source_page_number: res.provenance_metadata.page_number ?? undefined,
            session_title: res.result_metadata.title || "BLOOM LENS Audio",
            source_text:
              res.result_metadata.source_text ||
              res.result_metadata.formatted_content ||
              res.result_metadata.summary ||
              "",
          },
        },
      });
      return;
    }
    if (feat === "BLOOM_NOTES") {
      navigate("/notes", {
        state: { notesTransfer: { source_type: "note", open_note_id: res.result_reference } },
      });
      return;
    }
    if (feat === "BLOOM_VISUAL") {
      navigate(`/visual?visualizationId=${encodeURIComponent(res.result_reference)}`);
      return;
    }
    if (feat === "BLOOM_WORDS") {
      if (res.result_type === "flashcards") {
        navigate(`/words?sessionId=${encodeURIComponent(res.result_reference)}`);
        return;
      }
      if (res.result_reference) {
        navigate(`/words?entryId=${encodeURIComponent(res.result_reference)}`);
        return;
      }
      const firstWord = res.result_metadata.terms?.[0]?.word || "";
      navigate("/words", {
        state: firstWord
          ? {
              wordsTransfer: {
                word: firstWord,
                source_type: "manual",
              },
            }
          : undefined,
      });
      return;
    }
    navigate(res.result_metadata.open_route || "/");
  };

  return (
    <section
      aria-labelledby="bloom-lens-heading"
      className={
        layoutMode === "spacious"
          ? "space-y-8"
          : layoutMode === "compact"
          ? "space-y-4"
          : "space-y-6"
      }
    >
      <WorkspaceHeader
        title="BLOOM LENS"
        description="Universal AI Learning Transformation Engine — turn one source into coordinated study formats."
        actions={
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Lens views">
            {(
              [
                ...(isVisible("lens_history")
                  ? [{ id: "dashboard", label: "Jobs Overview" } as const]
                  : []),
                { id: "builder", label: "Create Learning Pack" },
                { id: "results", label: "Results", disabled: !activeJob },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                disabled={"disabled" in item && item.disabled}
                onClick={() => setTab(item.id)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold border disabled:opacity-45 ${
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

      {errorBanner && <StateNotice variant="error" message={errorBanner} />}

      {tab === "dashboard" && (
        <LensDashboard
          jobs={jobs}
          loading={loading}
          onStartNew={() => setTab("builder")}
          onOpenJob={async (jobId) => {
            setErrorBanner(null);
            try {
              const job = await getLensJob(jobId);
              setActiveJob(job);
              setTab("results");
            } catch (err) {
              setErrorBanner(err instanceof ApiError ? err.message : "Could not load job.");
            }
          }}
          onRetryJob={async (jobId) => {
            setErrorBanner(null);
            try {
              const retried = await retryLensJob(jobId, null, true);
              setActiveJob(retried);
              setTab("results");
              void loadOverview();
            } catch (err) {
              setErrorBanner(err instanceof ApiError ? err.message : "Could not retry job.");
            }
          }}
          onDeleteJob={async (jobId) => {
            setErrorBanner(null);
            try {
              await deleteLensJob(jobId);
              if (activeJob?.id === jobId) setActiveJob(null);
              void loadOverview();
            } catch (err) {
              setErrorBanner(err instanceof ApiError ? err.message : "Could not delete job.");
            }
          }}
        />
      )}

      {tab === "builder" && (
        <div className="space-y-6">
          <LensSourceSelector
            sources={sources}
            sourceType={sourceType}
            sourceId={sourceId}
            pageNumber={pageNumber}
            sourceTitle={sourceTitle}
            sourceText={sourceText}
            preview={preview}
            onSourceTypeChange={(nextType) => {
              setSourceType(nextType);
              setSourceId("");
              setPreview(null);
            }}
            onSelectSavedSource={async (type, id, page) => {
              setSourceId(id);
              if (!id) {
                setPreview(null);
                return;
              }
              try {
                const prev = await getLensSourcePreview(
                  type,
                  id,
                  page ? Number(page) : undefined
                );
                setPreview(prev);
                if (!sourceTitle.trim()) setSourceTitle(prev.title);
              } catch (err) {
                if (err instanceof ApiError) setErrorBanner(err.message);
              }
            }}
            onPageNumberChange={setPageNumber}
            onSourceTitleChange={setSourceTitle}
            onSourceTextChange={setSourceText}
          />

          <LensTransformationSelector
            presets={presets}
            selectedPreset={selectedPreset}
            selectedTransformations={selectedTransformations}
            detailLevel={detailLevel}
            quizDifficulty={quizDifficulty}
            submitting={busy}
            onSelectPreset={(preset) => {
              setSelectedPreset(preset.id);
              setSelectedTransformations(preset.transformations);
            }}
            onToggleTransformation={(t) => {
              setSelectedPreset("custom");
              setSelectedTransformations((prev) =>
                prev.includes(t) ? prev.filter((item) => item !== t) : [...prev, t]
              );
            }}
            onDetailLevelChange={setDetailLevel}
            onQuizDifficultyChange={setQuizDifficulty}
            onExecute={async () => {
              setErrorBanner(null);
              const trimmed = sourceText.trim();
              const nonWhitespace = trimmed.replace(/\s+/g, "").length;
              if (!sourceId && sourceType === "webpage_text" && /^https?:\/\/\S+$/i.test(trimmed)) {
                setErrorBanner(
                  "Paste the extracted webpage text rather than only a bare URL."
                );
                return;
              }
              if (!sourceId && nonWhitespace < 20) {
                setErrorBanner(
                  "Select a saved source or enter at least 20 non-whitespace characters of text."
                );
                return;
              }
              if (selectedTransformations.length === 0) {
                setErrorBanner("Select at least one output transformation before running BLOOM LENS.");
                return;
              }
              setBusy(true);
              try {
                const job = await createLensJob({
                  source_type: sourceType,
                  source_id: sourceId || null,
                  page_number: pageNumber ? Number(pageNumber) : null,
                  source_title: sourceTitle.trim() || undefined,
                  source_text: trimmed || undefined,
                  preset: (selectedPreset as LensPresetType) || "custom",
                  transformations: selectedTransformations,
                  configuration: {
                    detail_level: detailLevel,
                    quiz_difficulty: quizDifficulty,
                  },
                  auto_start: true,
                  async_execution: true,
                });
                setActiveJob(job);
                setTab("results");
                void loadOverview();
              } catch (err) {
                setErrorBanner(
                  err instanceof ApiError ? err.message : "Failed to run BLOOM LENS."
                );
              } finally {
                setBusy(false);
              }
            }}
          />
        </div>
      )}

      {tab === "results" && activeJob && (
        <LensExecutionAndResults
          job={activeJob}
          busy={busy}
          onRetryRun={async (runId) => {
            setBusy(true);
            setErrorBanner(null);
            try {
              const updated = await retryLensJob(activeJob.id, runId, false);
              setActiveJob(updated);
              void loadOverview();
            } catch (err) {
              setErrorBanner(err instanceof ApiError ? err.message : "Retry failed.");
            } finally {
              setBusy(false);
            }
          }}
          onCancelJob={async () => {
            setBusy(true);
            try {
              const updated = await cancelLensJob(activeJob.id);
              setActiveJob(updated);
              void loadOverview();
            } finally {
              setBusy(false);
            }
          }}
          onStartPending={async () => {
            setBusy(true);
            try {
              const updated = await startLensJob(activeJob.id, false);
              setActiveJob(updated);
              void loadOverview();
            } finally {
              setBusy(false);
            }
          }}
          onExport={async (fmt) => {
            const { blob, filename } = await exportLensJobFile(activeJob.id, fmt);
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
          }}
          onOpenResultInFeature={handleOpenResultInFeature}
          onBackToDashboard={() => setTab("dashboard")}
        />
      )}
    </section>
  );
};
