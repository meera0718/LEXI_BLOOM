import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  Brain,
  ExternalLink,
  FilePlus2,
  GitBranch,
  HelpCircle,
  NotebookPen,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import { apiFetch, ApiError } from "@frontend/api/client";
import { WebSpeechSynthesisAdapter } from "@bloom-voice/speech_engine/webSpeechAdapter";
import type { BrowserVoiceOption } from "@bloom-voice/types/voice";
import { ingestSourceToReader } from "./connectApi";
import type { ConnectCapturedSource } from "./connectTypes";

type ActiveToolId =
  | "reader"
  | "voice"
  | "simplify"
  | "words"
  | "visual"
  | "quiz"
  | "notes"
  | "lens";

interface ConnectLearningToolsPanelProps {
  source: ConnectCapturedSource;
  defaultSpeechRate?: number;
  defaultSimplifyMode?: "simple" | "very_simple" | "balanced";
  onSourcePersisted?: (documentId: string) => void;
  onActivityCreated?: () => void;
}

const TOOL_TABS: Array<{
  id: ActiveToolId;
  title: string;
  tagline: string;
  icon: React.ReactNode;
}> = [
  { id: "reader", title: "BLOOM READER", tagline: "Comfortable reading layout", icon: <BookOpen className="h-4 w-4" /> },
  { id: "voice", title: "BLOOM VOICE", tagline: "Listen with highlighting", icon: <Volume2 className="h-4 w-4" /> },
  { id: "simplify", title: "BLOOM SIMPLIFY", tagline: "Clearer explanations", icon: <Sparkles className="h-4 w-4" /> },
  { id: "words", title: "BLOOM WORDS", tagline: "Vocabulary & syllables", icon: <HelpCircle className="h-4 w-4" /> },
  { id: "visual", title: "BLOOM VISUAL", tagline: "Mind maps & flowcharts", icon: <GitBranch className="h-4 w-4" /> },
  { id: "quiz", title: "BLOOM QUIZ", tagline: "Check understanding", icon: <Brain className="h-4 w-4" /> },
  { id: "notes", title: "BLOOM NOTES", tagline: "Structured study notes", icon: <NotebookPen className="h-4 w-4" /> },
  { id: "lens", title: "BLOOM LENS", tagline: "Multi-format study pack", icon: <FilePlus2 className="h-4 w-4" /> },
];

