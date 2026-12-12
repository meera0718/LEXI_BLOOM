import React, { useEffect, useRef } from "react";

interface VoiceTextDisplayProps {
  sentences: string[];
  currentSentenceIndex: number;
  isPlaying: boolean;
  sentenceHighlighting: boolean;
  autoScroll: boolean;
  onSelectSentence: (index: number) => void;
}

export const VoiceTextDisplay: React.FC<VoiceTextDisplayProps> = ({
  sentences,
  currentSentenceIndex,
  isPlaying,
  sentenceHighlighting,
  autoScroll,
  onSelectSentence,
}) => {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (autoScroll && activeRef.current && typeof activeRef.current.scrollIntoView === "function") {
      activeRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [autoScroll, currentSentenceIndex]);

  if (sentences.length === 0) {
    return (
      <div className="p-6 rounded-2xl bg-bloom-paper border border-bloom-border text-sm text-bloom-muted text-center">
        Add text above or send content from BLOOM READER or BLOOM SIMPLIFY to
        listen sentence by sentence.
      </div>
    );
  }

  return (
    <section
      aria-label="Guided sentence playback view"
      className="bg-bloom-paper border border-bloom-border rounded-2xl p-6 shadow-sm space-y-2.5 max-h-[420px] overflow-y-auto"
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-bloom-muted mb-2">
        Click any sentence to start listening from there
      </p>
      <div className="space-y-2 max-w-[70ch]">
        {sentences.map((sentence, idx) => {
          const isActive = idx === currentSentenceIndex;
          const highlightActive = isActive && sentenceHighlighting;

          return (
            <button
              key={`${idx}-${sentence.slice(0, 16)}`}
              ref={isActive ? activeRef : null}
              type="button"
              onClick={() => onSelectSentence(idx)}
              aria-current={isActive ? "step" : undefined}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-base leading-[1.75] transition-colors ${
                highlightActive
                  ? isPlaying
                    ? "bg-bloom-teal-soft border-2 border-bloom-teal text-bloom-ink font-semibold"
                    : "bg-amber-50 border border-bloom-amber/50 text-bloom-ink font-medium"
                  : "hover:bg-bloom-cream text-bloom-ink/85 border border-transparent"
              }`}
            >
              <span className="text-xs font-bold text-bloom-muted mr-2">
                [{idx + 1}]
              </span>
              <span>{sentence}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
