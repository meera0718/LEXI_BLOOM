import React from "react";
import {
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Square,
} from "lucide-react";
import type { VoicePlaybackStatus } from "@bloom-voice/types/voice";

interface PlaybackControlsProps {
  playbackStatus: VoicePlaybackStatus;
  totalSentences: number;
  currentSentenceIndex: number;
  speechSupported: boolean;
  onPlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onRepeat: () => void;
  onPrevious: () => void;
  onNext: () => void;
}

export const PlaybackControls: React.FC<PlaybackControlsProps> = ({
  playbackStatus,
  totalSentences,
  currentSentenceIndex,
  speechSupported,
  onPlay,
  onPause,
  onResume,
  onStop,
  onRepeat,
  onPrevious,
  onNext,
}) => {
  const hasSentences = totalSentences > 0;
  const progressPercent = hasSentences
    ? Math.round(((currentSentenceIndex + 1) / totalSentences) * 100)
    : 0;

  return (
    <section
      aria-label="Audio playback controls"
      className="bg-bloom-paper border border-bloom-border rounded-2xl p-5 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-bloom-muted">
        <span className="font-semibold text-bloom-ink">
          Playback status:{" "}
          <span className="uppercase text-bloom-teal">{playbackStatus}</span>
        </span>
        <span>
          {hasSentences
            ? `Sentence ${currentSentenceIndex + 1} of ${totalSentences} (${progressPercent}%)`
            : "No sentences loaded"}
        </span>
      </div>

      <div className="w-full h-2.5 rounded-full bg-bloom-sand overflow-hidden">
        <div
          className="h-full bg-bloom-teal transition-all"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {playbackStatus === "playing" ? (
          <button
            type="button"
            onClick={onPause}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-bloom-teal hover:bg-bloom-teal-dark text-white text-sm font-semibold"
          >
            <Pause className="w-4 h-4" aria-hidden="true" />
            <span>Pause</span>
          </button>
        ) : playbackStatus === "paused" ? (
          <button
            type="button"
            disabled={!speechSupported || !hasSentences}
            onClick={onResume}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-bloom-teal hover:bg-bloom-teal-dark text-white text-sm font-semibold disabled:opacity-50"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Resume</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={!speechSupported || !hasSentences}
            onClick={onPlay}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-bloom-teal hover:bg-bloom-teal-dark text-white text-sm font-semibold disabled:opacity-50"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Play</span>
          </button>
        )}

        <button
          type="button"
          disabled={playbackStatus === "ready" || playbackStatus === "stopped"}
          onClick={onStop}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-bloom-border bg-white hover:bg-bloom-sand text-sm font-semibold text-bloom-ink disabled:opacity-40"
        >
          <Square className="w-4 h-4" aria-hidden="true" />
          <span>Stop</span>
        </button>

        <button
          type="button"
          disabled={!speechSupported || !hasSentences}
          onClick={onRepeat}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-bloom-border bg-white hover:bg-bloom-sand text-sm font-semibold text-bloom-ink disabled:opacity-40"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          <span>Repeat sentence</span>
        </button>

        <button
          type="button"
          disabled={!hasSentences || currentSentenceIndex <= 0}
          onClick={onPrevious}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-bloom-border bg-white hover:bg-bloom-sand text-sm font-semibold text-bloom-ink disabled:opacity-40"
        >
          <SkipBack className="w-4 h-4" aria-hidden="true" />
          <span>Previous</span>
        </button>

        <button
          type="button"
          disabled={!hasSentences || currentSentenceIndex >= totalSentences - 1}
          onClick={onNext}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-bloom-border bg-white hover:bg-bloom-sand text-sm font-semibold text-bloom-ink disabled:opacity-40"
        >
          <span>Next</span>
          <SkipForward className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