export const ConnectLearningToolsPanel: React.FC<ConnectLearningToolsPanelProps> = ({
  source,
  defaultSpeechRate = 0.9,
  defaultSimplifyMode = "simple",
  onSourcePersisted,
  onActivityCreated,
}) => {
  const navigate = useNavigate();
  const [activeTool, setActiveTool] = useState<ActiveToolId>("reader");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const text = source.extracted_text.trim();
  const hasText = text.length >= 15;

  // 1. Reader local styling preview
  const [readerFontSize, setReaderFontSize] = useState(18);
  const [readerLineSpacing, setReaderLineSpacing] = useState(1.65);
  const [readerLetterSpacing, setReaderLetterSpacing] = useState(0.03);
  const [readerSurface, setReaderSurface] = useState<"cream" | "sky" | "lavender" | "contrast">("cream");
  const [sentenceFocus, setSentenceFocus] = useState(false);
  const [savedDocId, setSavedDocId] = useState<string | null>(source.document_id || null);

  // 2. Voice state
  const speechRef = useRef<WebSpeechSynthesisAdapter>(new WebSpeechSynthesisAdapter());
  const [voices, setVoices] = useState<BrowserVoiceOption[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState("");
  const [speechRate, setSpeechRate] = useState(defaultSpeechRate);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [voiceSessionId, setVoiceSessionId] = useState<string | null>(null);
  const [speechStatus, setSpeechStatus] = useState<string | null>(null);

  const sentences = useMemo(
    () =>
      text
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean),
    [text]
  );

  // 3. Simplify state
  const [simplifyMode, setSimplifyMode] = useState<"simple" | "very_simple" | "balanced">(
    defaultSimplifyMode
  );
  const [simplifyResult, setSimplifyResult] = useState<{
    id: string;
    original_text: string;
    simplified_text: string;
    key_concepts: Array<{ term: string; explanation: string }>;
  } | null>(null);

  // 4. Words state
  const [wordQuery, setWordQuery] = useState(
    () => text.split(/\s+/)[0]?.replace(/[^A-Za-z-]/g, "") || ""
  );
  const [wordResult, setWordResult] = useState<{
    id: string;
    word: string;
    part_of_speech: string;
    simple_definition: string;
    detailed_definition: string;
    context_meaning: string;
    syllable_breakdown?: {
      syllables: string[];
      syllable_count: number;
      segmented_display: string;
      stressed_syllable?: string | null;
    };
    pronunciation_metadata?: { pronunciation_guide: string; tts_text?: string };
    example_sentences?: { simple?: string; everyday?: string };
    word_forms?: { synonyms?: string[]; antonyms?: string[] };
    is_saved: boolean;
  } | null>(null);

  // 5. Visual state
  const [diagramType, setDiagramType] = useState<
    "mind_map" | "concept_map" | "flowchart" | "visual_summary"
  >("mind_map");
  const [visualResult, setVisualResult] = useState<{
    id: string;
    title: string;
    diagram_type: string;
    nodes: Array<{ node_identifier: string; label: string; description?: string | null }>;
    edges: Array<{ edge_identifier: string }>;
  } | null>(null);

  // 6. Quiz state
  const [quizDifficulty, setQuizDifficulty] = useState<"easy" | "medium" | "hard" | "adaptive">("medium");
  const [quizCount, setQuizCount] = useState(5);
  const [quizResult, setQuizResult] = useState<{
    id: string;
    title: string;
    difficulty: string;
    question_count: number;
    questions: Array<{ id: string; question_text: string; question_type: string }>;
  } | null>(null);

  // 7. Notes state
  const [noteTitle, setNoteTitle] = useState(`Notes: ${source.title}`);
  const [noteBody, setNoteBody] = useState(
    `<p>${text}</p><p><strong>Source:</strong> ${source.source_url}</p>`
  );
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null);

  // 8. Lens state
  const [lensPreset, setLensPreset] = useState("quick_understanding");
  const [lensJob, setLensJob] = useState<{
    id: string;
    status: string;
    progress: number;
    results: Array<{
      id: string;
      result_type: string;
      result_reference: string;
      result_metadata: { title?: string; summary?: string; open_route?: string };
    }>;
  } | null>(null);

  useEffect(() => {
    setSavedDocId(source.document_id || null);
    setNoteTitle(`Notes: ${source.title}`);
    setNoteBody(`<p>${source.extracted_text}</p><p><strong>Source:</strong> ${source.source_url}</p>`);
  }, [source.document_id, source.title, source.extracted_text, source.source_url]);

  useEffect(() => {
    const adapter = speechRef.current;
    if (adapter.isSupported()) setVoices(adapter.getVoices());
    const unsub = adapter.onVoicesChanged((loaded) => setVoices(loaded));
    return () => {
      unsub();
      adapter.cancel();
    };
  }, []);

  useEffect(() => {
    if (!lensJob || (lensJob.status !== "running" && lensJob.status !== "pending")) return;
    const timer = window.setInterval(async () => {
      try {
        const refreshed = await apiFetch<typeof lensJob>(`/lens/jobs/${lensJob.id}`);
        setLensJob(refreshed);
        if (refreshed.status !== "running" && refreshed.status !== "pending") {
          window.clearInterval(timer);
          onActivityCreated?.();
        }
      } catch {
        window.clearInterval(timer);
      }
    }, 1500);
    return () => window.clearInterval(timer);
  }, [lensJob?.id, lensJob?.status]);

  const speakIndex = (idx: number, autoContinue: boolean) => {
    const adapter = speechRef.current;
    if (!adapter.isSupported()) {
      setSpeechStatus("Browser SpeechSynthesis is unavailable on this device.");
      return;
    }
    if (idx >= sentences.length) {
      setSpeakingIdx(null);
      setIsPaused(false);
      return;
    }
    setSpeechStatus(null);
    setSpeakingIdx(idx);
    setIsPaused(false);
    adapter.speakSentence({
      text: sentences[idx],
      voiceIdentifier: selectedVoiceUri || undefined,
      rate: speechRate,
      pitch: 1.0,
      volume: 1.0,
      onEnd: () => {
        if (autoContinue && idx + 1 < sentences.length) {
          speakIndex(idx + 1, true);
        } else {
          setSpeakingIdx(null);
        }
      },
      onError: (msg) => {
        setSpeechStatus(msg);
        setSpeakingIdx(null);
      },
    });
  };

  const handleSaveToReader = async () => {
    if (!hasText) {
      setError("Provide at least 15 characters of captured learning text first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const uploaded = await ingestSourceToReader({
        title: source.title || "Webpage Learning Source",
        source_url: source.source_url || "https://lexibloom.local/web-capture",
        content: text,
        source_mode: source.source_mode === "full_page" ? "full_page" : "selected_text",
        source_type: source.source_type,
        adapter_id: source.adapter_id || undefined,
      });
      setSavedDocId(uploaded.document.id);
      onSourcePersisted?.(uploaded.document.id);
      onActivityCreated?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save source to BLOOM READER.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateVoiceSession = async () => {
    if (!hasText) return;
    setBusy(true);
    setError(null);
    try {
      const vsess = await apiFetch<{ id: string }>("/voice/sessions", {
        method: "POST",
        body: JSON.stringify({
          source_type: savedDocId ? "reader_document" : "text",
          source_document_id: savedDocId || null,
          session_title: `Listen: ${source.title}`.slice(0, 200),
          total_sentences: Math.max(1, sentences.length),
        }),
      });
      setVoiceSessionId(vsess.id);
      onActivityCreated?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save Voice session.");
    } finally {
      setBusy(false);
    }
  };

  const handleSimplify = async () => {
    if (!hasText) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ result: typeof simplifyResult }>("/simplify/requests", {
        method: "POST",
        body: JSON.stringify({
          source_text: text,
          simplification_mode: simplifyMode,
          source_type: savedDocId ? "reader_passage" : "text",
          source_document_id: savedDocId || null,
          async_mode: false,
        }),
      });
      setSimplifyResult(res.result);
      onActivityCreated?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Simplification failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleExploreWord = async () => {
    if (!wordQuery.trim()) {
      setError("Enter a word from the captured passage.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<typeof wordResult>("/words/explore", {
        method: "POST",
        body: JSON.stringify({
          word: wordQuery.trim(),
          context_sentence: text.slice(0, 400),
          source_type: savedDocId ? "reader_document" : "manual",
          source_document_id: savedDocId || null,
          save_to_bank: false,
        }),
      });
      setWordResult(res);
      onActivityCreated?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Vocabulary lookup failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateVisual = async () => {
    if (!hasText) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<typeof visualResult>("/visual/generate", {
        method: "POST",
        body: JSON.stringify({
          title: `${diagramType.replace("_", " ").toUpperCase()}: ${source.title}`.slice(0, 200),
          source_text: text,
          source_type: savedDocId ? "reader_document" : "text",
          source_document_id: savedDocId || null,
          diagram_type: diagramType,
        }),
      });
      setVisualResult(res);
      onActivityCreated?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Visual generation failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateQuiz = async () => {
    if (!hasText) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<typeof quizResult>("/quiz/generate", {
        method: "POST",
        body: JSON.stringify({
          title: `Quiz: ${source.title}`.slice(0, 200),
          source_text: text,
          source_type: savedDocId ? "reader_document" : "text",
          source_document_id: savedDocId || null,
          difficulty: quizDifficulty,
          question_count: quizCount,
          question_types: ["multiple_choice", "true_false", "fill_in_the_blank", "short_answer", "matching"],
        }),
      });
      setQuizResult(res);
      onActivityCreated?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Quiz generation failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNote = async () => {
    if (!noteTitle.trim() || !noteBody.trim()) {
      setError("Provide a title and content for the note.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ id: string }>("/notes/", {
        method: "POST",
        body: JSON.stringify({
          title: noteTitle.trim(),
          content: noteBody,
          content_format: "html",
          template_type: "summary",
          sources: [
            {
              source_type: savedDocId ? "reader_document" : "manual",
              source_id: savedDocId || null,
              source_reference: source.source_url,
            },
          ],
        }),
      });
      setSavedNoteId(res.id);
      onActivityCreated?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save note.");
    } finally {
      setBusy(false);
    }
  };

  const handleRunLens = async () => {
    if (!hasText) return;
    setBusy(true);
    setError(null);
    try {
      const job = await apiFetch<typeof lensJob>("/lens/jobs", {
        method: "POST",
        body: JSON.stringify({
          source_type: savedDocId ? "reader_document" : "webpage_text",
          source_id: savedDocId || null,
          source_title: source.title || "Online Learning Pack",
          source_text: text,
          preset: lensPreset,
          transformations: [],
          auto_start: true,
          async_execution: true,
        }),
      });
      setLensJob(job);
      onActivityCreated?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not start BLOOM LENS.");
    } finally {
      setBusy(false);
    }
  };

  const readerBgClass =
    readerSurface === "sky"
      ? "bg-[#DCECF7] text-[#384553]"
      : readerSurface === "lavender"
      ? "bg-[#EAE2F5] text-[#384553]"
      : readerSurface === "contrast"
      ? "bg-[#1B2430] text-[#FFFDF9]"
      : "bg-[#FFF8EE] text-[#384553]";

  return (
    <div className="space-y-5">
      {!hasText && (
        <div
          role="status"
          className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          No active learning text loaded yet. Go to <strong>Learn Anywhere</strong> or{" "}
          <strong>Current Learning Material</strong> to capture a webpage, fetch a URL, or paste study text.
        </div>
      )}

      {/* 8 Tool Selector Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {TOOL_TABS.map((t) => {
          const active = activeTool === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setError(null);
                setActiveTool(t.id);
              }}
              className={`rounded-2xl border p-3 text-left transition ${
                active
                  ? "border-[#719D91] bg-[#A8CBBE]/35 ring-1 ring-[#719D91]"
                  : "border-[#D8D1C5] bg-[#FFFDF9] hover:bg-[#DCECF7]/40"
              }`}
            >
              <div className="flex items-center gap-2 text-[#384553] font-bold text-xs">
                <span className="text-[#719D91]">{t.icon}</span>
                <span>{t.title}</span>
              </div>
              <p className="text-[11px] text-[#566675] mt-1">{t.tagline}</p>
            </button>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          {error}
        </div>
      )}

      {/* Active Tool Workspace */}
      <div className="rounded-2xl border border-[#D8D1C5] bg-[#FFFDF9] p-5 shadow-sm space-y-4">
        {activeTool === "reader" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#384553]">
                BLOOM READER · Dyslexia-Friendly View
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!hasText || busy}
                  onClick={() => void handleSaveToReader()}
                  className="rounded-xl bg-[#719D91] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {busy ? "Saving..." : savedDocId ? "Saved in Reader" : "Save to Reader"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigate(savedDocId ? `/reader?docId=${savedDocId}` : "/reader")
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-[#D8D1C5] px-3.5 py-2 text-xs font-semibold text-[#384553] hover:bg-[#FFF8EE]"
                >
                  <span>Open in BLOOM READER</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#D8D1C5] bg-[#FFF8EE] p-3 text-xs">
              <label className="flex items-center gap-2">
                <span>Font {readerFontSize}px</span>
                <input
                  type="range"
                  min={15}
                  max={26}
                  value={readerFontSize}
                  onChange={(e) => setReaderFontSize(Number(e.target.value))}
                  className="accent-[#719D91]"
                />
              </label>
              <label className="flex items-center gap-2">
                <span>Line {readerLineSpacing.toFixed(2)}</span>
                <input
                  type="range"
                  min={1.3}
                  max={2.2}
                  step={0.05}
                  value={readerLineSpacing}
                  onChange={(e) => setReaderLineSpacing(Number(e.target.value))}
                  className="accent-[#719D91]"
                />
              </label>
              <label className="flex items-center gap-2">
                <span>Spacing {readerLetterSpacing.toFixed(2)}em</span>
                <input
                  type="range"
                  min={0}
                  max={0.12}
                  step={0.01}
                  value={readerLetterSpacing}
                  onChange={(e) => setReaderLetterSpacing(Number(e.target.value))}
                  className="accent-[#719D91]"
                />
              </label>
              <select
                aria-label="Reading surface"
                value={readerSurface}
                onChange={(e) =>
                  setReaderSurface(e.target.value as typeof readerSurface)
                }
                className="rounded-lg border border-[#D8D1C5] bg-white px-2.5 py-1"
              >
                <option value="cream">Warm Cream</option>
                <option value="sky">Sky Blue</option>
                <option value="lavender">Pale Lavender</option>
                <option value="contrast">High Contrast</option>
              </select>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={sentenceFocus}
                  onChange={(e) => setSentenceFocus(e.target.checked)}
                />
                <span>Sentence Focus</span>
              </label>
            </div>

            <div
              className={`rounded-2xl border border-[#D8D1C5] p-5 ${readerBgClass}`}
              style={{
                fontSize: `${readerFontSize}px`,
                lineHeight: readerLineSpacing,
                letterSpacing: `${readerLetterSpacing}em`,
              }}
            >
              {hasText ? (
                sentenceFocus ? (
                  sentences.map((s, idx) => (
                    <p
                      key={idx}
                      className="mb-2 rounded-lg px-2 py-1 bg-white/35 border border-black/5"
                    >
                      {s}
                    </p>
                  ))
                ) : (
                  <p className="whitespace-pre-line">{text}</p>
                )
              ) : (
                <p className="opacity-70">Load learning material first to read comfortably here.</p>
              )}
            </div>
          </div>
        )}

        {activeTool === "voice" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#384553]">
                BLOOM VOICE · Guided Listening
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!hasText || busy}
                  onClick={() => void handleCreateVoiceSession()}
                  className="rounded-xl border border-[#719D91] bg-[#E6F3F2] px-3 py-1.5 text-xs font-semibold text-[#384553]"
                >
                  {voiceSessionId ? "Session Saved" : "Save Listening Session"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigate("/voice", {
                      state: {
                        voiceTransfer: {
                          source_type: savedDocId ? "reader_document" : "text",
                          source_document_id: savedDocId || undefined,
                          session_title: source.title || "BLOOM CONNECT Audio",
                          source_text: text,
                        },
                      },
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-[#D8D1C5] px-3 py-1.5 text-xs font-semibold text-[#384553]"
                >
                  <span>Open in BLOOM VOICE</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#D8D1C5] bg-[#FFF8EE] p-3">
              <button
                type="button"
                disabled={!hasText}
                onClick={() => speakIndex(speakingIdx ?? 0, true)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#719D91] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Play</span>
              </button>
              <button
                type="button"
                disabled={speakingIdx === null}
                onClick={() => {
                  if (isPaused) {
                    speechRef.current.resume();
                    setIsPaused(false);
                  } else {
                    speechRef.current.pause();
                    setIsPaused(true);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-[#D8D1C5] bg-white px-3 py-2 text-xs font-semibold text-[#384553] disabled:opacity-50"
              >
                <Pause className="h-3.5 w-3.5" />
                <span>{isPaused ? "Resume" : "Pause"}</span>
              </button>
              <button
                type="button"
                disabled={speakingIdx === null}
                onClick={() => {
                  speechRef.current.cancel();
                  setSpeakingIdx(null);
                  setIsPaused(false);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-[#D8D1C5] bg-white px-3 py-2 text-xs font-semibold text-[#384553] disabled:opacity-50"
              >
                <Square className="h-3.5 w-3.5" />
                <span>Stop</span>
              </button>
              <button
                type="button"
                disabled={speakingIdx === null}
                onClick={() => speakingIdx !== null && speakIndex(speakingIdx, false)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#D8D1C5] bg-white px-3 py-2 text-xs font-semibold text-[#384553] disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Repeat Sentence</span>
              </button>

              <label className="text-xs font-semibold text-[#384553] ml-2">
                Speed {speechRate.toFixed(1)}x
                <input
                  type="range"
                  min={0.6}
                  max={1.6}
                  step={0.1}
                  value={speechRate}
                  onChange={(e) => setSpeechRate(Number(e.target.value))}
                  className="ml-2 align-middle accent-[#719D91]"
                />
              </label>

              {voices.length > 0 && (
                <select
                  aria-label="Select speech voice"
                  value={selectedVoiceUri}
                  onChange={(e) => setSelectedVoiceUri(e.target.value)}
                  className="max-w-[190px] rounded-lg border border-[#D8D1C5] bg-white px-2 py-1 text-xs"
                >
                  <option value="">System Default Voice</option>
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {speechStatus && (
              <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                {speechStatus}
              </p>
            )}

            <div className="space-y-2 max-h-72 overflow-y-auto rounded-xl border border-[#D8D1C5] bg-[#FFF8EE]/60 p-3">
              {sentences.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => speakIndex(idx, true)}
                  className={`block w-full text-left rounded-xl px-3 py-2 text-sm transition ${
                    speakingIdx === idx
                      ? "bg-[#DCECF7] border border-[#719D91] font-semibold text-[#384553]"
                      : "hover:bg-white text-[#384553]"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTool === "simplify" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Simplification level"
                  value={simplifyMode}
                  onChange={(e) =>
                    setSimplifyMode(e.target.value as typeof simplifyMode)
                  }
                  className="rounded-xl border border-[#D8D1C5] bg-white px-3 py-2 text-xs font-semibold text-[#384553]"
                >
                  <option value="simple">Simple Explanation</option>
                  <option value="very_simple">Very Simple (Extra Easy)</option>
                  <option value="balanced">Balanced Comprehensive</option>
                </select>
                <button
                  type="button"
                  disabled={!hasText || busy}
                  onClick={() => void handleSimplify()}
                  className="rounded-xl bg-[#719D91] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {busy ? "Simplifying..." : "Simplify Captured Content"}
                </button>
              </div>
              {simplifyResult && (
                <button
                  type="button"
                  onClick={() => navigate(`/simplify?resultId=${simplifyResult.id}`)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#D8D1C5] px-3 py-1.5 text-xs font-semibold text-[#384553]"
                >
                  <span>Open in BLOOM SIMPLIFY</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {simplifyResult && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#D8D1C5] bg-[#FFF8EE] p-4 space-y-1.5">
                  <p className="text-xs font-bold uppercase text-[#566675]">Original</p>
                  <p className="text-sm text-[#384553]">{simplifyResult.original_text}</p>
                </div>
                <div className="rounded-xl border border-[#719D91] bg-[#E6F3F2] p-4 space-y-1.5">
                  <p className="text-xs font-bold uppercase text-[#384553]">Simplified</p>
                  <p className="text-sm text-[#384553] font-medium">
                    {simplifyResult.simplified_text}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTool === "words" && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={wordQuery}
                onChange={(e) => setWordQuery(e.target.value)}
                placeholder="Enter a vocabulary word from the material..."
                className="flex-1 rounded-xl border border-[#D8D1C5] bg-white px-3.5 py-2 text-sm text-[#384553]"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExploreWord()}
                className="rounded-xl bg-[#719D91] px-4 py-2 text-xs font-semibold text-white"
              >
                {busy ? "Explaining..." : "Explain Word in Context"}
              </button>
            </div>

            {wordResult && (
              <div className="rounded-xl border border-[#D8D1C5] bg-[#FFF8EE] p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xl font-bold text-[#384553]">
                      {wordResult.word}
                    </span>
                    <span className="rounded-full bg-[#EAE2F5] px-2.5 py-0.5 text-xs font-semibold text-[#384553]">
                      {wordResult.part_of_speech}
                    </span>
                    {wordResult.syllable_breakdown && (
                      <span className="rounded-full bg-[#DCECF7] px-2.5 py-0.5 text-xs font-semibold text-[#384553]">
                        {wordResult.syllable_breakdown.segmented_display}
                        {wordResult.syllable_breakdown.stressed_syllable
                          ? ` (stress: ${wordResult.syllable_breakdown.stressed_syllable})`
                          : ""}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        speechRef.current.speakSentence({
                          text:
                            wordResult.pronunciation_metadata?.tts_text ||
                            wordResult.word,
                          rate: speechRate,
                          pitch: 1,
                          volume: 1,
                          onEnd: () => undefined,
                          onError: () => undefined,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-[#D8D1C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#384553]"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Pronounce</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const saved = await apiFetch<{ is_saved: boolean }>(
                          `/words/entries/${wordResult.id}/save`,
                          { method: "POST", body: JSON.stringify({ is_saved: !wordResult.is_saved }) }
                        );
                        setWordResult({ ...wordResult, is_saved: saved.is_saved });
                        onActivityCreated?.();
                      }}
                      className="rounded-xl border border-[#719D91] bg-[#E6F3F2] px-3 py-1.5 text-xs font-semibold text-[#384553]"
                    >
                      {wordResult.is_saved ? "Saved in Bank" : "Save to Bank"}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/words?entryId=${wordResult.id}`)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#D8D1C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#384553]"
                    >
                      <span>Open in BLOOM WORDS</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-sm text-[#384553]">
                  <strong>Simple meaning:</strong> {wordResult.simple_definition}
                </p>
                {wordResult.example_sentences?.simple && (
                  <p className="text-xs text-[#566675]">
                    <strong>Example:</strong> {wordResult.example_sentences.simple}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {activeTool === "visual" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Visual diagram type"
                  value={diagramType}
                  onChange={(e) =>
                    setDiagramType(e.target.value as typeof diagramType)
                  }
                  className="rounded-xl border border-[#D8D1C5] bg-white px-3 py-2 text-xs font-semibold text-[#384553]"
                >
                  <option value="mind_map">Mind Map</option>
                  <option value="concept_map">Concept Map</option>
                  <option value="flowchart">Flowchart</option>
                  <option value="visual_summary">Visual Summary</option>
                </select>
                <button
                  type="button"
                  disabled={!hasText || busy}
                  onClick={() => void handleGenerateVisual()}
                  className="rounded-xl bg-[#719D91] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {busy ? "Generating Visual..." : "Generate Visual Diagram"}
                </button>
              </div>
              {visualResult && (
                <button
                  type="button"
                  onClick={() =>
                    navigate(`/visual?visualizationId=${visualResult.id}`)
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-[#D8D1C5] px-3 py-1.5 text-xs font-semibold text-[#384553]"
                >
                  <span>Edit in BLOOM VISUAL</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {visualResult && (
              <div className="rounded-xl border border-[#D8D1C5] bg-[#FFF8EE] p-4 space-y-2">
                <p className="font-bold text-sm text-[#384553]">
                  {visualResult.title} ({visualResult.nodes.length} nodes ·{" "}
                  {visualResult.edges.length} connections)
                </p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {visualResult.nodes.map((n) => (
                    <li
                      key={n.node_identifier}
                      className="rounded-lg border border-[#D8D1C5] bg-white p-2.5 text-[#384553]"
                    >
                      <strong>{n.label}</strong>
                      {n.description ? ` — ${n.description}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {activeTool === "quiz" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Quiz difficulty"
                  value={quizDifficulty}
                  onChange={(e) =>
                    setQuizDifficulty(e.target.value as typeof quizDifficulty)
                  }
                  className="rounded-xl border border-[#D8D1C5] bg-white px-3 py-2 text-xs font-semibold"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                  <option value="adaptive">Adaptive</option>
                </select>
                <select
                  aria-label="Number of questions"
                  value={quizCount}
                  onChange={(e) => setQuizCount(Number(e.target.value))}
                  className="rounded-xl border border-[#D8D1C5] bg-white px-3 py-2 text-xs font-semibold"
                >
                  <option value={3}>3 Questions</option>
                  <option value={5}>5 Questions</option>
                  <option value={7}>7 Questions</option>
                </select>
                <button
                  type="button"
                  disabled={!hasText || busy}
                  onClick={() => void handleGenerateQuiz()}
                  className="rounded-xl bg-[#719D91] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {busy ? "Generating Quiz..." : "Generate Practice Quiz"}
                </button>
              </div>
              {quizResult && (
                <button
                  type="button"
                  onClick={() => navigate(`/quiz?quizId=${quizResult.id}`)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#D8D1C5] px-3 py-1.5 text-xs font-semibold text-[#384553]"
                >
                  <span>Take Quiz in BLOOM QUIZ</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {quizResult && (
              <div className="rounded-xl border border-[#D8D1C5] bg-[#FFF8EE] p-4 space-y-2">
                <p className="font-bold text-sm text-[#384553]">
                  {quizResult.title} ({quizResult.question_count} questions)
                </p>
                <ol className="list-decimal pl-5 space-y-1 text-xs text-[#384553]">
                  {quizResult.questions.map((q) => (
                    <li key={q.id}>{q.question_text}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}

        {activeTool === "notes" && (
          <div className="space-y-3">
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Note title..."
              className="w-full rounded-xl border border-[#D8D1C5] bg-white px-3.5 py-2 text-sm text-[#384553]"
            />
            <textarea
              rows={4}
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              className="w-full rounded-xl border border-[#D8D1C5] bg-white p-3 text-xs text-[#384553]"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveNote()}
                className="rounded-xl bg-[#719D91] px-4 py-2 text-xs font-semibold text-white"
              >
                {busy ? "Saving Note..." : "Save to BLOOM NOTES"}
              </button>
              {savedNoteId && (
                <button
                  type="button"
                  onClick={() => navigate(`/notes?noteId=${savedNoteId}`)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#D8D1C5] px-3 py-1.5 text-xs font-semibold text-[#384553]"
                >
                  <span>Open in BLOOM NOTES</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {activeTool === "lens" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Learning pack preset"
                  value={lensPreset}
                  onChange={(e) => setLensPreset(e.target.value)}
                  className="rounded-xl border border-[#D8D1C5] bg-white px-3 py-2 text-xs font-semibold text-[#384553]"
                >
                  <option value="quick_understanding">Quick Understanding</option>
                  <option value="complete_learning_pack">Complete Learning Pack</option>
                  <option value="exam_preparation">Exam Preparation</option>
                  <option value="visual_learning">Visual Learning</option>
                  <option value="reading_support">Reading Support</option>
                </select>
                <button
                  type="button"
                  disabled={!hasText || busy}
                  onClick={() => void handleRunLens()}
                  className="rounded-xl bg-[#719D91] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {busy ? "Starting Pack..." : "Generate BLOOM LENS Pack"}
                </button>
              </div>
              {lensJob && (
                <button
                  type="button"
                  onClick={() => navigate(`/lens?jobId=${lensJob.id}`)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#D8D1C5] px-3 py-1.5 text-xs font-semibold text-[#384553]"
                >
                  <span>Open Pack in BLOOM LENS</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {lensJob && (
              <div className="rounded-xl border border-[#D8D1C5] bg-[#FFF8EE] p-4 space-y-2">
                <p className="text-xs font-bold uppercase text-[#384553]">
                  Status: {lensJob.status.replace(/_/g, " ")} ({lensJob.progress}%)
                </p>
                {lensJob.results.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {lensJob.results.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() =>
                          navigate(r.result_metadata.open_route || `/lens?jobId=${lensJob.id}`)
                        }
                        className="rounded-xl border border-[#D8D1C5] bg-white p-3 text-left text-xs hover:bg-[#DCECF7]/40"
                      >
                        <p className="font-bold text-[#384553]">
                          {r.result_metadata.title || r.result_type}
                        </p>
                        <p className="text-[#566675] line-clamp-2 mt-0.5">
                          {r.result_metadata.summary}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
