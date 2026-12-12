import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ExternalLink,
  FilePlus2,
  Globe,
  RefreshCw,
  Settings,
  Volume2,
} from "lucide-react";
import { connectApi, ConnectApiError } from "@connect/api/connectClient";
import { AuthLoginCard } from "@connect/components/AuthLoginCard";
import { ConnectLensPanel } from "@connect/components/ConnectLensPanel";
import { ConnectQuizPanel } from "@connect/components/ConnectQuizPanel";
import { ConnectVoicePanel } from "@connect/components/ConnectVoicePanel";
import {
  getActiveSource,
  getAuthSession,
  getStoredPreferences,
  setActiveSource,
} from "@connect/storage/extensionStorage";
import {
  consumePendingSidePanelWorkflow,
  openExtensionOptions,
  queryActiveTabMeta,
  requestTabCapture,
} from "@connect/utils/tabBridge";
import { buildReadingStyle, openWebAppPath } from "@connect/utils/theme";
import { DEFAULT_PREFERENCES, STORAGE_KEYS } from "@connect-shared/constants";
import type {
  ConnectAuthSessionState,
  ConnectFeatureAction,
  ConnectPreferences,
  ConnectTheme,
  PageSourceContext,
} from "@connect-shared/types";

type SidePanelTab = "material" | ConnectFeatureAction;

const SIDE_PANEL_TABS: Array<{ id: SidePanelTab; label: string }> = [
  { id: "material", label: "Current Material" },
  { id: "reader", label: "Read" },
  { id: "voice", label: "Listen" },
  { id: "simplify", label: "Simplify" },
  { id: "words", label: "Words" },
  { id: "visual", label: "Visualize" },
  { id: "quiz", label: "Quiz" },
  { id: "notes", label: "Notes" },
  { id: "lens", label: "Learning Pack" },
];

type SimplifyResult = Awaited<ReturnType<typeof connectApi.simplifyText>>;
type VisualResult = Awaited<ReturnType<typeof connectApi.generateVisual>>;
type WordsResult = Awaited<ReturnType<typeof connectApi.exploreWord>>;

