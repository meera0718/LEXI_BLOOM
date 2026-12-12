import React, { useState } from "react";
import {
  AlertTriangle,
  BookMarked,
  Check,
  CheckSquare,
  Columns2,
  Copy,
  FileText,
  Headphones,
  Layers,
  Network,
  RefreshCw,
} from "lucide-react";
import type { LensTransfer } from "@bloom-lens/api/lensTypes";
import type { NotesTransfer } from "@bloom-notes/api/notesTypes";
import type { QuizTransfer } from "@bloom-quiz/types/quiz";
import type {
  SimplificationCompareResponse,
  SimplificationMode,
  SimplificationResult,
} from "@bloom-simplify/types/simplify";
import type { VisualTransfer } from "@bloom-visual/types/visual";
import type { VoiceTransfer } from "@bloom-voice/types/voice";
import type { WordsTransfer } from "@bloom-words/types/words";

interface ComparisonWorkspaceProps {
  result: SimplificationResult;
  comparison: SimplificationCompareResponse | null;
  isRegenerating: boolean;
  onRegenerate: (mode: SimplificationMode) => void;
  onCompare: () => void;
  onListenResult?: (transfer: VoiceTransfer) => void;
  onVisualizeResult?: (transfer: VisualTransfer) => void;
  onQuizResult?: (transfer: QuizTransfer) => void;
  onExploreWord?: (transfer: WordsTransfer) => void;
  onNotesResult?: (transfer: NotesTransfer) => void;
  onLensResult?: (transfer: LensTransfer) => void;
}

