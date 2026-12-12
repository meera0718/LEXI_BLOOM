import React, { useState } from "react";
import { RefreshCw } from "lucide-react";
import { connectApi, ConnectApiError } from "@connect/api/connectClient";

interface ConnectLensPanelProps {
  title: string;
  url: string;
  text: string;
  onOpenLensJob: (jobId?: string) => void;
}

type LensJobData = Awaited<ReturnType<typeof connectApi.createLensJob>>;

const LENS_PRESETS = [
  { id: "quick_understanding", label: "Quick Understand" },
  { id: "exam_preparation", label: "Exam Revision" },
  { id: "visual_learning", label: "Visual Study" },
  { id: "reading_support", label: "Listening Mode" },
  { id: "complete_learning_pack", label: "Complete Bloom Pack" },
  { id: "custom", label: "Custom" },
];

const CUSTOM_TRANSFORMS = [
  { id: "simplified_explanation", label: "Simplified Explanation" },
  { id: "key_concepts", label: "Key Concepts" },
  { id: "visual_mind_map", label: "Visual Mind Map" },
  { id: "vocabulary_explanations", label: "Vocabulary List" },
  { id: "structured_study_notes", label: "Structured Notes" },
  { id: "quiz", label: "Revision Quiz" },
];

export const ConnectLensPanel: React.FC<ConnectLensPanelProps> = ({
  title,
  url,
  text,
  onOpenLensJob,
}) => {
  const [preset, setPreset] = useState("quick_understanding");
  const [customTransforms, setCustomTransforms] = useState<string[]>([
    "simplified_explanation",
    "structured_study_notes",
  ]);
  const [job, setJob] = useState<LensJobData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleTransform = (id: string) => {
    setCustomTransforms((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id]
    );
  };

  const handleRun = async () => {
    setBusy(true);
    setError(null);
    try {
      const created = await connectApi.createLensJob({
        source_title: title || "Webpage Extract",
        source_text: text,
        source_url: url,
        preset,
        transformations: preset === "custom" ? customTransforms : [],
      });
      setJob(created);
    } catch (err) {
      setError(
        err instanceof ConnectApiError ? err.message : "Failed to run BLOOM LENS."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRetry = async () => {
    if (!job) return;
    setBusy(true);
    setError(null);
    try {
      const retried = await connectApi.retryLensJob(job.id);
      setJob(retried);
    } catch (err) {
      setError(
        err instanceof ConnectApiError ? err.message : "Failed to retry BLOOM LENS job."
      );
    } finally {
      setBusy(false);
    }
  };

  const hasFailures = job?.transformation_runs.some((r) => r.status === "failed");

  return (
    <div className="space-y-3">
      {error && (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-2.5 text-xs text-red-900">
          {error}
        </div>
      )}

      <div className="rounded-lg border border-bloom-border bg-white p-3 space-y-2">
        <label htmlFor="connect-lens-preset" className="block text-[11px] font-semibold">
          Transformation Preset
        </label>
        <select
          id="connect-lens-preset"
          value={preset}
          onChange={(e) => setPreset(e.target.value)}
          className="w-full rounded border border-bloom-border bg-white px-2.5 py-1.5 text-xs"
        >
          {LENS_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>

        {preset === "custom" && (
          <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
            {CUSTOM_TRANSFORMS.map((t) => (
              <label key={t.id} className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={customTransforms.includes(t.id)}
                  onChange={() => toggleTransform(t.id)}
                />
                {t.label}
              </label>
            ))}
          </div>
        )}

        <button
          type="button"
          disabled={busy || !text.trim()}
          onClick={() => void handleRun()}
          className="rounded-lg bg-bloom-teal px-3 py-1.5 text-xs font-semibold text-white hover:bg-bloom-teal-dark disabled:opacity-50"
        >
          {busy ? "Orchestrating BLOOM LENS..." : "Transform with BLOOM LENS"}
        </button>
      </div>

      {job && (
        <div className="rounded-lg border border-bloom-border bg-white p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase text-bloom-teal-dark">
              Job Status: {job.status} ({job.progress}%)
            </p>
            <div className="flex items-center gap-2">
              {hasFailures && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRetry()}
                  className="flex items-center gap-1 rounded border border-amber-400 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900"
                >
                  <RefreshCw className="h-3 w-3" />
                  Retry Failed
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenLensJob(job.id)}
                className="text-xs font-semibold text-bloom-teal underline"
              >
                Open in BLOOM LENS
              </button>
            </div>
          </div>

          <ul className="space-y-1">
            {job.transformation_runs.map((run) => (
              <li
                key={run.id}
                className="flex items-center justify-between rounded border border-bloom-border bg-bloom-cream px-2 py-1 text-xs"
              >
                <span className="font-medium">
                  {run.transformation_type.replace(/_/g, " ")}
                </span>
                <span
                  className={
                    run.status === "failed"
                      ? "font-semibold text-red-700"
                      : "font-semibold text-bloom-teal-dark"
                  }
                >
                  {run.status}
                </span>
              </li>
            ))}
          </ul>

          {job.results.length > 0 && (
            <div className="space-y-1 pt-1 border-t border-bloom-border">
              <p className="text-[11px] font-bold uppercase text-bloom-muted">
                Generated Outputs ({job.results.length})
              </p>
              {job.results.map((res) => (
                <div
                  key={res.id}
                  className="rounded border border-bloom-border bg-bloom-paper p-2 text-xs"
                >
                  <p className="font-semibold text-bloom-teal-dark">
                    {res.result_type.replace(/_/g, " ")}
                  </p>
                  {typeof res.result_metadata?.summary === "string" && (
                    <p className="text-bloom-ink mt-0.5">
                      {res.result_metadata.summary}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
