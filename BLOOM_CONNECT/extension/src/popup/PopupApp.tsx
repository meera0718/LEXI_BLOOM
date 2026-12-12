import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Brain,
  CheckCircle2,
  ExternalLink,
  FileText,
  GitBranch,
  HelpCircle,
  Library,
  LogOut,
  MousePointerClick,
  NotebookPen,
  Settings,
  Sparkles,
  Volume2,
} from "lucide-react";
import { connectApi } from "@connect/api/connectClient";
import { AuthLoginCard } from "@connect/components/AuthLoginCard";
import {
  getActiveSource,
  getAuthSession,
  getStoredPreferences,
} from "@connect/storage/extensionStorage";
import {
  openExtensionOptions,
  queryActiveTabMeta,
  requestTabCapture,
  triggerWorkflowInSidePanel,
} from "@connect/utils/tabBridge";
import { openWebAppPath } from "@connect/utils/theme";
import { isSupportedWebUrl } from "@connect-shared/contracts/messages";
import type {
  ConnectAuthSessionState,
  ConnectFeatureAction,
  ConnectPreferences,
  PageSourceContext,
} from "@connect-shared/types";

const QUICK_ACTIONS: Array<{
  action: ConnectFeatureAction;
  label: string;
  icon: React.ReactNode;
}> = [
  { action: "reader", label: "Read", icon: <BookOpen className="h-4 w-4" /> },
  { action: "voice", label: "Listen", icon: <Volume2 className="h-4 w-4" /> },
  { action: "simplify", label: "Simplify", icon: <Sparkles className="h-4 w-4" /> },
  { action: "words", label: "Explain Word", icon: <HelpCircle className="h-4 w-4" /> },
  { action: "visual", label: "Visualize", icon: <GitBranch className="h-4 w-4" /> },
  { action: "quiz", label: "Quiz", icon: <FileText className="h-4 w-4" /> },
  { action: "notes", label: "Save Notes", icon: <NotebookPen className="h-4 w-4" /> },
  { action: "lens", label: "Learning Pack", icon: <Brain className="h-4 w-4" /> },
];