export const ComparisonWorkspace: React.FC<ComparisonWorkspaceProps> = ({
  result,
  comparison,
  isRegenerating,
  onRegenerate,
  onCompare,
  onListenResult,
  onVisualizeResult,
  onQuizResult,
  onExploreWord,
  onNotesResult,
  onLensResult,
}) => {
  const [activeTab, setActiveTab] = useState<"simplified" | "original">(
    "simplified"
  );
  const [viewMode, setViewMode] = useState<"side_by_side" | "aligned">(
    "side_by_side"
  );
  const [copiedTarget, setCopiedTarget] = useState<
    "simplified" | "original" | null
  >(null);

  const handleCopy = async (target: "simplified" | "original", text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget(null), 1800);
    } catch {
      // Clipboard blocked in some non-HTTPS test runners
    }
  };

  return (
    <section
      aria-labelledby="simplify-result-heading"
      className="bg-bloom-paper border border-bloom-border rounded-2xl p-5 sm:p-6 shadow-sm space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-bloom-border">
        <div>
          <h2
            id="simplify-result-heading"
            className="text-lg font-bold text-bloom-ink"
          >
            Simplified Result
          </h2>
          <p className="text-xs text-bloom-muted mt-0.5">
            Mode:{" "}
            <span className="font-semibold uppercase">
              {result.simplification_mode.replace("_", " ")}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onListenResult && (
            <button
              type="button"
              onClick={() =>
                onListenResult({
                  source_type: "simplify_result",
                  source_result_id: result.id,
                  source_document_id: result.source_document_id,
                  source_page_number: result.source_page_number,
                  session_title: `Simplified (${result.simplification_mode.replace("_", " ")})`,
                  source_text: result.simplified_text,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-bloom-border bg-white hover:bg-bloom-sand text-xs font-semibold text-bloom-ink"
            >
              <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Listen in BLOOM VOICE</span>
            </button>
          )}

          {onVisualizeResult && (
            <button
              type="button"
              onClick={() =>
                onVisualizeResult({
                  source_type: "simplify_result",
                  source_result_id: result.id,
                  source_document_id: result.source_document_id,
                  source_page_number: result.source_page_number,
                  title: "Visual from Simplified Text",
                  source_text: result.simplified_text,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-bloom-border bg-white hover:bg-bloom-sand text-xs font-semibold text-bloom-ink"
            >
              <Network className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Visualize in BLOOM VISUAL</span>
            </button>
          )}

          {onQuizResult && (
            <button
              type="button"
              onClick={() =>
                onQuizResult({
                  source_type: "simplify_result",
                  source_result_id: result.id,
                  source_document_id: result.source_document_id,
                  title: `Quiz from Simplified (${result.simplification_mode.replace("_", " ")})`,
                  source_text: result.simplified_text,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-bloom-border bg-white hover:bg-bloom-sand text-xs font-semibold text-bloom-ink"
            >
              <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Quiz from Simplified</span>
            </button>
          )}

          {onExploreWord && (
            <button
              type="button"
              onClick={() => {
                const candidateWord = (
                  result.difficult_terms?.[0]?.word ||
                  result.simplified_text
                    .split(/\s+/)
                    .find((w) => w.replace(/[^a-zA-Z]/g, "").length >= 6) ||
                  ""
                ).replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, "");
                if (!candidateWord) return;
                const sentenceMatch =
                  result.simplified_text
                    .split(/(?<=[.!?])\s+/)
                    .find((s) =>
                      s.toLowerCase().includes(candidateWord.toLowerCase())
                    ) || result.simplified_text.slice(0, 300);
                onExploreWord({
                  word: candidateWord,
                  context_sentence: sentenceMatch.trim(),
                  source_type: "simplify_result",
                  source_result_id: result.id,
                  source_document_id: result.source_document_id,
                  source_page_number: result.source_page_number,
                });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-bloom-border bg-white hover:bg-bloom-sand text-xs font-semibold text-bloom-ink"
            >
              <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Explore Key Word</span>
            </button>
          )}

          {onNotesResult && (
            <button
              type="button"
              onClick={() =>
                onNotesResult({
                  source_type: "simplify_result",
                  source_id: result.id,
                  source_page_number: result.source_page_number,
                  title: `Notes (${result.simplification_mode.replace("_", " ")})`,
                  source_text: result.simplified_text,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-bloom-border bg-white hover:bg-bloom-sand text-xs font-semibold text-bloom-ink"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Save to BLOOM NOTES</span>
            </button>
          )}

          {onLensResult && (
            <button
              type="button"
              onClick={() =>
                onLensResult({
                  source_type: "simplify_result",
                  source_id: result.id,
                  page_number: result.source_page_number,
                  title: `Simplified (${result.simplification_mode})`,
                  source_text: result.simplified_text,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-xs font-semibold text-indigo-950"
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Open in BLOOM LENS</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (!comparison) onCompare();
              setViewMode((prev) =>
                prev === "side_by_side" ? "aligned" : "side_by_side"
              );
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-bloom-border bg-white hover:bg-bloom-sand text-xs font-semibold text-bloom-ink"
          >
            <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {viewMode === "side_by_side"
                ? "Paragraph alignment"
                : "Standard side-by-side"}
            </span>
          </button>

          <button
            type="button"
            disabled={isRegenerating}
            onClick={() =>
              onRegenerate(result.simplification_mode as SimplificationMode)
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-bloom-teal hover:bg-bloom-teal-dark text-white text-xs font-semibold disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRegenerating ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>{isRegenerating ? "Regenerating..." : "Regenerate"}</span>
          </button>
        </div>
      </div>

      {/* Warnings */}
      {result.warnings.length > 0 && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2"
        >
          <AlertTriangle
            className="w-4 h-4 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div>
            {result.warnings.map((w, idx) => (
              <p key={idx}>{w}</p>
            ))}
          </div>
        </div>
      )}

      {/* Mobile Tab Switcher */}
      <div className="flex md:hidden gap-2" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "simplified"}
          onClick={() => setActiveTab("simplified")}
          className={`flex-1 py-2 rounded-xl text-sm font-semibold border ${
            activeTab === "simplified"
              ? "bg-bloom-teal text-white border-bloom-teal"
              : "bg-white text-bloom-ink border-bloom-border"
          }`}
        >
          Simplified
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "original"}
          onClick={() => setActiveTab("original")}
          className={`flex-1 py-2 rounded-xl text-sm font-semibold border ${
            activeTab === "original"
              ? "bg-bloom-teal text-white border-bloom-teal"
              : "bg-white text-bloom-ink border-bloom-border"
          }`}
        >
          Original
        </button>
      </div>

      {/* Comparison Content */}
      {viewMode === "aligned" && comparison ? (
        <div className="space-y-4">
          {comparison.paragraph_pairs.map((pair) => (
            <div
              key={pair.index}
              className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-bloom-cream border border-bloom-border"
            >
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-bloom-muted mb-1">
                  Original (Paragraph {pair.index})
                </p>
                <p className="text-base leading-relaxed text-bloom-ink whitespace-pre-wrap">
                  {pair.original || "—"}
                </p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-bloom-teal mb-1">
                  Simplified (Paragraph {pair.index})
                </p>
                <p className="text-base leading-relaxed text-bloom-ink whitespace-pre-wrap">
                  {pair.simplified || "—"}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Original */}
          <div
            className={`${
              activeTab === "original" ? "block" : "hidden md:block"
            } p-5 rounded-xl bg-bloom-cream border border-bloom-border`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-bloom-muted">
                Original Text
              </h3>
              <button
                type="button"
                onClick={() => void handleCopy("original", result.original_text)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-bloom-border text-xs font-medium text-bloom-ink hover:bg-bloom-sand"
              >
                {copiedTarget === "original" ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy original</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-base leading-[1.7] tracking-wide text-bloom-ink whitespace-pre-wrap max-w-[68ch]">
              {result.original_text}
            </p>
          </div>

          {/* Simplified */}
          <div
            className={`${
              activeTab === "simplified" ? "block" : "hidden md:block"
            } p-5 rounded-xl bg-white border-2 border-bloom-teal/30`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-bloom-teal">
                Simplified Text
              </h3>
              <button
                type="button"
                onClick={() =>
                  void handleCopy("simplified", result.simplified_text)
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-bloom-cream border border-bloom-border text-xs font-medium text-bloom-ink hover:bg-bloom-sand"
              >
                {copiedTarget === "simplified" ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy simplified</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-base leading-[1.75] tracking-wide text-bloom-ink whitespace-pre-wrap max-w-[68ch]">
              {result.simplified_text}
            </p>
          </div>
        </div>
      )}

      {/* Key Concepts Preserved */}
      {result.key_concepts.length > 0 && (
        <div className="pt-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-bloom-muted mb-2">
            Key Concepts Preserved
          </h3>
          <div className="flex flex-wrap gap-2">
            {result.key_concepts.map((concept, i) => (
              <span
                key={`${concept}-${i}`}
                className="px-3 py-1 rounded-full bg-bloom-teal-soft text-bloom-teal-dark text-xs font-semibold"
              >
                {concept}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
