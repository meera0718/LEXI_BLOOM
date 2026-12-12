import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  BookOpen,
  Chrome,
  Clock,
  Compass,
  ExternalLink,
  FileText,
  Globe,
  Layers,
  Library,
  RefreshCw,
  Settings,
  Trash2,
  Wrench,
} from "lucide-react";
import { ApiError } from "@frontend/api/client";
import { StateNotice } from "@frontend/components/ui/WorkspacePrimitives";
import { useDashboardLayout } from "@frontend/contexts/AppearanceContext";
import {
  deleteConnectLibraryItem,
  disconnectConnectSession,
  fetchPublicWebpageUrl,
  getConnectCapabilities,
  getConnectLibrary,
  getConnectPreferences,
  ingestSourceToReader,
  listCapturedSources,
  listConnectActivity,
  listConnectSessions,
  updateConnectPreferences,
} from "./connectApi";
import { ConnectLearningToolsPanel } from "./ConnectLearningToolsPanel";
import { ConnectLibraryPanel } from "./ConnectLibraryPanel";
import { ConnectSettingsPanel } from "./ConnectSettingsPanel";
import type {
  ConnectActivityItem,
  ConnectCapabilities,
  ConnectCapturedSource,
  ConnectLibraryCategory,
  ConnectLibraryItem,
  ConnectPreferences,
  ConnectSectionTab,
  ConnectSessionItem,
} from "./connectTypes";

const NAV_TABS: Array<{ id: ConnectSectionTab; label: string; icon: React.ReactNode }> = [
  { id: "learn", label: "Learn Anywhere", icon: <Compass className="h-4 w-4" /> },
  { id: "material", label: "Current Learning Material", icon: <FileText className="h-4 w-4" /> },
  { id: "tools", label: "Learning Tools", icon: <Wrench className="h-4 w-4" /> },
  { id: "library", label: "My Learning Library", icon: <Library className="h-4 w-4" /> },
  { id: "recent", label: "Recent Learning", icon: <Clock className="h-4 w-4" /> },
  { id: "settings", label: "Extension Settings", icon: <Settings className="h-4 w-4" /> },
];

const EMPTY_SOURCE: ConnectCapturedSource = {
  document_id: null,
  title: "No active material loaded yet",
  source_url: "",
  domain: "",
  source_mode: "selected_text",
  source_type: "webpage",
  capture_status: "idle",
  character_count: 0,
  extracted_text: "",
  captured_at: "",
  adapter_id: null,
};

