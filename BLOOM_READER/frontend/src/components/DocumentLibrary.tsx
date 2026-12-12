import React, { useMemo, useState } from "react";
import {
  Check,
  FileText,
  Info,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { DocumentMetadata, LibrarySortBy } from "@bloom-reader/types/reader";

interface DocumentLibraryProps {
  documents: DocumentMetadata[];
  selectedDocumentId: string | null;
  isLoading: boolean;
  onOpenDocument: (documentId: string) => void;
  onRenameDocument: (documentId: string, filename: string) => Promise<boolean>;
  onDeleteDocument: (documentId: string) => void;
  onReprocessDocument: (documentId: string) => void;
  onInspectDocument: (documentId: string) => void;
  formatFilter: string;
  onFormatFilterChange: (fmt: string) => void;
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
  sortBy: LibrarySortBy;
  onSortByChange: (sort: LibrarySortBy) => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onClose?: () => void;
}

const STATUS_BADGES: Record<string, string> = {
  completed: "bg-[#A8CBBE]/45 text-[#384553]",
  processing: "bg-amber-100 text-amber-900",
  queued: "bg-[#DCECF7] text-[#384553]",
  failed: "bg-red-100 text-red-900",
};

function formatFileSize(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const DocumentLibrary: React.FC<DocumentLibraryProps> = ({
  documents,
  selectedDocumentId,
  isLoading,
  onOpenDocument,
  onRenameDocument,
  onDeleteDocument,
  onReprocessDocument,
  onInspectDocument,
  formatFilter,
  onFormatFilterChange,
  statusFilter,
  onStatusFilterChange,
  sortBy,
  onSortByChange,
  searchQuery,
  onSearchQueryChange,
  onClose,
}) => {
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Compute duplicate filenames so duplicate names always display an explicit distinguisher
  const duplicateNames = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of documents) {
      counts.set(d.original_filename, (counts.get(d.original_filename) || 0) + 1);
    }
    return new Set(
      [...counts.entries()].filter(([, c]) => c > 1).map(([name]) => name)
    );
  }, [documents]);

  const recentDocs = useMemo(() => documents.slice(0, 4), [documents]);

  const submitRename = async (docId: string) => {
    const cleaned = renameDraft.trim();
    if (!cleaned) return;
    const ok = await onRenameDocument(docId, cleaned);
    if (ok) {
      setRenamingId(null);
    }
  };

  return (
    <section
      aria-labelledby="library-heading"
      className="rounded-2xl border border-[#D4DFD9] bg-[#FFFDF9] p-4 sm:p-5 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="library-heading" className="text-base sm:text-lg font-bold text-[#384553]">
            Document Library
          </h2>
          <p className="text-xs text-[#566675]">
            {documents.length} {documents.length === 1 ? "document" : "documents"} available
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            aria-label="Close document library"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#566675] hover:bg-[#FFF8EE]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {recentDocs.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#566675]">
            Recently Opened & Uploaded
          </p>
          <div className="flex flex-wrap gap-1.5">
            {recentDocs.map((doc) => (
              <button
                key={`recent-${doc.id}`}
                type="button"
                onClick={() => onOpenDocument(doc.id)}
                className={`px-2.5 py-1 rounded-xl border text-xs font-medium truncate max-w-[210px] transition ${
                  doc.id === selectedDocumentId
                    ? "border-[#719D91] bg-[#DCECF7] text-[#384553]"
                    : "border-[#D4DFD9] bg-[#FFF8EE] text-[#384553] hover:bg-[#EAE2F5]/60"
                }`}
              >
                {doc.original_filename}
                {duplicateNames.has(doc.original_filename)
                  ? ` · #${doc.id.slice(0, 4)}`
                  : ""}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search, Format Filter, Status Filter, Sort */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search
            className="w-4 h-4 text-[#566675] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Search documents..."
            aria-label="Search uploaded documents"
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-[#D4DFD9] bg-white text-xs text-[#384553]"
          />
        </div>

        <select
          aria-label="Filter by file format"
          value={formatFilter}
          onChange={(e) => onFormatFilterChange(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl border border-[#D4DFD9] bg-white text-xs font-medium text-[#384553]"
        >
          <option value="">All formats</option>
          <option value="pdf">PDF</option>
          <option value="docx">DOCX</option>
          <option value="txt">TXT</option>
          <option value="pptx">PPTX</option>
          <option value="jpg">JPG</option>
          <option value="jpeg">JPEG</option>
          <option value="png">PNG</option>
        </select>

        <select
          aria-label="Filter by processing status"
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl border border-[#D4DFD9] bg-white text-xs font-medium text-[#384553]"
        >
          <option value="">All statuses</option>
          <option value="completed">Completed</option>
          <option value="processing">Processing</option>
          <option value="failed">Failed</option>
        </select>

        <select
          aria-label="Sort documents"
          value={sortBy}
          onChange={(e) => onSortByChange(e.target.value as LibrarySortBy)}
          className="px-2.5 py-1.5 rounded-xl border border-[#D4DFD9] bg-white text-xs font-medium text-[#384553]"
        >
          <option value="recently_opened">Sort: Recently opened</option>
          <option value="upload_date">Sort: Upload date</option>
          <option value="alphabetical">Sort: Alphabetical</option>
        </select>
      </div>

      {isLoading ? (
        <p className="text-xs text-[#566675] py-4" role="status">
          Loading your documents...
        </p>
      ) : documents.length === 0 ? (
        <div className="p-6 rounded-xl bg-[#FFF8EE] border border-[#D4DFD9] text-center space-y-1">
          <FileText
            className="w-7 h-7 mx-auto text-[#719D91]"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-[#384553]">
            No matching documents found
          </p>
          <p className="text-xs text-[#566675]">
            Upload a PDF, Word file, text file, presentation, or scanned image to begin reading.
          </p>
        </div>
      ) : (
        <ul className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {documents.map((doc) => {
            const isSelected = doc.id === selectedDocumentId;
            const statusClass =
              STATUS_BADGES[doc.processing_status] ?? "bg-[#FFF8EE] text-[#384553]";
            const isDuplicate = duplicateNames.has(doc.original_filename);
            const isRenaming = renamingId === doc.id;
            const isConfirmingDel = confirmDeleteId === doc.id;

            return (
              <li
                key={doc.id}
                className={`p-3 rounded-xl border transition-colors ${
                  isSelected
                    ? "border-[#719D91] bg-[#DCECF7]/35"
                    : "border-[#D4DFD9] bg-white hover:bg-[#FFF8EE]/50"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    {isRenaming ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") void submitRename(doc.id);
                            if (e.key === "Escape") setRenamingId(null);
                          }}
                          aria-label={`Rename ${doc.original_filename}`}
                          className="flex-1 rounded-lg border border-[#719D91] bg-white px-2.5 py-1 text-xs text-[#384553]"
                        />
                        <button
                          type="button"
                          aria-label="Save rename"
                          onClick={() => void submitRename(doc.id)}
                          className="rounded-lg bg-[#719D91] p-1 text-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel rename"
                          onClick={() => setRenamingId(null)}
                          className="rounded-lg border border-[#D4DFD9] p-1 text-[#566675]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 min-w-0">
                        <p
                          className="text-sm font-semibold text-[#384553] truncate"
                          title={doc.original_filename}
                        >
                          {doc.original_filename}
                        </p>
                        {isDuplicate && (
                          <span className="shrink-0 rounded-md bg-[#EAE2F5] px-1.5 py-0.5 text-[10px] font-bold text-[#384553]">
                            #{doc.id.slice(0, 4)}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#566675]">
                      <span className="uppercase font-bold text-[#384553]">
                        {doc.original_format}
                      </span>
                      <span>·</span>
                      <span>Uploaded {new Date(doc.created_at).toLocaleString()}</span>
                      <span>·</span>
                      <span>{formatFileSize(doc.file_size)}</span>
                      {doc.page_count > 0 && (
                        <>
                          <span>·</span>
                          <span>
                            {doc.page_count}{" "}
                            {doc.original_format === "pptx" ? "slides" : "pages"}
                          </span>
                        </>
                      )}
                      {doc.last_opened_at && (
                        <>
                          <span>·</span>
                          <span>
                            Opened {new Date(doc.last_opened_at).toLocaleDateString()}
                          </span>
                        </>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${statusClass}`}
                      >
                        {doc.processing_status}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenDocument(doc.id)}
                      className="px-3 py-1.5 rounded-xl bg-[#719D91] hover:opacity-95 text-white text-xs font-semibold"
                    >
                      Open
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(doc.id);
                        setRenameDraft(doc.original_filename);
                      }}
                      aria-label={`Rename ${doc.original_filename}`}
                      title="Rename document"
                      className="p-1.5 rounded-lg border border-[#D4DFD9] bg-[#FFF8EE] hover:bg-[#DCECF7]/60 text-[#384553]"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onInspectDocument(doc.id)}
                      aria-label={`Processing details for ${doc.original_filename}`}
                      title="Processing details"
                      className="p-1.5 rounded-lg border border-[#D4DFD9] bg-[#FFF8EE] hover:bg-[#DCECF7]/60 text-[#384553]"
                    >
                      <Info className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onReprocessDocument(doc.id)}
                      aria-label={`Reprocess ${doc.original_filename}`}
                      title="Reprocess extraction"
                      className="p-1.5 rounded-lg border border-[#D4DFD9] bg-[#FFF8EE] hover:bg-[#DCECF7]/60 text-[#384553]"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>

                    {isConfirmingDel ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onDeleteDocument(doc.id);
                          }}
                          className="rounded-lg bg-red-600 px-2 py-1 text-[11px] font-semibold text-white"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-[#D4DFD9] px-2 py-1 text-[11px] font-semibold text-[#384553]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(doc.id)}
                        aria-label={`Delete ${doc.original_filename}`}
                        title="Delete document"
                        className="p-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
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
