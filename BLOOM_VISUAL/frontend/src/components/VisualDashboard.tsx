import React from "react";
import { Copy, Network, Plus, Search, Trash2 } from "lucide-react";
import type { VisualizationSummary } from "@bloom-visual/types/visual";

interface VisualDashboardProps {
  visualizations: VisualizationSummary[];
  selectedId: string | null;
  searchQuery: string;
  diagramTypeFilter: string;
  isLoading: boolean;
  onSearchChange: (q: string) => void;
  onFilterChange: (t: string) => void;
  onCreateNew: () => void;
  onOpen: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}

export const VisualDashboard: React.FC<VisualDashboardProps> = ({
  visualizations,
  selectedId,
  searchQuery,
  diagramTypeFilter,
  isLoading,
  onSearchChange,
  onFilterChange,
  onCreateNew,
  onOpen,
  onDuplicate,
  onDelete,
}) => {
  return (
    <section
      aria-labelledby="visual-dashboard-heading"
      className="bg-bloom-paper border border-bloom-border rounded-2xl p-5 shadow-sm space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Network className="w-4 h-4 text-bloom-teal" aria-hidden="true" />
          <h2
            id="visual-dashboard-heading"
            className="text-base font-bold text-bloom-ink"
          >
            Saved Visualizations
          </h2>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-bloom-teal hover:bg-bloom-teal-dark text-white text-xs font-semibold"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Create new</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[150px]">
          <Search
            className="w-4 h-4 text-bloom-muted absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search diagrams..."
            aria-label="Search saved visualizations"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-bloom-border bg-white text-xs text-bloom-ink"
          />
        </div>

        <select
          aria-label="Filter by diagram type"
          value={diagramTypeFilter}
          onChange={(e) => onFilterChange(e.target.value)}
          className="px-2.5 py-2 rounded-xl border border-bloom-border bg-white text-xs text-bloom-ink"
        >
          <option value="">All types</option>
          <option value="mind_map">Mind map</option>
          <option value="concept_map">Concept map</option>
          <option value="flowchart">Flowchart</option>
          <option value="visual_summary">Visual summary</option>
        </select>
      </div>

      {isLoading ? (
        <p className="text-xs text-bloom-muted py-3" role="status">
          Loading visualizations...
        </p>
      ) : visualizations.length === 0 ? (
        <div className="p-4 rounded-xl bg-bloom-cream border border-bloom-border text-xs text-bloom-muted text-center">
          No visualizations saved yet. Generate a mind map, concept map,
          flowchart, or visual summary to get started.
        </div>
      ) : (
        <ul className="space-y-2">
          {visualizations.map((viz) => {
            const selected = viz.id === selectedId;
            return (
              <li
                key={viz.id}
                className={`p-3 rounded-xl border transition-colors ${
                  selected
                    ? "border-bloom-teal bg-bloom-teal-soft/40"
                    : "border-bloom-border bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-bloom-ink truncate">
                      {viz.title}
                    </p>
                    <p className="text-[11px] text-bloom-muted mt-0.5">
                      <span className="uppercase font-semibold">
                        {viz.diagram_type.replace("_", " ")}
                      </span>{" "}
                      • {viz.node_count} nodes • {viz.edge_count} links
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onOpen(viz.id)}
                      className="px-2.5 py-1 rounded-lg bg-bloom-teal text-white text-xs font-semibold"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicate(viz.id)}
                      aria-label={`Duplicate ${viz.title}`}
                      title="Duplicate"
                      className="p-1.5 rounded-lg border border-bloom-border bg-bloom-cream hover:bg-bloom-sand text-bloom-ink"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(viz.id)}
                      aria-label={`Delete ${viz.title}`}
                      title="Delete"
                      className="p-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
