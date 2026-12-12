import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw, SkipBack, SkipForward, Square } from "lucide-react";
import { WebSpeechSynthesisAdapter } from "@bloom-voice/speech_engine/webSpeechAdapter";
import { splitIntoSentences } from "@bloom-voice/utils/sentenceSplitter";
import type { BrowserVoiceOption } from "@bloom-voice/types/voice";
import { connectApi, ConnectApiError } from "@connect/api/connectClient";

interface ConnectVoicePanelProps {
  title: string;
  text: string;
  initialRate: number;
  initialVoiceUri?: string | null;
  onOpenVoiceApp: () => void;
}

export const ConnectVoicePanel: React.FC<ConnectVoicePanelProps> = ({
  title,
  text,
  initialRate,
  initialVoiceUri = null,
  onOpenVoiceApp,
}) => {
  const adapter = useMemo(() => new WebSpeechSynthesisAdapter(), []);
  const supported = useMemo(() => adapter.isSupported(), [adapter]);

  const sentences = useMemo(() => splitIntoSentences(text), [text]);
  const [voices, setVoices] = useState<BrowserVoiceOption[]>([]);
  const [voiceUri, setVoiceUri] = useState<string>(initialVoiceUri || "");
  const [rate, setRate] = useState<number>(initialRate || 0.9);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [status, setStatus] = useState<"idle" | "playing" | "paused">("idle");
  const [error, setError] = useState<string | null>(null);
  const [savedSessionId, setSavedSessionId] = useState<string | null>(null);
  const playingRef = useRef(false);

  useEffect(() => {
    if (!supported) return;
    setVoices(adapter.getVoices());
    const unsub = adapter.onVoicesChanged((loaded) => setVoices(loaded));
    return () => {
      unsub();
      adapter.cancel();
    };
  }, [adapter, supported]);

  const speakAtIndex = (index: number) => {
    if (!supported) {
      setError("Speech synthesis is not supported in this browser environment.");
      return;
    }
    if (index < 0 || index >= sentences.length) {
      playingRef.current = false;
      setStatus("idle");
      return;
    }
    setError(null);
    setActiveIndex(index);
    setStatus("playing");
    playingRef.current = true;

    adapter.speakSentence({
      text: sentences[index],
      voiceIdentifier: voiceUri || null,
      rate,
      pitch: 1.0,
      volume: 1.0,
      onEnd: () => {
        if (!playingRef.current) return;
        const next = index + 1;
        if (next < sentences.length) {
          speakAtIndex(next);
        } else {
          playingRef.current = false;
          setStatus("idle");
        }
      },
      onError: (msg) => {
        playingRef.current = false;
        setStatus("idle");
        setError(msg || "Speech synthesis interrupted.");
      },
    });
  };

  const handlePlay = () => {
    if (status === "paused") {
      adapter.resume();
      playingRef.current = true;
      setStatus("playing");
      return;
    }
    speakAtIndex(activeIndex);
  };

  const handlePause = () => {
    playingRef.current = false;
    adapter.pause();
    setStatus("paused");
  };

  const handleStop = () => {
    playingRef.current = false;
    adapter.cancel();
    setStatus("idle");
    setActiveIndex(0);
  };

  const handleSaveSession = async () => {
    setError(null);
    try {
      const created = await connectApi.createVoiceSession({
        session_title: title || "Webpage Listening Session",
        total_sentences: Math.max(1, sentences.length),
      });
      setSavedSessionId(created.id);
    } catch (err) {
      setError(
        err instanceof ConnectApiError ? err.message : "Could not save voice session."
      );
    }
  };

  if (!supported) {
    return (
      <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
        Your browser does not support Web Speech synthesis here. Open BLOOM VOICE in the main web application for full controls.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 p-2.5 text-xs text-red-900"
        >
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={handlePlay}
          disabled={sentences.length === 0 || status === "playing"}
          className="flex items-center gap-1 rounded-lg bg-bloom-teal px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" />
          {status === "paused" ? "Resume" : "Play"}
        </button>
        <button
          type="button"
          onClick={handlePause}
          disabled={status !== "playing"}
          className="flex items-center gap-1 rounded-lg border border-bloom-border bg-white px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
        >
          <Pause className="h-3.5 w-3.5" />
          Pause
        </button>
        <button
          type="button"
          onClick={handleStop}
          disabled={status === "idle"}
          className="flex items-center gap-1 rounded-lg border border-bloom-border bg-white px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
        >
          <Square className="h-3.5 w-3.5" />
          Stop
        </button>
        <button
          type="button"
          onClick={() => speakAtIndex(Math.max(0, activeIndex - 1))}
          disabled={activeIndex <= 0}
          aria-label="Previous sentence"
          className="rounded-lg border border-bloom-border bg-white p-1.5 disabled:opacity-50"
        >
          <SkipBack className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => speakAtIndex(activeIndex)}
          aria-label="Repeat current sentence"
          className="rounded-lg border border-bloom-border bg-white p-1.5"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            speakAtIndex(Math.min(sentences.length - 1, activeIndex + 1))
          }
          disabled={activeIndex >= sentences.length - 1}
          aria-label="Next sentence"
          className="rounded-lg border border-bloom-border bg-white p-1.5 disabled:opacity-50"
        >
          <SkipForward className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="connect-voice-rate" className="block text-[11px] font-semibold">
            Speed ({rate.toFixed(2)}x)
          </label>
          <input
            id="connect-voice-rate"
            type="range"
            min={0.5}
            max={2.0}
            step={0.1}
            value={rate}
            onChange={(e) => setRate(Number(e.target.value))}
            className="w-full"
          />
        </div>
        <div>
          <label htmlFor="connect-voice-select" className="block text-[11px] font-semibold">
            Voice
          </label>
          <select
            id="connect-voice-select"
            value={voiceUri}
            onChange={(e) => setVoiceUri(e.target.value)}
            className="w-full rounded border border-bloom-border bg-white px-2 py-1 text-xs"
          >
            <option value="">Browser Default Voice</option>
            {voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="max-h-56 overflow-y-auto rounded-lg border border-bloom-border bg-white p-2.5 space-y-1.5">
        {sentences.map((sentence, idx) => (
          <p
            key={`${idx}-${sentence.slice(0, 16)}`}
            onClick={() => speakAtIndex(idx)}
            className={`cursor-pointer rounded px-2 py-1 text-sm transition ${
              idx === activeIndex
                ? "bg-bloom-teal-soft font-semibold text-bloom-teal-dark"
                : "text-bloom-ink hover:bg-bloom-sand"
            }`}
          >
            {sentence}
          </p>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 text-xs">
        <button
          type="button"
          onClick={() => void handleSaveSession()}
          className="rounded-lg border border-bloom-teal px-2.5 py-1 font-semibold text-bloom-teal-dark hover:bg-bloom-teal-soft"
        >
          {savedSessionId ? "Session Saved" : "Save Listening Session"}
        </button>
        <button
          type="button"
          onClick={onOpenVoiceApp}
          className="font-semibold text-bloom-teal underline"
        >
          Open in BLOOM VOICE
        </button>
      </div>
    </div>
  );
};