export const ConnectDashboardPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialTabParam = searchParams.get("tab") as ConnectSectionTab | null;
  const { layoutMode } = useDashboardLayout("connect");

  const [tab, setTab] = useState<ConnectSectionTab>(
    initialTabParam &&
      ["learn", "material", "tools", "library", "recent", "settings"].includes(
        initialTabParam
      )
      ? initialTabParam
      : "learn"
  );

  const [capabilities, setCapabilities] = useState<ConnectCapabilities | null>(null);
  const [sessions, setSessions] = useState<ConnectSessionItem[]>([]);
  const [prefs, setPrefs] = useState<ConnectPreferences | null>(null);
  const [capturedSources, setCapturedSources] = useState<ConnectCapturedSource[]>([]);
  const [libraryItems, setLibraryItems] = useState<ConnectLibraryItem[]>([]);
  const [activity, setActivity] = useState<ConnectActivityItem[]>([]);
  const [currentSource, setCurrentSource] = useState<ConnectCapturedSource>(EMPTY_SOURCE);

  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [fetchUrlInput, setFetchUrlInput] = useState("");

  const [loading, setLoading] = useState(true);
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [syncingCaptures, setSyncingCaptures] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspaceData = async () => {
    setLoading(true);
    setError(null);
    const [capRes, sessRes, prefRes, capSrcRes, libRes, actRes] =
      await Promise.allSettled([
        getConnectCapabilities(),
        listConnectSessions(),
        getConnectPreferences(),
        listCapturedSources(),
        getConnectLibrary(),
        listConnectActivity(),
      ]);

    if (capRes.status === "fulfilled") setCapabilities(capRes.value);
    if (sessRes.status === "fulfilled") setSessions(sessRes.value.items || []);
    if (prefRes.status === "fulfilled") setPrefs(prefRes.value);
    if (libRes.status === "fulfilled") setLibraryItems(libRes.value.items || []);
    if (actRes.status === "fulfilled") setActivity(actRes.value.items || []);
    if (capSrcRes.status === "fulfilled") {
      const items = capSrcRes.value.items || [];
      setCapturedSources(items);
      if (items.length > 0 && !currentSource.extracted_text) {
        setCurrentSource(items[0]);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadWorkspaceData();
  }, []);

  const handleSyncCaptures = async () => {
    setSyncingCaptures(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await listCapturedSources();
      setCapturedSources(res.items || []);
      if (res.items.length > 0) {
        setCurrentSource(res.items[0]);
        setStatusMessage(
          `Loaded latest captured source: "${res.items[0].title}" (${res.items[0].character_count} chars).`
        );
      } else {
        setStatusMessage(
          "No Chrome extension captures found yet. Capture a webpage in the extension popup or paste/fetch material below."
        );
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not sync captured sources."
      );
    } finally {
      setSyncingCaptures(false);
    }
  };

  const handleFetchUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fetchUrlInput.trim()) return;
    setFetchingUrl(true);
    setError(null);
    setStatusMessage(null);
    try {
      const fetched = await fetchPublicWebpageUrl({
        url: fetchUrlInput.trim(),
        save_to_reader: true,
      });
      const loaded: ConnectCapturedSource = {
        document_id: fetched.document_id ?? null,
        title: fetched.title,
        source_url: fetched.source_url,
        domain: fetched.domain,
        source_mode: "full_page",
        source_type: "webpage",
        capture_status: "completed",
        character_count: fetched.character_count,
        extracted_text: fetched.content,
        captured_at: new Date().toISOString(),
        adapter_id: "server_url_fetch",
      };
      setCurrentSource(loaded);
      setFetchUrlInput("");
      setStatusMessage(
        `Extracted ${fetched.character_count} characters from ${fetched.domain} and saved to your Library.`
      );
      void loadWorkspaceData();
      setTab("material");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not retrieve content from that URL."
      );
    } finally {
      setFetchingUrl(false);
    }
  };

  const handleUsePastedMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pasteText.trim();
    if (cleaned.length < 15) {
      setError("Paste at least 15 characters of learning text to continue.");
      return;
    }
    setError(null);
    setStatusMessage(null);

    const title = pasteTitle.trim() || "Pasted Study Material";
    let docId: string | null = null;
    try {
      const saved = await ingestSourceToReader({
        title,
        source_url: "https://lexibloom.local/pasted-material",
        content: cleaned,
        source_mode: "selected_text",
        source_type: "pasted_text",
      });
      docId = saved.document.id;
      void loadWorkspaceData();
    } catch {
      // Allow local tool usage even if background save fails
    }

    setCurrentSource({
      document_id: docId,
      title,
      source_url: "https://lexibloom.local/pasted-material",
      domain: "Direct Study Paste",
      source_mode: "selected_text",
      source_type: "pasted_text",
      capture_status: docId ? "completed" : "ready",
      character_count: cleaned.length,
      extracted_text: cleaned,
      captured_at: new Date().toISOString(),
      adapter_id: "manual_paste",
    });
    setPasteTitle("");
    setPasteText("");
    setStatusMessage(`Loaded "${title}" (${cleaned.length} chars) into Current Learning Material.`);
    setTab("tools");
  };

  const handleLoadCapturedById = (docId: string) => {
    const match = capturedSources.find((s) => s.document_id === docId);
    if (match) {
      setCurrentSource(match);
      setStatusMessage(`Loaded "${match.title}" into Current Learning Material.`);
      setTab("tools");
    } else {
      setError("Captured source preview could not be located; refresh captures first.");
    }
  };

  const handleDeleteLibrary = async (
    category: ConnectLibraryCategory,
    itemId: string
  ) => {
    setError(null);
    try {
      await deleteConnectLibraryItem(category, itemId);
      setLibraryItems((prev) =>
        prev.filter((i) => !(i.category === category && i.item_id === itemId))
      );
      setStatusMessage("Removed item from My Learning Library.");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not delete library item."
      );
    }
  };

  return (
    <div
      className={
        layoutMode === "spacious"
          ? "space-y-8"
          : layoutMode === "compact"
          ? "space-y-4"
          : "space-y-6"
      }
    >
      {/* Hero Banner */}
      <header className="rounded-2xl border border-[#D8D1C5] bg-gradient-to-r from-[#DCECF7]/80 via-[#FFF8EE] to-[#EAE2F5]/70 p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FFFDF9] border border-[#D8D1C5] px-3 py-1 text-xs font-semibold text-[#384553]">
              <Chrome className="h-3.5 w-3.5 text-[#719D91]" />
              <span>
                {loading
                  ? "Checking browser extension..."
                  : sessions.length > 0
                  ? `Chrome Extension Connected (${sessions.length} session${sessions.length > 1 ? "s" : ""})`
                  : "Extension Ready · Paste text or fetch URL anytime"}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#384553]">
              BLOOM CONNECT
            </h1>
            <p className="text-base font-semibold text-[#719D91]">
              “Your learning companion, wherever you study.”
            </p>
            <p className="text-sm text-[#566675] max-w-2xl">
              Turn difficult online learning material into clear, accessible, and engaging learning experiences across all eight LEXI BLOOM engines.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={syncingCaptures}
              onClick={() => void handleSyncCaptures()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#719D91] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${syncingCaptures ? "animate-spin" : ""}`} />
              <span>Sync Browser Capture</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("tools")}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D8D1C5] bg-[#FFFDF9] px-4 py-2.5 text-sm font-semibold text-[#384553] hover:bg-[#EAE2F5]/50"
            >
              <Layers className="h-4 w-4 text-[#719D91]" />
              <span>Open 8 Learning Tools</span>
            </button>
          </div>
        </div>
      </header>

      {/* Primary Companion Navigation (6 clean sections) */}
      <nav
        aria-label="BLOOM CONNECT companion sections"
        className="flex flex-wrap gap-2"
      >
        {NAV_TABS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setError(null);
                setTab(item.id);
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold border transition ${
                active
                  ? "bg-[#719D91] text-white border-[#719D91]"
                  : "bg-[#FFFDF9] text-[#384553] border-[#D8D1C5] hover:bg-[#DCECF7]/45"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {statusMessage && <StateNotice variant="info" message={statusMessage} />}
      {error && <StateNotice variant="error" message={error} />}

      {/* 1. LEARN ANYWHERE */}
      {tab === "learn" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Option A: Paste Material */}
            <form
              onSubmit={(e) => void handleUsePastedMaterial(e)}
              className="rounded-2xl border border-[#D8D1C5] bg-[#FFFDF9] p-5 space-y-3 shadow-sm"
            >
              <h2 className="text-base font-bold text-[#384553]">
                Paste Learning Material
              </h2>
              <p className="text-xs text-[#566675]">
                Paste text from Google Classroom, Canvas, Moodle, PDFs, or articles to launch all 8 learning tools immediately—even without Chrome extensions enabled.
              </p>
              <input
                type="text"
                value={pasteTitle}
                onChange={(e) => setPasteTitle(e.target.value)}
                placeholder="Topic or page title (e.g., Photosynthesis Lesson)..."
                className="w-full rounded-xl border border-[#D8D1C5] bg-white px-3.5 py-2 text-sm text-[#384553]"
              />
              <textarea
                rows={4}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Paste paragraphs, notes, or lesson transcripts here (min 15 chars)..."
                className="w-full rounded-xl border border-[#D8D1C5] bg-white p-3 text-sm text-[#384553]"
              />
              <button
                type="submit"
                disabled={pasteText.trim().length < 15}
                className="rounded-xl bg-[#719D91] px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
              >
                Load & Choose Learning Tool
              </button>
            </form>

            {/* Option B: Enter Public URL + Supported Sources */}
            <div className="space-y-5">
              <form
                onSubmit={(e) => void handleFetchUrl(e)}
                className="rounded-2xl border border-[#D8D1C5] bg-[#FFFDF9] p-5 space-y-3 shadow-sm"
              >
                <h2 className="text-base font-bold text-[#384553]">
                  Retrieve Public Educational Webpage
                </h2>
                <p className="text-xs text-[#566675]">
                  Enter a public <code>https://</code> article URL. For logged-in LMS tabs or protected sites, capture directly with the Chrome extension.
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="url"
                    value={fetchUrlInput}
                    onChange={(e) => setFetchUrlInput(e.target.value)}
                    placeholder="https://en.wikipedia.org/wiki/Photosynthesis"
                    className="flex-1 rounded-xl border border-[#D8D1C5] bg-white px-3.5 py-2 text-sm text-[#384553]"
                  />
                  <button
                    type="submit"
                    disabled={fetchingUrl || !fetchUrlInput.trim()}
                    className="rounded-xl bg-[#384553] px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
                  >
                    {fetchingUrl ? "Extracting..." : "Fetch Webpage"}
                  </button>
                </div>
              </form>

              <div className="rounded-2xl border border-[#D8D1C5] bg-[#FFF8EE] p-4 space-y-2 text-xs text-[#384553]">
                <p className="font-bold">Supported Learning Environments</p>
                <p className="text-[#566675]">
                  Articles, Wikipedia, Khan Academy, Coursera, edX, Canvas, Moodle, Google Classroom, educational blogs, browser-accessible PDFs, accessible video transcripts, and selected passages.
                </p>
                {sessions.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setTab("settings")}
                    className="font-semibold text-[#719D91] underline"
                  >
                    How to connect the Chrome extension →
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Recent Captured Materials */}
          <section className="rounded-2xl border border-[#D8D1C5] bg-[#FFFDF9] p-5 space-y-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#384553]">
                Recent Captured Browser Materials
              </h2>
              <button
                type="button"
                onClick={() => void handleSyncCaptures()}
                className="text-xs font-semibold text-[#719D91] underline"
              >
                Refresh captures
              </button>
            </div>
            {capturedSources.length === 0 ? (
              <p className="text-sm text-[#566675]">
                No webpages captured yet. Use the Chrome extension on any webpage, fetch a public URL above, or paste text to begin.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {capturedSources.slice(0, 6).map((src) => (
                  <div
                    key={src.document_id || `${src.source_url}-${src.captured_at}`}
                    className="rounded-xl border border-[#D8D1C5] bg-[#FFF8EE] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#384553] truncate">
                        {src.title}
                      </p>
                      <p className="text-xs text-[#566675] truncate">
                        {src.domain} · {src.character_count} chars ·{" "}
                        {src.source_type.replace(/_/g, " ")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentSource(src);
                        setTab("tools");
                      }}
                      className="rounded-xl bg-[#719D91] px-3 py-1.5 text-xs font-semibold text-white shrink-0"
                    >
                      Learn
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 2. CURRENT LEARNING MATERIAL */}
      {tab === "material" && (
        <div className="rounded-2xl border border-[#D8D1C5] bg-[#FFFDF9] p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EDE6DA] pb-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#DCECF7] px-2.5 py-0.5 text-xs font-bold text-[#384553] capitalize">
                  {currentSource.source_type.replace(/_/g, " ")}
                </span>
                <span className="rounded-full bg-[#A8CBBE]/45 px-2.5 py-0.5 text-xs font-semibold text-[#384553]">
                  Status: {currentSource.capture_status}
                </span>
                <span className="text-xs text-[#566675]">
                  {currentSource.extracted_text.length} characters
                </span>
              </div>
              <h2 className="text-xl font-bold text-[#384553]">{currentSource.title}</h2>
              {currentSource.source_url && (
                <p className="text-xs text-[#566675] flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-[#719D91]" />
                  <span>
                    {currentSource.domain} ({currentSource.source_url})
                  </span>
                </p>
              )}
              {currentSource.captured_at && (
                <p className="text-xs text-[#566675]">
                  Captured {new Date(currentSource.captured_at).toLocaleString()}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleSyncCaptures()}
                className="rounded-xl border border-[#D8D1C5] bg-[#FFF8EE] px-3 py-1.5 text-xs font-semibold text-[#384553]"
              >
                Sync Browser Capture
              </button>
              <button
                type="button"
                onClick={() => setTab("learn")}
                className="rounded-xl border border-[#D8D1C5] bg-[#FFF8EE] px-3 py-1.5 text-xs font-semibold text-[#384553]"
              >
                Replace Source
              </button>
              <button
                type="button"
                onClick={() => setCurrentSource(EMPTY_SOURCE)}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear Source</span>
              </button>
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-[#566675]">
              Review or Edit Captured Text Before Transforming
            </span>
            <textarea
              rows={9}
              value={currentSource.extracted_text}
              onChange={(e) =>
                setCurrentSource({
                  ...currentSource,
                  extracted_text: e.target.value,
                  character_count: e.target.value.length,
                })
              }
              placeholder="No material currently loaded. Sync from Chrome extension or go to Learn Anywhere..."
              className="w-full rounded-xl border border-[#D8D1C5] bg-white p-3.5 text-sm text-[#384553] leading-relaxed"
            />
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={currentSource.extracted_text.trim().length < 15}
              onClick={() => setTab("tools")}
              className="inline-flex items-center gap-2 rounded-xl bg-[#719D91] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              <BookOpen className="h-4 w-4" />
              <span>Use All 8 Learning Tools with This Material</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. LEARNING TOOLS (ALL 8 ENGINES) */}
      {tab === "tools" && (
        <ConnectLearningToolsPanel
          source={currentSource}
          defaultSpeechRate={prefs?.preferred_speech_rate ?? 0.9}
          defaultSimplifyMode={prefs?.default_simplification_mode ?? "simple"}
          onSourcePersisted={(docId) =>
            setCurrentSource((prev) => ({ ...prev, document_id: docId }))
          }
          onActivityCreated={() => void loadWorkspaceData()}
        />
      )}

      {/* 4. MY LEARNING LIBRARY */}
      {tab === "library" && (
        <ConnectLibraryPanel
          items={libraryItems}
          loading={loading}
          onRefresh={loadWorkspaceData}
          onDelete={handleDeleteLibrary}
          onLoadCapturedDocument={handleLoadCapturedById}
        />
      )}

      {/* 5. RECENT LEARNING */}
      {tab === "recent" && (
        <section className="rounded-2xl border border-[#D8D1C5] bg-[#FFFDF9] p-5 space-y-4 shadow-sm">
          <div>
            <h2 className="text-lg font-bold text-[#384553]">Recent Learning</h2>
            <p className="text-xs text-[#566675]">
              Synced recent work across Chrome extension captures and LEXI BLOOM workspaces.
            </p>
          </div>
          {activity.length === 0 ? (
            <p className="text-sm text-[#566675] py-6 text-center">
              No saved learning activity yet. Capture material or run any of the 8 tools to start.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activity.map((item) => (
                <Link
                  key={`${item.feature}-${item.item_id}`}
                  to={item.app_path}
                  className="rounded-xl border border-[#D8D1C5] bg-[#FFF8EE] p-3.5 flex items-center justify-between gap-3 hover:bg-[#DCECF7]/40"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[#384553] truncate">{item.title}</p>
                    <p className="text-xs text-[#566675] truncate">
                      {item.feature.toUpperCase()} · {item.subtitle} ·{" "}
                      {new Date(item.created_at).toLocaleString()}
                    </p>
                  </div>
                  <ExternalLink className="h-4 w-4 text-[#719D91] shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 6. EXTENSION SETTINGS (SECONDARY ADMIN AREA) */}
      {tab === "settings" && (
        <ConnectSettingsPanel
          capabilities={capabilities}
          sessions={sessions}
          prefs={prefs}
          loading={loading}
          onPrefsChange={setPrefs}
          onSavePrefs={async () => {
            if (!prefs) return;
            setError(null);
            try {
              const updated = await updateConnectPreferences(prefs);
              setPrefs(updated);
              setStatusMessage("Extension preferences saved cleanly.");
            } catch (err) {
              setError(
                err instanceof ApiError
                  ? err.message
                  : "Failed to save extension preferences."
              );
            }
          }}
          onDisconnectSession={async (sessionId) => {
            setError(null);
            try {
              await disconnectConnectSession(sessionId);
              setSessions((prev) => prev.filter((s) => s.id !== sessionId));
              setStatusMessage("Disconnected extension session.");
            } catch (err) {
              setError(
                err instanceof ApiError
                  ? err.message
                  : "Could not disconnect session."
              );
            }
          }}
        />
      )}
    </div>
  );
};
