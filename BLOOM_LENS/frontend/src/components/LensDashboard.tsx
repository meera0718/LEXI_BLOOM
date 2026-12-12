import React, { useState } from "react";
import { ArrowRight, Plus, RefreshCw, Trash2 } from "lucide-react";

import type { LensJobSummary } from "@bloom-lens/api/lensTypes";

interface LensDashboardProps {
  jobs: LensJobSummary[];
  loading: boolean;
  onStartNew: () => void;
  onOpenJob: (jobId: string) => void;
  onRetryJob?: (jobId: string) => Promise<void>;
  onDeleteJob?: (jobId: string) => Promise<void>;
}

export const LensDashboard: React.FC<LensDashboardProps> = ({
  jobs,
  loading,
  onStartNew,
  onOpenJob,
  onRetryJob,
  onDeleteJob,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);

  return (
    <div className="space-y-5">
      <div className="bg-indigo-50 rounded-2xl border border-indigo-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-indigo-950">
            Universal Learning Transformation Engine
          </h2>
          <p className="text-sm text-indigo-900 mt-1">
            Transform a Reader document, passage, vocabulary entry, or Note into coordinated explanations, mind maps, quizzes, flashcards, and voice sessions.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartNew}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-800 text-white text-sm font-semibold hover:bg-indigo-900 shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>New Transformation</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
        <h3 className="text-sm font-bold uppercase tracking-wider text-stone-600 mb-3">
          Recent Orchestration Jobs
        </h3>
        {loading ? (
          <p className="text-sm text-stone-600 py-8 text-center">Loading Lens jobs...</p>
        ) : jobs.length === 0 ? (
          <p className="text-sm text-stone-600 py-8 text-center">
            No transformation packs created yet. Click “New Transformation” to orchestrate your first source.
          </p>
        ) : (
          <ul className="divide-y divide-stone-200">
            {jobs.map((job) => (
              <li
                key={job.id}
                className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-stone-900">{job.source_title}</span>
                    {job.preset && (
                      <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 text-xs font-medium capitalize">
                        {job.preset.replace(/_/g, " ")}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-900 text-xs font-semibold uppercase">
                      {job.status.replace(/_/g, " ")}
                    </span>
                    <span className="text-xs text-stone-500">
                      {job.selected_transformations.length} outputs · {job.progress}%
                    </span>
                  </div>
                  <p className="text-xs text-stone-500">
                    Source: {job.source_type.replace(/_/g, " ")} · Created{" "}
                    {new Date(job.created_at).toLocaleString()}
                    {job.completed_at
                      ? ` · Completed ${new Date(job.completed_at).toLocaleString()}`
                      : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(job.status === "failed" || job.status === "partial_success") &&
                    onRetryJob && (
                      <button
                        type="button"
                        disabled={busyJobId === job.id}
                        onClick={async () => {
                          setBusyJobId(job.id);
                          try {
                            await onRetryJob(job.id);
                          } finally {
                            setBusyJobId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 disabled:opacity-50"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Retry</span>
                      </button>
                    )}

                  <button
                    type="button"
                    onClick={() => onOpenJob(job.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-800 hover:bg-stone-100"
                  >
                    <span>
                      {job.status === "running" || job.status === "pending"
                        ? "View Progress"
                        : "Open Results"}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  {onDeleteJob && job.status !== "running" && (
                    confirmDeleteId === job.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyJobId === job.id}
                          onClick={async () => {
                            setBusyJobId(job.id);
                            try {
                              await onDeleteJob(job.id);
                              setConfirmDeleteId(null);
                            } finally {
                              setBusyJobId(null);
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Delete job ${job.source_title}`}
                        onClick={() => setConfirmDeleteId(job.id)}
                        className="p-2 rounded-xl border border-stone-300 text-stone-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