export const PopupApp: React.FC = () => {
  const [session, setSession] = useState<ConnectAuthSessionState | null>(null);
  const [prefs, setPrefs] = useState<ConnectPreferences | null>(null);
  const [tabMeta, setTabMeta] = useState<{
    tabId?: number;
    title: string;
    url: string;
    domain: string;
  }>({ title: "", url: "", domain: "" });
  const [source, setSource] = useState<PageSourceContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadInitialState = async () => {
    setLoading(true);
    setErrorMessage(null);
    const [storedSession, storedPrefs, storedSource, activeTab] = await Promise.all([
      getAuthSession(),
      getStoredPreferences(),
      getActiveSource(),
      queryActiveTabMeta(),
    ]);
    setSession(storedSession);
    setPrefs(storedPrefs);
    setTabMeta(activeTab);

    if (activeTab.url && isSupportedWebUrl(activeTab.url)) {
      const capture = await requestTabCapture(false, activeTab.tabId);
      if (capture.ok && capture.data) {
        setSource(capture.data);
      } else if (storedSource && storedSource.url === activeTab.url) {
        setSource(storedSource);
      }
    } else {
      setSource(storedSource);
    }

    setLoading(false);
  };

  useEffect(() => {
    void loadInitialState();
  }, []);

  const syncCaptureWithBackend = async (ctx: PageSourceContext) => {
    if (!session || ctx.text.trim().length < 15) return;
    try {
      await connectApi.ingestToReader({
        title: ctx.title,
        source_url: ctx.url,
        content: ctx.text,
        source_mode: ctx.mode,
        source_type: ctx.sourceType,
        adapter_id: ctx.adapterId,
      });
    } catch {
      // Keep local captured context usable even if background sync fails
    }
  };

  const handleCapture = async (fullPage: boolean): Promise<PageSourceContext | null> => {
    if (!tabMeta.url || !isSupportedWebUrl(tabMeta.url)) {
      setErrorMessage(
        "This browser page is restricted (chrome://, file://, or store pages cannot be captured)."
      );
      return null;
    }
    if (fullPage && prefs && !prefs.allow_page_extraction) {
      setErrorMessage(
        "Full-page capture is turned off in Extension Settings. Enable it there or highlight a text selection."
      );
      return null;
    }

    setBusyAction(fullPage ? "extract_page" : "extract_selection");
    setErrorMessage(null);
    setStatusMessage(null);

    const res = await requestTabCapture(fullPage, tabMeta.tabId);
    setBusyAction(null);
    if (!res.ok || !res.data) {
      setErrorMessage(
        res.error ||
          (fullPage
            ? "Could not extract readable educational text from this webpage."
            : "Highlight some text on the webpage first, or click Capture Webpage.")
      );
      return null;
    }

    setSource(res.data);
    await syncCaptureWithBackend(res.data);
    setStatusMessage(
      `Captured ${res.data.text.length} chars (${(res.data.sourceType || res.data.mode).replace(/_/g, " ")}).`
    );
    return res.data;
  };

  const handleAction = async (action: ConnectFeatureAction) => {
    setErrorMessage(null);
    setStatusMessage(null);

    if (!session) {
      setErrorMessage("Sign in to your LEXI BLOOM account first to launch learning tools.");
      return;
    }

    const targetSource = source;
    if (!targetSource || !targetSource.text.trim()) {
      setErrorMessage(
        "Capture the webpage or selected text first so the tool has study material."
      );
      return;
    }

    setBusyAction(action);
    const triggered = await triggerWorkflowInSidePanel(
      action,
      targetSource,
      tabMeta.tabId
    );
    setBusyAction(null);
    if (!triggered.ok) {
      setErrorMessage(triggered.error || "Failed to launch side panel companion.");
      return;
    }
    setStatusMessage(`Opened ${action.toUpperCase()} in the BLOOM CONNECT side panel.`);
  };

  const handleSignOut = async () => {
    setBusyAction("logout");
    try {
      await connectApi.logoutExtension();
      setSession(null);
    } finally {
      setBusyAction(null);
    }
  };

  const supportedTab = isSupportedWebUrl(tabMeta.url);

  return (
    <div className="min-h-[450px] w-[396px] bg-bloom-cream p-3.5 text-bloom-ink space-y-3">
      {/* Header */}
      <header className="flex items-start justify-between gap-2 rounded-2xl border border-bloom-border bg-bloom-paper px-3 py-2.5 shadow-sm">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-bloom-teal" />
            <h1 className="text-sm font-bold tracking-tight text-bloom-ink">
              LEXI BLOOM CONNECT
            </h1>
          </div>
          <p className="text-[11px] text-bloom-muted">
            Your learning companion, wherever you study.
          </p>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void openExtensionOptions()}
            title="Extension settings & privacy"
            aria-label="Open settings"
            className="rounded-lg border border-bloom-border bg-bloom-cream p-1.5 text-bloom-ink hover:bg-bloom-sand"
          >
            <Settings className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => void openWebAppPath("/connect", prefs?.web_app_base_url)}
            title="Open BLOOM CONNECT web workspace"
            aria-label="Open full LEXI BLOOM application"
            className="rounded-lg border border-bloom-border bg-bloom-sky/60 p-1.5 text-bloom-ink hover:bg-bloom-sky"
          >
            <ExternalLink className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Account Status */}
      {loading ? (
        <p className="text-xs text-bloom-muted px-1">Loading companion state...</p>
      ) : session ? (
        <div className="flex items-center justify-between rounded-xl border border-bloom-border bg-bloom-paper px-3 py-2">
          <div className="min-w-0 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-bloom-teal" />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-bloom-ink">
                {session.user.email}
              </p>
              <p className="text-[10px] text-bloom-muted">Synced with LEXI BLOOM</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={busyAction === "logout"}
            className="flex items-center gap-1 rounded-lg border border-bloom-border px-2 py-1 text-[11px] font-medium hover:bg-bloom-sand"
          >
            <LogOut className="h-3 w-3" />
            Sign out
          </button>
        </div>
      ) : (
        <AuthLoginCard
          compact
          onSignedIn={(newSession) => setSession(newSession)}
          onOpenOptions={() => void openExtensionOptions()}
        />
      )}

      {/* Current Page & Capture */}
      <section className="rounded-2xl border border-bloom-border bg-bloom-paper p-3 space-y-2.5 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-bloom-muted">
              Current Webpage
            </p>
            <p className="truncate text-xs font-bold text-bloom-ink">
              {tabMeta.title || "No active webpage"}
            </p>
            <p className="truncate text-[11px] text-bloom-muted">
              {tabMeta.domain || tabMeta.url || "Browser internal or unsupported page"}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              source?.text
                ? "bg-bloom-sage/45 text-bloom-ink"
                : "bg-bloom-sand text-bloom-muted"
            }`}
          >
            {source?.text
              ? `${(source.sourceType || source.mode).replace(/_/g, " ")} (${source.text.length})`
              : "Not captured"}
          </span>
        </div>

        {!supportedTab && (
          <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
            This tab cannot be read directly (Chrome internal or local restricted page). Open any article, course page, or paste material in the web workspace.
          </p>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!supportedTab || busyAction === "extract_page"}
            onClick={() => void handleCapture(true)}
            className="rounded-xl border border-bloom-teal bg-bloom-sky/60 px-2.5 py-1.5 text-xs font-semibold text-bloom-ink hover:bg-bloom-sky disabled:opacity-50"
          >
            {busyAction === "extract_page" ? "Capturing..." : "Capture Webpage"}
          </button>
          <button
            type="button"
            disabled={!supportedTab || busyAction === "extract_selection"}
            onClick={() => void handleCapture(false)}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-bloom-border bg-bloom-lavender/50 px-2.5 py-1.5 text-xs font-semibold text-bloom-ink hover:bg-bloom-lavender disabled:opacity-50"
          >
            <MousePointerClick className="h-3.5 w-3.5" />
            <span>
              {busyAction === "extract_selection" ? "Reading..." : "Capture Selection"}
            </span>
          </button>
        </div>
      </section>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900"
        >
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-bloom-teal bg-bloom-teal-soft px-3 py-2 text-xs text-bloom-ink font-medium"
        >
          {statusMessage}
        </div>
      )}

      {/* 8 Quick Learning Actions (2-column grid) */}
      <section aria-label="Quick learning actions" className="space-y-1.5">
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-bloom-muted px-0.5">
          Choose How to Learn
        </h2>
        <div className="grid grid-cols-2 gap-1.5">
          {QUICK_ACTIONS.map((item) => (
            <button
              key={item.action}
              type="button"
              disabled={busyAction === item.action}
              onClick={() => void handleAction(item.action)}
              className="flex items-center gap-2 rounded-xl border border-bloom-border bg-bloom-paper px-3 py-2 text-left text-xs font-semibold text-bloom-ink hover:border-bloom-teal hover:bg-bloom-sky/40 disabled:opacity-50"
            >
              <span className="text-bloom-teal-action">{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="flex items-center justify-between gap-2 pt-2 border-t border-bloom-border text-[11px]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void openWebAppPath("/connect", prefs?.web_app_base_url)}
            className="rounded-lg bg-bloom-teal-action px-2.5 py-1 font-semibold text-white hover:opacity-95"
          >
            Open BLOOM CONNECT
          </button>
          <button
            type="button"
            onClick={() =>
              void openWebAppPath("/connect?tab=library", prefs?.web_app_base_url)
            }
            className="inline-flex items-center gap-1 rounded-lg border border-bloom-border bg-bloom-paper px-2 py-1 font-semibold text-bloom-ink hover:bg-bloom-sand"
          >
            <Library className="h-3 w-3" />
            <span>Learning Library</span>
          </button>
        </div>
        <span
          className={`font-semibold ${
            session ? "text-bloom-teal-action" : "text-bloom-muted"
          }`}
        >
          {session ? "● Connected" : "○ Signed out"}
        </span>
      </footer>
    </div>
  );
};