export const SidePanelApp: React.FC = () => {
  const [session, setSession] = useState<ConnectAuthSessionState | null>(null);
  const [prefs, setPrefs] = useState<ConnectPreferences>(DEFAULT_PREFERENCES);
  const [source, setSource] = useState<PageSourceContext | null>(null);
  const [activeTab, setActiveTab] = useState<SidePanelTab>("material");
  const [manualOverrideText, setManualOverrideText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Local Reader display adjustments (persisted via user preference updates optionally)
  const [readerFocusMode, setReaderFocusMode] = useState(false);

  // Feature-specific state
  const [readerDocId, setReaderDocId] = useState<string | null>(null);
  const [simplifyMode, setSimplifyMode] = useState<"simple" | "very_simple" | "balanced">("simple");
  const [simplifyData, setSimplifyData] = useState<SimplifyResult | null>(null);
  const [diagramType, setDiagramType] = useState<
    "mind_map" | "concept_map" | "flowchart" | "visual_summary"
  >("concept_map");
  const [visualData, setVisualData] = useState<VisualResult | null>(null);
  const [wordQuery, setWordQuery] = useState("");
  const [wordData, setWordData] = useState<WordsResult | null>(null);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null);

  const effectiveText = (manualOverrideText || source?.text || "").trim();
  const effectiveTitle = (source?.title || "Webpage Learning Extract").trim();
  const effectiveUrl = source?.url || "https://lexibloom.local/browser";

  const applyPendingOrSource = (src: PageSourceContext | null, action?: ConnectFeatureAction) => {
    if (src) {
      setSource(src);
      setManualOverrideText(src.text);
      setNoteTitle(`Notes: ${src.title}`);
      setNoteBody(`<p>${src.text}</p><p><strong>Source:</strong> ${src.url}</p>`);
      const firstWord = src.text.trim().split(/\s+/)[0]?.replace(/[^A-Za-z-]/g, "") || "";
      setWordQuery(firstWord);
    }
    if (action) {
      setActiveTab(action);
    } else if (src) {
      setActiveTab("simplify");
    }
  };

  const loadState = async () => {
    const [storedSession, storedPrefs, storedSource, pending] = await Promise.all([
      getAuthSession(),
      getStoredPreferences(),
      getActiveSource(),
      consumePendingSidePanelWorkflow(),
    ]);
    setSession(storedSession);
    setPrefs(storedPrefs);
    setSimplifyMode(storedPrefs.default_simplification_mode);

    if (pending) {
      applyPendingOrSource(pending.source, pending.action);
    } else if (storedSource) {
      applyPendingOrSource(storedSource);
    }

    if (storedSession) {
      try {
        const freshPrefs = await connectApi.getPreferences();
        setPrefs(freshPrefs);
        setSimplifyMode(freshPrefs.default_simplification_mode);
      } catch {
        // Keep cached preferences if offline/expired
      }
    }
  };

  useEffect(() => {
    void loadState();
    if (typeof chrome !== "undefined" && chrome.storage?.onChanged) {
      const listener = (
        changes: Record<string, chrome.storage.StorageChange>,
        area: string
      ) => {
        if (area !== "local") return;
        const pendingChange = changes[STORAGE_KEYS.PENDING_WORKFLOW]?.newValue as
          | { action?: ConnectFeatureAction; source?: PageSourceContext }
          | undefined;
        if (pendingChange?.source) {
          applyPendingOrSource(pendingChange.source, pendingChange.action);
          void consumePendingSidePanelWorkflow();
        }
      };
      chrome.storage.onChanged.addListener(listener);
      return () => chrome.storage.onChanged.removeListener(listener);
    }
    return undefined;
  }, []);

  const captureCurrentPage = async (fullPage: boolean) => {
    setError(null);
    setSyncNotice(null);
    setBusy(true);
    const tabMeta = await queryActiveTabMeta();
    const res = await requestTabCapture(fullPage, tabMeta.tabId);
    setBusy(false);
    if (!res.ok || !res.data) {
      setError(res.error || "Unable to extract text from the active tab.");
      return;
    }
    await setActiveSource(res.data);
    applyPendingOrSource(res.data, activeTab === "material" ? undefined : (activeTab as ConnectFeatureAction));
    setSyncNotice(`Captured ${res.data.text.length} characters from ${res.data.domain || "page"}.`);
  };

  const handleIngestReader = async () => {
    if (!effectiveText) return;
    setBusy(true);
    setError(null);
    setSyncNotice(null);
    try {
      const uploaded = await connectApi.ingestToReader({
        title: effectiveTitle,
        source_url: effectiveUrl,
        content: effectiveText,
        source_mode: source?.mode ?? "selected_text",
        source_type: source?.sourceType,
        adapter_id: source?.adapterId,
      });
      setReaderDocId(uploaded.document.id);
      setSyncNotice("Saved to your LEXI BLOOM Library & BLOOM CONNECTOR workspace.");
    } catch (err) {
      setError(
        err instanceof ConnectApiError ? err.message : "Failed to save captured source."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSimplify = async () => {
    if (!effectiveText) return;
    setBusy(true);
    setError(null);
    try {
      const res = await connectApi.simplifyText({
        source_text: effectiveText,
        simplification_mode: simplifyMode,
      });
      setSimplifyData(res);
    } catch (err) {
      setError(
        err instanceof ConnectApiError ? err.message : "Failed to simplify content."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateVisual = async () => {
    if (!effectiveText) return;
    setBusy(true);
    setError(null);
    try {
      const res = await connectApi.generateVisual({
        source_text: effectiveText,
        title: effectiveTitle,
        diagram_type: diagramType,
      });
      setVisualData(res);
    } catch (err) {
      setError(
        err instanceof ConnectApiError ? err.message : "Failed to generate visual."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExploreWord = async () => {
    const cleanWord = wordQuery.trim();
    if (!cleanWord) {
      setError("Enter a word or short phrase to explain.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await connectApi.exploreWord({
        word: cleanWord,
        context_sentence: source?.surroundingContext || effectiveText.slice(0, 400),
      });
      setWordData(res);
    } catch (err) {
      setError(
        err instanceof ConnectApiError ? err.message : "Failed to explain vocabulary."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveWord = async () => {
    if (!wordData) return;
    try {
      const updated = await connectApi.saveWordToBank(wordData.id);
      setWordData({ ...wordData, is_saved: updated.is_saved });
    } catch (err) {
      setError(err instanceof ConnectApiError ? err.message : "Could not save word.");
    }
  };

  const speakWord = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.rate = prefs.preferred_speech_rate || 0.9;
    window.speechSynthesis.speak(utt);
  };

  const handleSaveNote = async () => {
    if (!noteTitle.trim() || !noteBody.trim()) {
      setError("Provide both a note title and note content.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const saved = await connectApi.createNote({
        title: noteTitle.trim(),
        content: noteBody,
        source_url: effectiveUrl,
      });
      setSavedNoteId(saved.id);
    } catch (err) {
      setError(err instanceof ConnectApiError ? err.message : "Failed to save note.");
    } finally {
      setBusy(false);
    }
  };

  const readingStyle = buildReadingStyle(prefs);
  const wordSyllables =
    wordData?.syllable_breakdown?.syllables ?? wordData?.syllables ?? [];
  const wordStress = wordData?.syllable_breakdown?.stressed_syllable;
  const wordGuide =
    wordData?.pronunciation_metadata?.pronunciation_guide ??
    wordData?.pronunciation?.pronunciation_guide;
  const wordExample =
    wordData?.example_sentences?.simple ??
    wordData?.example_sentences?.everyday ??
    wordData?.example_simple;

  return (
    <div className="min-h-screen bg-bloom-cream p-3.5 text-bloom-ink space-y-3">
      {/* Header */}
      <header className="flex items-center justify-between gap-2 rounded-2xl border border-bloom-border bg-bloom-paper px-3 py-2.5 shadow-sm">
        <div>
          <h1 className="text-sm font-bold text-bloom-ink">
            BLOOM CONNECT · Companion
          </h1>
          <p className="text-[11px] text-bloom-muted">
            {session ? `Signed in as ${session.user.email}` : "Sign in to transform webpage content"}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void openExtensionOptions()}
            aria-label="Open settings"
            className="rounded-lg border border-bloom-border bg-bloom-cream p-1.5 hover:bg-bloom-sand"
          >
            <Settings className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => void openWebAppPath("/connect", prefs.web_app_base_url)}
            aria-label="Open full web application"
            className="rounded-lg border border-bloom-border bg-bloom-sky/60 p-1.5 text-bloom-ink hover:bg-bloom-sky"
          >
            <ExternalLink className="h-4 w-4" />
          </button>
        </div>
      </header>

      {!session && (
        <AuthLoginCard
          onSignedIn={(newSession) => setSession(newSession)}
          onOpenOptions={() => void openExtensionOptions()}
        />
      )}

      {/* Persistent Source Context Strip */}
      <section className="rounded-2xl border border-bloom-border bg-bloom-paper p-3 space-y-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-bloom-teal shrink-0" />
              <span>{effectiveTitle}</span>
            </p>
            {source?.url && (
              <p className="truncate text-[11px] text-bloom-muted">{source.url}</p>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void captureCurrentPage(false)}
              className="rounded-lg border border-bloom-border bg-bloom-lavender/45 px-2 py-1 text-[11px] font-semibold hover:bg-bloom-lavender"
            >
              Use Selection
            </button>
            <button
              type="button"
              disabled={busy || !prefs.allow_page_extraction}
              onClick={() => void captureCurrentPage(true)}
              className="rounded-lg border border-bloom-teal bg-bloom-sky/60 px-2 py-1 text-[11px] font-semibold text-bloom-ink hover:bg-bloom-sky"
            >
              Capture Webpage
            </button>
          </div>
        </div>

        {source?.warnings && source.warnings.length > 0 && (
          <div className="flex items-start gap-1.5 rounded-lg border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-900">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>{source.warnings.join(" ")}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="connect-source-text"
            className="block text-[11px] font-semibold text-bloom-muted mb-1"
          >
            Captured Material ({effectiveText.length} chars)
          </label>
          <textarea
            id="connect-source-text"
            rows={3}
            value={manualOverrideText}
            onChange={(e) => setManualOverrideText(e.target.value)}
            placeholder="Select text on a webpage, click 'Capture Webpage', or paste a passage..."
            className="w-full rounded-xl border border-bloom-border bg-white p-2 text-xs"
          />
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 p-2.5 text-xs text-red-900 flex items-center justify-between gap-2"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-[11px] font-bold underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {syncNotice && (
        <div
          role="status"
          className="rounded-xl border border-bloom-teal bg-bloom-teal-soft px-3 py-2 text-xs text-bloom-ink font-medium"
        >
          {syncNotice}
        </div>
      )}

      {/* Companion Tool Navigation */}
      <nav aria-label="LEXI BLOOM features" className="flex flex-wrap gap-1">
        {SIDE_PANEL_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setError(null);
              setActiveTab(tab.id);
            }}
            className={`rounded-xl px-2.5 py-1 text-xs font-semibold transition ${
              activeTab === tab.id
                ? "bg-bloom-teal-action text-white"
                : "border border-bloom-border bg-bloom-paper text-bloom-ink hover:bg-bloom-sand"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* Active Companion Workspace */}
      {session && (
        <section className="rounded-2xl border border-bloom-border bg-bloom-paper p-3 space-y-3 shadow-sm">
          {activeTab === "material" && (
            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-bloom-border bg-bloom-cream p-3 space-y-1">
                <p>
                  <strong>Title:</strong> {effectiveTitle}
                </p>
                <p>
                  <strong>Website:</strong> {source?.domain || "Web Workspace / Manual"}
                </p>
                <p>
                  <strong>Source Type:</strong>{" "}
                  {(source?.sourceType || source?.mode || "selected_text").replace(/_/g, " ")}
                  {source?.adapterId ? ` (${source.adapterId})` : ""}
                </p>
                <p>
                  <strong>Length:</strong> {effectiveText.length} characters
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy || effectiveText.length < 15}
                  onClick={() => void handleIngestReader()}
                  className="inline-flex items-center gap-1 rounded-xl bg-bloom-teal-action px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  <span>{busy ? "Syncing..." : "Save to My Learning Library"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void openWebAppPath("/connect", prefs.web_app_base_url)}
                  className="inline-flex items-center gap-1 rounded-xl border border-bloom-border bg-white px-3 py-1.5 text-xs font-semibold text-bloom-ink"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Open in Web Companion</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === "reader" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-[11px] bg-bloom-cream border border-bloom-border rounded-xl p-2">
                <label className="flex items-center gap-1">
                  <span>Size {prefs.font_size}px</span>
                  <input
                    type="range"
                    min={14}
                    max={26}
                    value={prefs.font_size}
                    onChange={(e) =>
                      setPrefs({ ...prefs, font_size: Number(e.target.value) })
                    }
                  />
                </label>
                <select
                  aria-label="Reading theme"
                  value={prefs.theme}
                  onChange={(e) =>
                    setPrefs({ ...prefs, theme: e.target.value as ConnectTheme })
                  }
                  className="rounded border border-bloom-border bg-white px-2 py-0.5"
                >
                  <option value="cream">Warm Cream</option>
                  <option value="paper">Paper White</option>
                  <option value="mint">Soft Mint</option>
                  <option value="high_contrast">High Contrast</option>
                </select>
                <label className="inline-flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={readerFocusMode}
                    onChange={(e) => setReaderFocusMode(e.target.checked)}
                  />
                  <span>Sentence Focus</span>
                </label>
              </div>

              <div className="rounded-xl border border-bloom-border p-3" style={readingStyle}>
                {effectiveText
                  ? readerFocusMode
                    ? effectiveText.split(/(?<=[.!?])\s+/).map((sentence, idx) => (
                        <p key={idx} className="mb-2 rounded px-1.5 py-0.5 bg-bloom-sky/30">
                          {sentence}
                        </p>
                      ))
                    : effectiveText
                  : "Select or capture text above to preview it in dyslexia-friendly Reader styling."}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy || effectiveText.length < 15}
                  onClick={() => void handleIngestReader()}
                  className="flex items-center gap-1 rounded-xl bg-bloom-teal-action px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  <span>{busy ? "Saving to Reader..." : "Save to BLOOM READER"}</span>
                </button>
                {readerDocId && (
                  <button
                    type="button"
                    onClick={() =>
                      void openWebAppPath(
                        `/reader?docId=${readerDocId}`,
                        prefs.web_app_base_url
                      )
                    }
                    className="rounded-xl border border-bloom-teal bg-bloom-teal-soft px-3 py-1.5 text-xs font-semibold text-bloom-ink"
                  >
                    Open Saved Document in Reader
                  </button>
                )}
              </div>
            </div>
          )}

          {activeTab === "simplify" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Simplification mode"
                  value={simplifyMode}
                  onChange={(e) =>
                    setSimplifyMode(e.target.value as typeof simplifyMode)
                  }
                  className="rounded-lg border border-bloom-border bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="simple">Simple</option>
                  <option value="very_simple">Very Simple</option>
                  <option value="balanced">Balanced</option>
                </select>
                <button
                  type="button"
                  disabled={busy || !effectiveText}
                  onClick={() => void handleSimplify()}
                  className="rounded-xl bg-bloom-teal-action px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {busy ? "Simplifying..." : "Simplify Content"}
                </button>
                {simplifyData?.result && (
                  <button
                    type="button"
                    onClick={() =>
                      void openWebAppPath(
                        `/simplify?resultId=${simplifyData.result!.id}`,
                        prefs.web_app_base_url
                      )
                    }
                    className="text-xs font-semibold text-bloom-teal-action underline"
                  >
                    Open in BLOOM SIMPLIFY
                  </button>
                )}
              </div>

              {simplifyData?.result && (
                <div className="space-y-2">
                  <div className="rounded-xl border border-bloom-border p-3" style={readingStyle}>
                    <p className="text-[11px] font-bold uppercase text-bloom-teal-action mb-1">
                      Simplified Version
                    </p>
                    <p>{simplifyData.result.simplified_text}</p>
                  </div>
                  {simplifyData.result.key_concepts.length > 0 && (
                    <div className="rounded-xl border border-bloom-border bg-white p-2.5 text-xs space-y-1">
                      <p className="font-bold">Key Concepts</p>
                      {simplifyData.result.key_concepts.map((c) => (
                        <p key={c.term}>
                          <strong>{c.term}:</strong> {c.explanation}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === "voice" && (
            <ConnectVoicePanel
              title={effectiveTitle}
              text={effectiveText}
              initialRate={prefs.preferred_speech_rate}
              initialVoiceUri={prefs.selected_voice_uri}
              onOpenVoiceApp={() =>
                void openWebAppPath("/voice", prefs.web_app_base_url)
              }
            />
          )}

          {activeTab === "visual" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Diagram type"
                  value={diagramType}
                  onChange={(e) => setDiagramType(e.target.value as typeof diagramType)}
                  className="rounded-lg border border-bloom-border bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="mind_map">Mind Map</option>
                  <option value="concept_map">Concept Map</option>
                  <option value="flowchart">Flowchart</option>
                  <option value="visual_summary">Visual Summary</option>
                </select>
                <button
                  type="button"
                  disabled={busy || !effectiveText}
                  onClick={() => void handleGenerateVisual()}
                  className="rounded-xl bg-bloom-teal-action px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {busy ? "Generating Diagram..." : "Create Visual Diagram"}
                </button>
              </div>

              {visualData && (
                <div className="rounded-xl border border-bloom-border bg-white p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-bloom-ink">{visualData.title}</p>
                    <button
                      type="button"
                      onClick={() =>
                        void openWebAppPath(
                          `/visual?visualizationId=${visualData.id}`,
                          prefs.web_app_base_url
                        )
                      }
                      className="font-semibold text-bloom-teal-action underline"
                    >
                      Edit in BLOOM VISUAL
                    </button>
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {visualData.nodes.map((node) => (
                      <li key={node.node_identifier}>
                        <strong>{node.label}</strong>
                        {node.description ? ` — ${node.description}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {activeTab === "quiz" && (
            <ConnectQuizPanel
              title={effectiveTitle}
              text={effectiveText}
              onOpenQuizApp={(quizId) =>
                void openWebAppPath(
                  quizId ? `/quiz?quizId=${quizId}` : "/quiz",
                  prefs.web_app_base_url
                )
              }
            />
          )}

          {activeTab === "words" && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={wordQuery}
                  onChange={(e) => setWordQuery(e.target.value)}
                  placeholder="Enter a word or phrase from this page..."
                  className="flex-1 rounded-lg border border-bloom-border bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleExploreWord()}
                  className="rounded-xl bg-bloom-teal-action px-3 py-1.5 text-xs font-semibold text-white"
                >
                  {busy ? "Explaining..." : "Explain"}
                </button>
              </div>

              {wordData && (
                <div className="rounded-xl border border-bloom-border bg-white p-3 space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-bloom-ink">
                      {wordData.word}{" "}
                      <span className="text-xs font-normal text-bloom-muted">
                        ({wordData.part_of_speech})
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => speakWord(wordData.word)}
                      className="inline-flex items-center gap-1 rounded-lg border border-bloom-border px-2 py-0.5 text-[11px] font-semibold hover:bg-bloom-sand"
                    >
                      <Volume2 className="h-3 w-3" />
                      <span>Pronounce</span>
                    </button>
                  </div>
                  {wordSyllables.length > 0 && (
                    <p className="font-semibold text-bloom-teal-action">
                      {wordSyllables.join(" · ")}
                      {wordStress ? ` (stress: ${wordStress})` : ""}
                      {wordGuide ? ` · ${wordGuide}` : ""}
                    </p>
                  )}
                  <p>
                    <strong>Simple meaning:</strong> {wordData.simple_definition}
                  </p>
                  {wordData.detailed_definition && (
                    <p className="text-bloom-muted">{wordData.detailed_definition}</p>
                  )}
                  <p>
                    <strong>In context:</strong> {wordData.context_meaning}
                  </p>
                  {wordExample && (
                    <p className="text-bloom-muted">
                      <strong>Example:</strong> {wordExample}
                    </p>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => void handleSaveWord()}
                      className="rounded-lg border border-bloom-teal px-2.5 py-1 font-semibold text-bloom-ink"
                    >
                      {wordData.is_saved ? "Saved in Vocabulary Bank" : "Save to Bank"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void openWebAppPath(
                          `/words?entryId=${wordData.id}`,
                          prefs.web_app_base_url
                        )
                      }
                      className="font-semibold text-bloom-teal-action underline"
                    >
                      Open in BLOOM WORDS
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === "notes" && (
            <div className="space-y-2.5">
              <div>
                <label htmlFor="connect-note-title" className="block text-[11px] font-semibold">
                  Note Title
                </label>
                <input
                  id="connect-note-title"
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  className="w-full rounded-lg border border-bloom-border bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label htmlFor="connect-note-body" className="block text-[11px] font-semibold">
                  Note Content (preserves source URL)
                </label>
                <textarea
                  id="connect-note-body"
                  rows={4}
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  className="w-full rounded-lg border border-bloom-border bg-white p-2 text-xs"
                />
              </div>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveNote()}
                  className="rounded-xl bg-bloom-teal-action px-3 py-1.5 text-xs font-semibold text-white"
                >
                  {busy ? "Saving..." : "Save to BLOOM NOTES"}
                </button>
                {savedNoteId && (
                  <button
                    type="button"
                    onClick={() =>
                      void openWebAppPath(
                        `/notes?noteId=${savedNoteId}`,
                        prefs.web_app_base_url
                      )
                    }
                    className="text-xs font-semibold text-bloom-teal-action underline"
                  >
                    Open in BLOOM NOTES
                  </button>
                )}
              </div>
            </div>
          )}

          {activeTab === "lens" && (
            <ConnectLensPanel
              title={effectiveTitle}
              url={effectiveUrl}
              text={effectiveText}
              onOpenLensJob={(jobId) =>
                void openWebAppPath(
                  jobId ? `/lens?jobId=${jobId}` : "/lens",
                  prefs.web_app_base_url
                )
              }
            />
          )}
        </section>
      )}
    </div>
  );
};
