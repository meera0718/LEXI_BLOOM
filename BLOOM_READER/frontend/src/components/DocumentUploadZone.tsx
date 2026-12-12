import React, { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileUp,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import type { ExtractionJob } from "@bloom-reader/types/reader";

const SUPPORTED_FORMATS = ["PDF", "DOCX", "TXT", "PPTX", "JPG", "JPEG", "PNG"];

interface DocumentUploadZoneProps {
  isUploading: boolean;
  uploadProgress: number;
  activeJob: ExtractionJob | null;
  error: string | null;
  onUpload: (file: File, ocrLanguage?: string) => Promise<boolean>;
  onClearError: () => void;
  onClose?: () => void;
}

export const DocumentUploadZone: React.FC<DocumentUploadZoneProps> = ({
  isUploading,
  uploadProgress,
  activeJob,
  error,
  onUpload,
  onClearError,
  onClose,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [ocrLanguage, setOcrLanguage] = useState("eng");
  const [showFormatsInfo, setShowFormatsInfo] = useState(false);
  const [lastFile, setLastFile] = useState<File | null>(null);

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    onClearError();
    setLastFile(file);
    await onUpload(file, ocrLanguage);
  };

  const isProcessing =
    activeJob?.status === "queued" || activeJob?.status === "processing";

  return (
    <section
      aria-labelledby="upload-heading"
      className="rounded-2xl border border-[#D4DFD9] bg-[#FFFDF9] p-4 sm:p-5 shadow-sm space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="upload-heading" className="text-base font-bold text-[#384553]">
            Upload Study Document
          </h2>
          <p className="text-xs text-[#566675]">
            Opens automatically in the reader as soon as extraction & OCR finish.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="ocr-lang-select"
            className="text-xs font-medium text-[#566675]"
          >
            OCR Language:
          </label>
          <select
            id="ocr-lang-select"
            value={ocrLanguage}
            onChange={(e) => setOcrLanguage(e.target.value)}
            className="px-2.5 py-1 rounded-lg border border-[#D4DFD9] bg-white text-xs font-medium text-[#384553]"
          >
            <option value="eng">English (eng)</option>
          </select>
          {onClose && (
            <button
              type="button"
              aria-label="Close upload panel"
              onClick={onClose}
              className="rounded-lg p-1 text-[#566675] hover:bg-[#FFF8EE]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const dropped = e.dataTransfer.files?.[0];
          void handleFile(dropped);
        }}
        className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
          isDragging
            ? "border-[#719D91] bg-[#DCECF7]/50"
            : "border-[#D4DFD9] bg-[#FFF8EE]/70"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          aria-label="Choose document file to upload"
          accept=".pdf,.docx,.txt,.pptx,.jpg,.jpeg,.png"
          className="hidden"
          onChange={(e) => {
            const chosen = e.target.files?.[0];
            void handleFile(chosen);
            e.target.value = "";
          }}
        />

        <FileUp
          className="w-7 h-7 mx-auto text-[#719D91] mb-1.5"
          aria-hidden="true"
        />
        <p className="text-sm font-semibold text-[#384553] mb-2">
          Drag and drop your file here, or browse
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            disabled={isUploading || isProcessing}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#719D91] hover:opacity-95 text-white text-xs font-semibold disabled:opacity-60 transition"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Uploading ({uploadProgress}%)</span>
              </>
            ) : (
              <span>Choose file</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowFormatsInfo((v) => !v)}
            aria-expanded={showFormatsInfo}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#D4DFD9] bg-white text-xs font-semibold text-[#384553] hover:bg-[#FFF8EE]"
          >
            <span>Supported formats</span>
            {showFormatsInfo ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {showFormatsInfo && (
          <div className="mt-3 rounded-xl border border-[#D4DFD9] bg-white p-3 text-left text-xs text-[#566675] space-y-1.5">
            <div className="flex flex-wrap gap-1.5" aria-label="Supported formats">
              {SUPPORTED_FORMATS.map((fmt) => (
                <span
                  key={fmt}
                  className="px-2 py-0.5 rounded-md bg-[#DCECF7]/70 text-[#384553] font-semibold text-[11px]"
                >
                  {fmt}
                </span>
              ))}
            </div>
            <p>
              Native PDFs extract instantly; scanned PDFs and JPG/PNG images automatically run Tesseract OCR preserving page boundaries.
            </p>
          </div>
        )}
      </div>

      {isUploading && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs font-medium text-[#384553]">
            <span>Uploading {lastFile?.name || "document"}...</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#D4DFD9] overflow-hidden">
            <div
              className="h-full bg-[#719D91] transition-all"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {activeJob && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[#D4DFD9] bg-[#FFF8EE] p-3 space-y-1.5"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[#384553]">
            <span className="inline-flex items-center gap-1.5">
              {activeJob.status === "completed" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              ) : activeJob.status === "failed" ? (
                <AlertCircle className="h-4 w-4 text-red-700" aria-hidden="true" />
              ) : (
                <Loader2 className="h-4 w-4 animate-spin text-[#719D91]" aria-hidden="true" />
              )}
              <span className="capitalize">
                {activeJob.processing_stage.replace(/_/g, " ")} ({activeJob.status})
              </span>
            </span>
            <span>{activeJob.progress_percentage}%</span>
          </div>

          <div className="h-1.5 w-full rounded-full bg-[#D4DFD9] overflow-hidden">
            <div
              className={`h-full transition-all ${
                activeJob.status === "failed" ? "bg-red-600" : "bg-[#719D91]"
              }`}
              style={{ width: `${activeJob.progress_percentage}%` }}
            />
          </div>

          {activeJob.error_message && (
            <p className="text-xs text-red-800">{activeJob.error_message}</p>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-red-900"
        >
          <span>{error}</span>
          {lastFile && (
            <button
              type="button"
              onClick={() => void handleFile(lastFile)}
              className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-white px-2.5 py-1 font-semibold hover:bg-red-100"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry upload</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
};
