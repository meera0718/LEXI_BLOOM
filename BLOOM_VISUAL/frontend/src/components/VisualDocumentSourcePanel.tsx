import React, { useRef, useState } from "react";
import {
  CheckCircle2,
  FileText,
  FileUp,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import {
  getDocument,
  getDocumentContent,
  getExtractionStatus,
  reprocessDocument,
  uploadDocument,
} from "@bloom-reader/api/readerApi";
import type { DocumentMetadata } from "@bloom-reader/types/reader";
import { ApiError } from "@frontend/api/client";

const MAX_PDF_BYTES = 25 * 1024 * 1024;

export type VisualSourceInputTab = "upload_pdf" | "existing_doc" | "paste_text";

interface VisualDocumentSourcePanelProps {
  sourceTab: VisualSourceInputTab;
  onSourceTabChange: (tab: VisualSourceInputTab) => void;
  existingDocs: DocumentMetadata[];
  isLoadingDocs: boolean;
  selectedDoc: DocumentMetadata | null;
  onSelectDocument: (doc: DocumentMetadata | null) => void;
  onRefreshDocuments: () => Promise<void>;
  sourceText: string;
  onSourceTextChange: (text: string) => void;
  onStageChange: (
    stage: "idle" | "uploading_document" | "extracting_text" | "preparing_content"
  ) => void;
  onError: (message: string | null) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const VisualDocumentSourcePanel: React.FC<
  VisualDocumentSourcePanelProps
> = ({
  sourceTab,
  onSourceTabChange,
  existingDocs,
  isLoadingDocs,
  selectedDoc,
  onSelectDocument,
  onRefreshDocuments,
  sourceText,
  onSourceTextChange,
  onStageChange,
  onError,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgressPct, setUploadProgressPct] = useState(0);
  const [extractionStageLabel, setExtractionStageLabel] = useState<string | null>(
    null
  );
  const [extractionBusy, setExtractionBusy] = useState(false);
  const [extractedPreview, setExtractedPreview] = useState<string | null>(null);

  const pollExtractionUntilDone = async (docId: string) => {
    setExtractionBusy(true);
    onStageChange("extracting_text");
    setExtractionStageLabel("Extracting PDF text and running OCR if needed...");
    for (let attempt = 0; attempt < 60; attempt++) {
      const status = await getExtractionStatus(docId);
      const pct = status.latest_job?.progress_percentage ?? 25;
      setUploadProgressPct(Math.max(40, Math.min(95, pct)));
      if (status.latest_job?.processing_stage) {
        setExtractionStageLabel(
          `Stage: ${status.latest_job.processing_stage.replace(/_/g, " ")} (${pct}%)`
        );
      }

      if (status.processing_status === "completed") {
        onStageChange("preparing_content");
        const [refreshedDoc, content] = await Promise.all([
          getDocument(docId),
          getDocumentContent(docId),
        ]);
        const nonEmpty = content.pages.filter((p) => p.extracted_text.trim());
        if (nonEmpty.length === 0) {
          onSelectDocument(refreshedDoc);
          onError(
            "Extraction completed, but no readable text was detected in this PDF."
          );
          setExtractionStageLabel("No readable text extracted");
          setExtractionBusy(false);
          onStageChange("idle");
          return;
        }
        setUploadProgressPct(100);
        setExtractionStageLabel(
          `Extracted ${refreshedDoc.page_count} page(s) successfully.`
        );
        setExtractedPreview(
          nonEmpty
            .slice(0, 2)
            .map((p) => `[Page ${p.page_number}] ${p.extracted_text.slice(0, 180)}`)
            .join("\n")
        );
        onSelectDocument(refreshedDoc);
        await onRefreshDocuments();
        setExtractionBusy(false);
        onStageChange("idle");
        return;
      }

      if (status.processing_status === "failed") {
        const errMsg =
          status.latest_job?.error_message ||
          "PDF extraction failed. Check Tesseract/file integrity and click Retry Extraction.";
        await onRefreshDocuments();
        onError(errMsg);
        setExtractionStageLabel("Extraction failed");
        setExtractionBusy(false);
        onStageChange("idle");
        return;
      }

      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    onError("PDF extraction is still running in background. Refresh documents shortly.");
    setExtractionBusy(false);
    onStageChange("idle");
  };

  const validateAndUploadPdf = async (file: File) => {
    onError(null);
    setExtractedPreview(null);

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      onError("Only PDF files (.pdf) can be uploaded directly in BLOOM VISUAL.");
      return;
    }
    if (file.size === 0) {
      onError("The selected PDF file is empty.");
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      onError("PDF file exceeds the 25 MB upload limit.");
      return;
    }

    setSelectedFile(file);
    setExtractionBusy(true);
    setUploadProgressPct(25);
    onStageChange("uploading_document");
    setExtractionStageLabel("Uploading PDF to private BLOOM READER storage...");

    try {
      const uploaded = await uploadDocument(file);
      onSelectDocument(uploaded.document);
      await pollExtractionUntilDone(uploaded.document.id);
    } catch (err) {
      setExtractionBusy(false);
      onStageChange("idle");
      setExtractionStageLabel("Upload failed");
      onError(
        err instanceof ApiError
          ? err.message
          : "Failed to upload PDF document."
      );
    }
  };

  const handleRetryDocument = async (docId: string) => {
    onError(null);
    setExtractionBusy(true);
    try {
      await reprocessDocument(docId);
      await pollExtractionUntilDone(docId);
    } catch (err) {
      setExtractionBusy(false);
      onStageChange("idle");
      onError(
        err instanceof ApiError ? err.message : "Failed to retry extraction."
      );
    }
  };

  const handleSelectExisting = async (doc: DocumentMetadata) => {
    onError(null);
    setExtractedPreview(null);
    onSelectDocument(doc);
    if (doc.processing_status === "completed") {
      try {
        const content = await getDocumentContent(doc.id);
        const nonEmpty = content.pages.filter((p) => p.extracted_text.trim());
        setExtractedPreview(
          nonEmpty
            .slice(0, 2)
            .map((p) => `[Page ${p.page_number}] ${p.extracted_text.slice(0, 180)}`)
            .join("\n")
        );
      } catch {
        // Optional preview
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Option Switcher */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Content source options">
        <button
          type="button"
          role="tab"
          aria-selected={sourceTab === "upload_pdf"}
          onClick={() => onSourceTabChange("upload_pdf")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold border transition ${
            sourceTab === "upload_pdf"
              ? "bg-bloom-teal text-white border-bloom-teal"
              : "bg-white text-bloom-ink border-bloom-border hover:bg-bloom-sand"
          }`}
        >
          <FileUp className="w-4 h-4" aria-hidden="true" />
          Upload PDF
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={sourceTab === "existing_doc"}
          onClick={() => onSourceTabChange("existing_doc")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold border transition ${
            sourceTab === "existing_doc"
              ? "bg-bloom-teal text-white border-bloom-teal"
              : "bg-white text-bloom-ink border-bloom-border hover:bg-bloom-sand"
          }`}
        >
          <FileText className="w-4 h-4" aria-hidden="true" />
          Choose Existing Reader Document ({existingDocs.length})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={sourceTab === "paste_text"}
          onClick={() => onSourceTabChange("paste_text")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold border transition ${
            sourceTab === "paste_text"
              ? "bg-bloom-teal text-white border-bloom-teal"
              : "bg-white text-bloom-ink border-bloom-border hover:bg-bloom-sand"
          }`}
        >
          Paste Learning Text
        </button>
      </div>

      {/* OPTION 1: Upload PDF */}
      {sourceTab === "upload_pdf" && (
        <div className="space-y-3">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void validateAndUploadPdf(file);
            }}
            className={`rounded-2xl border-2 border-dashed p-5 text-center transition ${
              isDragging
                ? "border-bloom-teal bg-bloom-teal-soft"
                : "border-bloom-border bg-white"
            }`}
          >
            <Upload className="w-7 h-7 mx-auto mb-2 text-bloom-teal" aria-hidden="true" />
            <p className="text-sm font-semibold text-bloom-ink">
              Drag & drop a PDF here, or browse your computer
            </p>
            <p className="text-xs text-bloom-muted mt-1">
              Supports native-text, scanned, and mixed PDFs via BLOOM READER + Tesseract OCR (max 25 MB).
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              aria-label="Upload PDF document for BLOOM VISUAL"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void validateAndUploadPdf(f);
              }}
            />

            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                disabled={extractionBusy}
                onClick={() => fileInputRef.current?.click()}
                className="rounded-xl bg-bloom-teal px-4 py-2 text-xs font-semibold text-white hover:bg-bloom-teal-dark disabled:opacity-50"
              >
                {selectedFile ? "Replace PDF" : "Browse PDF"}
              </button>

              {(selectedFile || selectedDoc) && (
                <button
                  type="button"
                  disabled={extractionBusy}
                  onClick={() => {
                    setSelectedFile(null);
                    setExtractedPreview(null);
                    setExtractionStageLabel(null);
                    setUploadProgressPct(0);
                    onSelectDocument(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-bloom-border bg-white px-3 py-2 text-xs font-semibold text-bloom-ink hover:bg-bloom-sand"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove PDF
                </button>
              )}
            </div>
          </div>

          {(selectedFile || selectedDoc) && (
            <div className="rounded-xl border border-bloom-border bg-white p-3 text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-bloom-ink">
                  {selectedFile?.name || selectedDoc?.original_filename}
                  {selectedFile
                    ? ` (${formatBytes(selectedFile.size)})`
                    : selectedDoc
                    ? ` (${formatBytes(selectedDoc.file_size)})`
                    : ""}
                </span>
                {selectedDoc?.processing_status === "completed" && (
                  <span className="inline-flex items-center gap-1 text-teal-800 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Ready ({selectedDoc.page_count} page(s))
                  </span>
                )}
              </div>

              {extractionStageLabel && (
                <p className="text-bloom-muted flex items-center gap-1.5">
                  {extractionBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {extractionStageLabel}
                </p>
              )}

              {extractionBusy && (
                <div className="h-2 w-full rounded-full bg-bloom-sand overflow-hidden">
                  <div
                    className="h-full bg-bloom-teal transition-all"
                    style={{ width: `${uploadProgressPct}%` }}
                  />
                </div>
              )}

              {selectedDoc?.processing_status === "failed" && (
                <button
                  type="button"
                  onClick={() => void handleRetryDocument(selectedDoc.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-400 bg-amber-50 px-3 py-1 font-semibold text-amber-900"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry Extraction
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* OPTION 2: Existing Reader Document */}
      {sourceTab === "existing_doc" && (
        <div className="space-y-2.5">
          {isLoadingDocs ? (
            <p className="text-xs text-bloom-muted">Loading documents from BLOOM READER...</p>
          ) : existingDocs.length === 0 ? (
            <p className="text-xs text-bloom-muted">
              No existing documents in BLOOM READER yet. Switch to Upload PDF above to add one.
            </p>
          ) : (
            <div className="max-h-56 overflow-y-auto space-y-1.5 rounded-xl border border-bloom-border bg-white p-2">
              {existingDocs.map((doc) => {
                const isSelected = selectedDoc?.id === doc.id;
                const ready = doc.processing_status === "completed";
                return (
                  <div
                    key={doc.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                      isSelected
                        ? "border-bloom-teal bg-bloom-teal-soft"
                        : "border-bloom-border bg-bloom-paper"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void handleSelectExisting(doc)}
                      className="text-left flex-1 min-w-0"
                    >
                      <p className="font-bold truncate text-bloom-ink">
                        {doc.original_filename}
                      </p>
                      <p className="text-[11px] text-bloom-muted">
                        {doc.original_format.toUpperCase()} · {doc.page_count} page(s) · Status:{" "}
                        <strong className={ready ? "text-teal-800" : "text-amber-800"}>
                          {doc.processing_status}
                        </strong>
                      </p>
                    </button>

                    {!ready && (
                      <button
                        type="button"
                        disabled={extractionBusy}
                        onClick={() => void handleRetryDocument(doc.id)}
                        className="inline-flex items-center gap-1 rounded border border-amber-400 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Retry Extraction
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* OPTION 3: Manual Learning Text */}
      {sourceTab === "paste_text" && (
        <div>
          <label
            htmlFor="visual-source-text"
            className="block text-xs font-medium text-bloom-ink mb-1"
          >
            Learning content
          </label>
          <textarea
            id="visual-source-text"
            rows={5}
            value={sourceText}
            onChange={(e) => onSourceTextChange(e.target.value)}
            placeholder="Paste educational text, processes, or concepts to visualize..."
            className="w-full p-3.5 rounded-xl border border-bloom-border bg-white text-sm leading-relaxed"
          />
        </div>
      )}

      {extractedPreview && sourceTab !== "paste_text" && (
        <div className="rounded-xl border border-bloom-border bg-bloom-sand/50 p-3 text-xs space-y-1">
          <p className="font-bold text-bloom-ink">Extracted Content Preview</p>
          <pre className="whitespace-pre-wrap font-sans text-bloom-muted leading-snug">
            {extractedPreview}
          </pre>
        </div>
      )}
    </div>
  );
};
