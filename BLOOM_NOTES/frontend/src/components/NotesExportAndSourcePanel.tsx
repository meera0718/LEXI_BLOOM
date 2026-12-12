import React, { useState } from "react";
import { Download, ExternalLink, FileText } from "lucide-react";

import type { NoteExportFormat, NoteSource } from "@bloom-notes/api/notesTypes";

interface NotesExportAndSourcePanelProps {
  sources: NoteSource[];
  onExport: (format: NoteExportFormat) => Promise<void>;
  onOpenReaderSource: (documentId: string, pageNumber?: number | null) => void;
}

export const NotesExportAndSourcePanel: React.FC<NotesExportAndSourcePanelProps> = ({
  sources,
  onExport,
  onOpenReaderSource,
}) => {
  const [exporting, setExporting] = useState<NoteExportFormat | null>(null);

  const handleDownload = async (fmt: NoteExportFormat) => {
    setExporting(fmt);
    try {
      await onExport(fmt);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-600">
          <Download className="w-4 h-4 text-amber-800" aria-hidden="true" />
          <span>Export Note</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { fmt: "pdf", label: "PDF" },
              { fmt: "docx", label: "DOCX" },
              { fmt: "markdown", label: "Markdown" },
              { fmt: "txt", label: "TXT" },
            ] as const
          ).map(({ fmt, label }) => (
            <button
              key={fmt}
              type="button"
              disabled={exporting !== null}
              onClick={() => void handleDownload(fmt)}
              className="px-3 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-800 hover:bg-stone-100 disabled:opacity-50"
            >
              {exporting === fmt ? `Exporting ${label}...` : `Download ${label}`}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-600">
          <FileText className="w-4 h-4 text-amber-800" aria-hidden="true" />
          <span>Linked Learning Sources</span>
        </div>
        {sources.length === 0 ? (
          <p className="text-xs text-stone-500">Created directly inside BLOOM NOTES.</p>
        ) : (
          <ul className="space-y-2 text-xs">
            {sources.map((src) => (
              <li
                key={src.id}
                className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-2"
              >
                <div>
                  <p className="font-semibold text-stone-800 capitalize">
                    {src.source_type.replace(/_/g, " ")}
                    {src.source_page_number ? ` · Page ${src.source_page_number}` : ""}
                  </p>
                  {src.source_reference && (
                    <p className="text-stone-600">{src.source_reference}</p>
                  )}
                </div>
                {(src.source_type === "reader_document" ||
                  src.source_type === "reader_page") &&
                  src.source_id && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenReaderSource(src.source_id!, src.source_page_number)
                      }
                      className="inline-flex items-center gap-1 text-sky-800 font-semibold hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Open</span>
                    </button>
                  )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
