import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  XCircle,
} from "lucide-react";

import type {
  LensExportFormat,
  LensJob,
  LensResult,
  LensTransformationRun,
} from "@bloom-lens/api/lensTypes";

interface LensExecutionAndResultsProps {
  job: LensJob;
  busy: boolean;
  onRetryRun: (runId?: string | null) => Promise<void>;
  onCancelJob: () => Promise<void>;
  onStartPending: () => Promise<void>;
  onExport: (fmt: LensExportFormat) => Promise<void>;
  onOpenResultInFeature: (res: LensResult) => void;
  onBackToDashboard: () => void;
}

export const LensExecutionAndResults: React.FC<LensExecutionAndResultsProps> = ({
  job,
  busy,
  onRetryRun,
  onCancelJob,
  onStartPending,
  onExport,
  onOpenResultInFeature,
  onBackToDashboard,
}) => {
  const [exporting, setExporting] = useState<LensExportFormat | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const hasFailed = job.transformation_runs.some((r) => r.status === "failed");

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopy = async (res: LensResult) => {
    const text = String(
      res.result_metadata.formatted_content ||
        res.result_metadata.summary ||
        res.result_metadata.title ||
        res.result_reference
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(res.id);
      window.setTimeout(() => setCopiedId((cur) => (cur === res.id ? null : cur)), 1800);
    } catch {
      // Clipboard unavailable in headless/restricted context
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-800">
              Source: {job.source_type.replace(/_/g, " ")} ·{" "}
              {job.preset ? job.preset.replace(/_/g, " ") : "custom"}
            </p>
            <h2 className="text-xl font-bold text-stone-900 mt-0.5">{job.source_title}</h2>
            {typeof job.source_metadata?.page_number === "number" && (
              <p className="text-xs text-stone-600">
                Referenced Page: {job.source_metadata.page_number}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                job.status === "completed"
                  ? "bg-emerald-100 text-emerald-900"
                  : job.status === "partial_success"
                    ? "bg-amber-100 text-amber-950"
                    : job.status === "failed" || job.status === "cancelled"
                      ? "bg-rose-100 text-rose-900"
                      : "bg-indigo-100 text-indigo-900"
              }`}
            >
              {job.status.replace(/_/g, " ")} ({job.progress}%)
            </span>

            {job.status === "pending" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void onStartPending()}
                className="px-3.5 py-1.5 rounded-xl bg-indigo-800 text-white text-xs font-semibold"
              >
                Start Job
              </button>
            )}

            {(job.status === "pending" || job.status === "running") && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void onCancelJob()}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl border border-rose-300 text-rose-800 text-xs font-semibold hover:bg-rose-50"
              >
                <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cancel</span>
              </button>
            )}

            {hasFailed && job.status !== "cancelled" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void onRetryRun(null)}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retry Failed</span>
              </button>
            )}

            <button
              type="button"
              onClick={onBackToDashboard}
              className="px-3.5 py-1.5 rounded-xl border border-stone-300 text-xs font-semibold text-stone-800"
            >
              All Lens Jobs
            </button>
          </div>
        </div>

        <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-indigo-700 transition-all"
            style={{ width: `${job.progress}%` }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {job.transformation_runs.map((run: LensTransformationRun) => (
            <div
              key={run.id}
              className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                run.status === "completed"
                  ? "bg-emerald-50/50 border-emerald-200"
                  : run.status === "failed"
                    ? "bg-rose-50 border-rose-200"
                    : "bg-stone-50 border-stone-200"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-stone-900 capitalize">
                  {run.transformation_type.replace(/_/g, " ")}
                </span>
                {run.status === "completed" ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                ) : run.status === "failed" ? (
                  <AlertTriangle className="w-4 h-4 text-rose-700" aria-hidden="true" />
                ) : (
                  <span className="uppercase text-[11px] font-semibold text-stone-600">
                    {run.status}
                  </span>
                )}
              </div>
              {run.error_message && (
                <div className="space-y-1">
                  <p className="text-rose-800">{run.error_message}</p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onRetryRun(run.id)}
                    className="inline-flex items-center gap-1 text-amber-900 font-semibold underline"
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    <span>Retry Step</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {job.results.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-stone-900">
              Assembled Learning Outputs ({job.results.length})
            </h3>
            <div className="flex flex-wrap gap-2">
              {(["pdf", "docx", "markdown", "txt", "json"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  disabled={exporting !== null}
                  onClick={async () => {
                    setExporting(fmt);
                    try {
                      await onExport(fmt);
                    } finally {
                      setExporting(null);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-stone-800 hover:bg-stone-100"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{exporting === fmt ? "Exporting..." : fmt.toUpperCase()}</span>
                </button>
              ))}
            </div>
          </div>

          <nav aria-label="Jump to learning output" className="flex flex-wrap gap-1.5">
            {job.results.map((res) => (
              <a
                key={`nav-${res.id}`}
                href={`#lens-result-${res.id}`}
                className="px-2.5 py-1 rounded-full border border-indigo-200 bg-indigo-50/70 text-xs font-medium text-indigo-950 hover:bg-indigo-100 capitalize"
              >
                {res.result_type.replace(/_/g, " ")}
              </a>
            ))}
          </nav>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {job.results.map((res) => {
              const isExpanded = Boolean(expandedIds[res.id]);
              const fullBody = String(
                res.result_metadata.formatted_content || res.result_metadata.summary || ""
              );
              const canExpand =
                fullBody.length > 220 ||
                Boolean(res.result_metadata.questions_preview?.length) ||
                Boolean(res.result_metadata.nodes_preview?.length) ||
                Boolean(res.result_metadata.terms?.length) ||
                Boolean(res.result_metadata.cards_preview?.length);

              return (
                <article
                  key={res.id}
                  id={`lens-result-${res.id}`}
                  className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-900 text-xs font-bold">
                        {res.result_metadata.feature || res.result_type}
                      </span>
                      <span className="text-[11px] text-stone-500">
                        Origin:{" "}
                        {(res.provenance_metadata.content_origin || "ai_generated").replace(
                          /_/g,
                          " "
                        )}
                        {res.provenance_metadata.page_number
                          ? ` · Page ${res.provenance_metadata.page_number}`
                          : ""}
                      </span>
                    </div>

                    <h4 className="text-base font-bold text-stone-900">
                      {res.result_metadata.title || res.result_type.replace(/_/g, " ")}
                    </h4>

                    <p
                      className={`text-sm text-stone-700 whitespace-pre-line ${
                        isExpanded ? "" : "line-clamp-4"
                      }`}
                    >
                      {isExpanded && fullBody ? fullBody : res.result_metadata.summary}
                    </p>

                    {!!res.result_metadata.key_concepts?.length && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {res.result_metadata.key_concepts.slice(0, 6).map((kc) => (
                          <span
                            key={kc}
                            className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 text-[11px] font-medium"
                          >
                            {kc}
                          </span>
                        ))}
                      </div>
                    )}

                    {isExpanded && !!res.result_metadata.terms?.length && (
                      <ul className="space-y-1.5 border-t border-stone-100 pt-2">
                        {res.result_metadata.terms.map((t) => (
                          <li key={t.id} className="text-xs text-stone-700">
                            <strong className="text-stone-900">{t.word}</strong> ({t.syllables}
                            ): {t.simple_definition}
                          </li>
                        ))}
                      </ul>
                    )}

                    {isExpanded && !!res.result_metadata.nodes_preview?.length && (
                      <ul className="space-y-1 border-t border-stone-100 pt-2">
                        {res.result_metadata.nodes_preview.map((n, i) => (
                          <li key={`${n.label}-${i}`} className="text-xs text-stone-700">
                            • <strong className="text-stone-900">{n.label}</strong>
                            {n.description ? ` — ${n.description}` : ""}
                          </li>
                        ))}
                      </ul>
                    )}

                    {isExpanded && !!res.result_metadata.questions_preview?.length && (
                      <ol className="space-y-1.5 border-t border-stone-100 pt-2 list-decimal list-inside">
                        {res.result_metadata.questions_preview.map((q, i) => (
                          <li key={`${q.prompt}-${i}`} className="text-xs text-stone-700">
                            <span className="font-medium text-stone-900">{q.prompt}</span>
                          </li>
                        ))}
                      </ol>
                    )}

                    {isExpanded && !!res.result_metadata.cards_preview?.length && (
                      <ul className="space-y-1 border-t border-stone-100 pt-2">
                        {res.result_metadata.cards_preview.map((c, i) => (
                          <li key={`${c.word}-${i}`} className="text-xs text-stone-700">
                            <strong className="text-stone-900">{c.word}</strong>: {c.simple_definition}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-200">
                    <div className="flex items-center gap-2">
                      {canExpand && (
                        <button
                          type="button"
                          onClick={() => toggleExpand(res.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-300 text-xs font-medium text-stone-700 hover:bg-stone-100"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Collapse</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Expand</span>
                            </>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleCopy(res)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-300 text-xs font-medium text-stone-700 hover:bg-stone-100"
                      >
                        {copiedId === res.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenResultInFeature(res)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-800 text-white text-xs font-semibold hover:bg-indigo-900"
                    >
                      <span>
                        {res.result_type === "flashcards"
                          ? "Open Flashcards (BLOOM_WORDS)"
                          : `Open in ${res.result_metadata.feature || "Feature"}`}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-8 text-center">
          <p className="text-sm text-stone-600">
            {job.status === "running" || job.status === "pending"
              ? "Generating transformations with AI — completed outputs will appear here automatically..."
              : "No completed outputs available for this job yet."}
          </p>
        </div>
      )}
    </div>
  );
};
