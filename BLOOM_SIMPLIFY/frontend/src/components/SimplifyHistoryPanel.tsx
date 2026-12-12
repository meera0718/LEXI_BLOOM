import React from "react";
import { History, Trash2 } from "lucide-react";
import type { SimplificationHistoryItem } from "@bloom-simplify/types/simplify";

interface SimplifyHistoryPanelProps {
  items: SimplificationHistoryItem[];
  activeResultId: string | null;
  isLoading: boolean;
  onOpenResult: (resultId: string) => void;
  onDeleteResult: (resultId: string) => void;
}

export const SimplifyHistoryPanel: React.FC<SimplifyHistoryPanelProps> = ({
  items,
  activeResultId,
  isLoading,
  onOpenResult,
  onDeleteResult,
}) => {
  return (
    <section
      aria-labelledby="simplify-history-heading"
      className="bg-bloom-paper border border-bloom-border rounded-2xl p-5 shadow-sm space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-bloom-teal" aria-hidden="true" />
          <h2
            id="simplify-history-heading"
            className="text-base font-bold text-bloom-ink"
          >
            Recent Simplifications
          </h2>
        </div>
        <span className="text-xs text-bloom-muted">{items.length} saved</span>
      </div>

      {isLoading ? (
        <p className="text-sm text-bloom-muted py-3" role="status">
          Loading saved simplifications...
        </p>
      ) : items.length === 0 ? (
        <p className="text-xs text-bloom-muted p-4 rounded-xl bg-bloom-cream border border-bloom-border">
          No saved simplifications yet. Paste text or send a passage from BLOOM
          READER to get started.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => {
            const isSelected = item.id === activeResultId;
            return (
              <li
                key={item.id}
                className={`p-3 rounded-xl border ${
                  isSelected
                    ? "border-bloom-teal bg-bloom-teal-soft/40"
                    : "border-bloom-border bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded-full bg-bloom-sand text-[11px] font-semibold uppercase text-bloom-ink">
                    {item.simplification_mode.replace("_", " ")}
                  </span>
                  <span className="text-[11px] text-bloom-muted">
                    {new Date(item.created_at).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-xs text-bloom-muted line-clamp-2 mb-1">
                  <strong>Original:</strong> {item.original_preview}
                </p>
                <p className="text-xs text-bloom-ink line-clamp-2 mb-2">
                  <strong>Simplified:</strong> {item.simplified_preview}
                </p>
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenResult(item.id)}
                    className="px-2.5 py-1 rounded-lg bg-bloom-teal hover:bg-bloom-teal-dark text-white text-xs font-semibold"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteResult(item.id)}
                    aria-label="Delete simplification history item"
                    className="p-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
