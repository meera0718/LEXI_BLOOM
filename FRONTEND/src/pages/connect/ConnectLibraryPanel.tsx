import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, RefreshCw, Search, Trash2 } from "lucide-react";
import type { ConnectLibraryCategory, ConnectLibraryItem } from "./connectTypes";

const CATEGORY_OPTIONS: Array<{ id: "all" | ConnectLibraryCategory; label: string }> = [
  { id: "all", label: "All Materials" },
  { id: "captured_webpages", label: "Captured Webpages" },
  { id: "reader_documents", label: "Saved Reader Docs" },
  { id: "simplifications", label: "Simplifications" },
  { id: "visuals", label: "Visual Explanations" },
  { id: "quizzes", label: "Quizzes" },
  { id: "vocabulary", label: "Vocabulary" },
  { id: "notes", label: "Notes" },
  { id: "learning_packs", label: "Learning Packs" },
];

interface ConnectLibraryPanelProps {
  items: ConnectLibraryItem[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onDelete: (category: ConnectLibraryCategory, itemId: string) => Promise<void>;
  onLoadCapturedDocument?: (documentId: string) => void;
}

export const ConnectLibraryPanel: React.FC<ConnectLibraryPanelProps> = ({
  items,
  loading,
  onRefresh,
  onDelete,
  onLoadCapturedDocument,
}) => {
  const [category, setCategory] = useState<"all" | ConnectLibraryCategory>("all");
  const [search, setSearch] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.source_website || "").toLowerCase().includes(q) ||
        item.content_type.toLowerCase().includes(q)
      );
    });
  }, [items, category, search]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#D8D1C5] bg-[#FFFDF9] p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#384553]">My Learning Library</h2>
            <p className="text-xs text-[#566675]">
              Synced saved materials from Chrome extension captures and your web workspaces.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8D1C5] bg-[#FFF8EE] px-3 py-1.5 text-xs font-semibold text-[#384553] hover:bg-[#DCECF7]/60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh Library</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setCategory(opt.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                category === opt.id
                  ? "bg-[#719D91] text-white"
                  : "border border-[#D8D1C5] bg-[#FFF8EE] text-[#384553] hover:bg-[#EAE2F5]/60"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="h-4 w-4 text-[#566675] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search library by title, website, or content type..."
            aria-label="Search my learning library"
            className="w-full rounded-xl border border-[#D8D1C5] bg-white pl-9 pr-3 py-2 text-sm text-[#384553]"
          />
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#D8D1C5] bg-[#FFFDF9] p-8 text-center text-sm text-[#566675]">
          Loading saved learning materials...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D8D1C5] bg-[#FFFDF9] p-8 text-center text-sm text-[#566675]">
          No saved items match this filter yet. Capture a webpage, paste learning text, or create study tools from your current source.
        </div>
      ) : (
        <div className="rounded-2xl border border-[#D8D1C5] bg-[#FFFDF9] divide-y divide-[#EDE6DA] shadow-sm">
          {filtered.map((item) => {
            const key = `${item.category}-${item.item_id}`;
            return (
              <div
                key={key}
                className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#DCECF7] px-2.5 py-0.5 text-[11px] font-bold text-[#384553]">
                      {item.content_type}
                    </span>
                    {item.source_website && (
                      <span className="rounded-full bg-[#A8CBBE]/40 px-2.5 py-0.5 text-[11px] font-medium text-[#384553]">
                        {item.source_website}
                      </span>
                    )}
                    <span className="text-[11px] uppercase font-semibold text-[#566675]">
                      {(item.status || "saved").replace(/_/g, " ")}
                    </span>
                  </div>
                  <p className="font-bold text-sm text-[#384553] truncate">{item.title}</p>
                  <p className="text-xs text-[#566675]">
                    Created {new Date(item.created_at).toLocaleString()} · Last activity{" "}
                    {new Date(item.last_activity || item.created_at).toLocaleString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {item.category === "captured_webpages" && onLoadCapturedDocument && (
                    <button
                      type="button"
                      onClick={() => onLoadCapturedDocument(item.item_id)}
                      className="rounded-xl border border-[#719D91] bg-[#E6F3F2] px-3 py-1.5 text-xs font-semibold text-[#384553] hover:bg-[#A8CBBE]/50"
                    >
                      Continue Learning
                    </button>
                  )}

                  <Link
                    to={item.app_path}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#D8D1C5] bg-[#FFF8EE] px-3 py-1.5 text-xs font-semibold text-[#384553] hover:bg-[#EAE2F5]/60"
                  >
                    <span>Open</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>

                  {confirmId === key ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deletingId === key}
                        onClick={async () => {
                          setDeletingId(key);
                          try {
                            await onDelete(item.category, item.item_id);
                            setConfirmId(null);
                          } finally {
                            setDeletingId(null);
                          }
                        }}
                        className="rounded-xl bg-rose-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        className="rounded-xl border border-[#D8D1C5] px-2.5 py-1.5 text-xs font-semibold text-[#384553]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Delete ${item.title}`}
                      onClick={() => setConfirmId(key)}
                      className="rounded-xl border border-[#D8D1C5] p-1.5 text-[#566675] hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
