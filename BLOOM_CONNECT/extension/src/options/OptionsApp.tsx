import React, { useEffect, useState } from "react";
import { connectApi, ConnectApiError } from "@connect/api/connectClient";
import { AuthLoginCard } from "@connect/components/AuthLoginCard";
import {
  clearAllExtensionData,
  getApiBaseUrl,
  getAuthSession,
  getStoredPreferences,
  setApiBaseUrl,
  setStoredPreferences,
} from "@connect/storage/extensionStorage";
import { buildReadingStyle } from "@connect/utils/theme";
import { DEFAULT_API_BASE_URL, DEFAULT_PREFERENCES } from "@connect-shared/constants";
import type {
  ConnectAuthSessionState,
  ConnectCapabilities,
  ConnectPreferences,
  ConnectSessionInfo,
} from "@connect-shared/types";

export const OptionsApp: React.FC = () => {
  const [apiUrl, setApiUrl] = useState(DEFAULT_API_BASE_URL);
  const [session, setSession] = useState<ConnectAuthSessionState | null>(null);
  const [sessions, setSessions] = useState<ConnectSessionInfo[]>([]);
  const [prefs, setPrefs] = useState<ConnectPreferences>(DEFAULT_PREFERENCES);
  const [caps, setCaps] = useState<ConnectCapabilities | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    const [storedUrl, storedSession, storedPrefs] = await Promise.all([
      getApiBaseUrl(),
      getAuthSession(),
      getStoredPreferences(),
    ]);
    setApiUrl(storedUrl);
    setSession(storedSession);
    setPrefs(storedPrefs);

    try {
      const serverCaps = await connectApi.getCapabilities();
      setCaps(serverCaps);
    } catch {
      setCaps(null);
    }

    if (storedSession) {
      try {
        const [serverPrefs, serverSessions] = await Promise.all([
          connectApi.getPreferences(),
          connectApi.listSessions(),
        ]);
        setPrefs(serverPrefs);
        await setStoredPreferences(serverPrefs);
        setSessions(serverSessions.items);
      } catch (err) {
        if (err instanceof ConnectApiError && err.status === 401) {
          setSession(null);
        }
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleSaveApiUrl = async () => {
    setError(null);
    setMessage(null);
    try {
      const parsed = new URL(apiUrl.trim());
      if (!["http:", "https:"].includes(parsed.protocol)) {
        setError("Backend API URL must start with http:// or https://.");
        return;
      }
      if (
        typeof chrome !== "undefined" &&
        chrome.permissions?.request &&
        !["localhost", "127.0.0.1"].includes(parsed.hostname)
      ) {
        const granted = await chrome.permissions.request({
          origins: [`${parsed.origin}/*`],
        });
        if (!granted) {
          setError("Host permission is required for custom backend domains.");
          return;
        }
      }
      const saved = await setApiBaseUrl(apiUrl);
      setApiUrl(saved);
      const tested = await connectApi.getCapabilities();
      setCaps(tested);
      setMessage(
        `Connected to LEXI BLOOM backend (API ${tested.api_version}, min Chrome ${tested.min_chrome_version}).`
      );
    } catch (err) {
      setError(
        err instanceof ConnectApiError
          ? err.message
          : "Could not validate or reach the backend API URL."
      );
    }
  };

  const handleSavePreferences = async () => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await setStoredPreferences(prefs);
      if (session) {
        const updated = await connectApi.updatePreferences(prefs);
        setPrefs(updated);
        await setStoredPreferences(updated);
        setMessage("Preferences saved to your LEXI BLOOM account.");
      } else {
        setMessage("Preferences saved locally. Sign in to sync across devices.");
      }
    } catch (err) {
      setError(
        err instanceof ConnectApiError
          ? err.message
          : "Failed to save preferences."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await connectApi.logoutExtension();
    setSession(null);
    setSessions([]);
    setMessage("Signed out cleanly.");
  };

  const handleClearLocal = async () => {
    await clearAllExtensionData();
    setSession(null);
    setSessions([]);
    setPrefs(DEFAULT_PREFERENCES);
    setApiUrl(DEFAULT_API_BASE_URL);
    setMessage("Cleared all local extension storage.");
  };

  return (
    <main className="mx-auto max-w-3xl p-6 space-y-6 text-bloom-ink">
      <header className="border-b border-bloom-border pb-4">
        <h1 className="text-2xl font-bold text-bloom-teal-dark">
          BLOOM CONNECT Settings
        </h1>
        <p className="text-sm text-bloom-muted">
          Configure backend connection, account authentication, dyslexia-friendly reading preferences, and privacy controls.
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900"
        >
          {error}
        </div>
      )}
      {message && (
        <div
          role="status"
          className="rounded-lg border border-bloom-teal bg-bloom-teal-soft p-3 text-sm text-bloom-teal-dark"
        >
          {message}
        </div>
      )}

      {/* Backend API Connection */}
      <section className="rounded-xl border border-bloom-border bg-bloom-paper p-5 space-y-3">
        <h2 className="text-base font-bold">Backend & Web App URLs</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="api-base-url" className="block text-xs font-semibold mb-1">
              Central Backend API Base URL
            </label>
            <input
              id="api-base-url"
              type="url"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              className="w-full rounded-lg border border-bloom-border bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="web-app-url" className="block text-xs font-semibold mb-1">
              LEXI BLOOM Web App URL
            </label>
            <input
              id="web-app-url"
              type="url"
              value={prefs.web_app_base_url}
              onChange={(e) =>
                setPrefs({ ...prefs, web_app_base_url: e.target.value })
              }
              className="w-full rounded-lg border border-bloom-border bg-white px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleSaveApiUrl()}
            className="rounded-lg bg-bloom-teal px-4 py-2 text-xs font-semibold text-white hover:bg-bloom-teal-dark"
          >
            Save & Test Backend Connection
          </button>
          {caps && (
            <span className="text-xs text-bloom-teal-dark">
              Connected · Max selection {caps.max_selection_chars} chars · Max page {caps.max_page_chars} chars
            </span>
          )}
        </div>
      </section>

      {/* Account & Session */}
      <section className="rounded-xl border border-bloom-border bg-bloom-paper p-5 space-y-3">
        <h2 className="text-base font-bold">Account & Extension Sessions</h2>
        {loading ? (
          <p className="text-sm text-bloom-muted">Checking account status...</p>
        ) : session ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-bloom-border bg-white p-3">
              <div>
                <p className="text-sm font-semibold">{session.user.email}</p>
                <p className="text-xs text-bloom-muted">
                  Active extension sessions: {sessions.length || 1}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-900 hover:bg-red-100"
              >
                Sign out & revoke session
              </button>
            </div>
          </div>
        ) : (
          <AuthLoginCard
            onSignedIn={(newSession) => {
              setSession(newSession);
              void loadAll();
            }}
          />
        )}
      </section>

      {/* Accessibility & Reading Preferences */}
      <section className="rounded-xl border border-bloom-border bg-bloom-paper p-5 space-y-4">
        <h2 className="text-base font-bold">Reading, Simplification & Voice Defaults</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="pref-font" className="block text-xs font-semibold mb-1">
              Preferred Font Family
            </label>
            <select
              id="pref-font"
              value={prefs.font_family}
              onChange={(e) =>
                setPrefs({
                  ...prefs,
                  font_family: e.target.value as ConnectPreferences["font_family"],
                })
              }
              className="w-full rounded-lg border border-bloom-border bg-white px-3 py-2 text-sm"
            >
              <option value="Atkinson Hyperlegible">Atkinson Hyperlegible</option>
              <option value="Lexend">Lexend</option>
              <option value="OpenDyslexic">OpenDyslexic</option>
              <option value="Verdana">Verdana</option>
              <option value="Arial">Arial</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-theme" className="block text-xs font-semibold mb-1">
              Reading Theme
            </label>
            <select
              id="pref-theme"
              value={prefs.theme}
              onChange={(e) =>
                setPrefs({
                  ...prefs,
                  theme: e.target.value as ConnectPreferences["theme"],
                })
              }
              className="w-full rounded-lg border border-bloom-border bg-white px-3 py-2 text-sm"
            >
              <option value="cream">Warm Cream</option>
              <option value="paper">Soft Paper</option>
              <option value="mint">Calm Mint</option>
              <option value="high_contrast">High Contrast</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-size" className="block text-xs font-semibold mb-1">
              Font Size ({prefs.font_size}px)
            </label>
            <input
              id="pref-size"
              type="range"
              min={12}
              max={32}
              step={1}
              value={prefs.font_size}
              onChange={(e) =>
                setPrefs({ ...prefs, font_size: Number(e.target.value) })
              }
              className="w-full"
            />
          </div>

          <div>
            <label htmlFor="pref-line" className="block text-xs font-semibold mb-1">
              Line Spacing ({prefs.line_spacing.toFixed(1)})
            </label>
            <input
              id="pref-line"
              type="range"
              min={1.2}
              max={2.5}
              step={0.1}
              value={prefs.line_spacing}
              onChange={(e) =>
                setPrefs({ ...prefs, line_spacing: Number(e.target.value) })
              }
              className="w-full"
            />
          </div>

          <div>
            <label htmlFor="pref-letter" className="block text-xs font-semibold mb-1">
              Letter Spacing ({prefs.letter_spacing.toFixed(2)}em)
            </label>
            <input
              id="pref-letter"
              type="range"
              min={0}
              max={0.2}
              step={0.01}
              value={prefs.letter_spacing}
              onChange={(e) =>
                setPrefs({ ...prefs, letter_spacing: Number(e.target.value) })
              }
              className="w-full"
            />
          </div>

          <div>
            <label htmlFor="pref-speed" className="block text-xs font-semibold mb-1">
              Preferred Speech Rate ({prefs.preferred_speech_rate.toFixed(2)}x)
            </label>
            <input
              id="pref-speed"
              type="range"
              min={0.5}
              max={2.0}
              step={0.1}
              value={prefs.preferred_speech_rate}
              onChange={(e) =>
                setPrefs({
                  ...prefs,
                  preferred_speech_rate: Number(e.target.value),
                })
              }
              className="w-full"
            />
          </div>

          <div>
            <label htmlFor="pref-simplify" className="block text-xs font-semibold mb-1">
              Default Simplification Level
            </label>
            <select
              id="pref-simplify"
              value={prefs.default_simplification_mode}
              onChange={(e) =>
                setPrefs({
                  ...prefs,
                  default_simplification_mode: e.target
                    .value as ConnectPreferences["default_simplification_mode"],
                })
              }
              className="w-full rounded-lg border border-bloom-border bg-white px-3 py-2 text-sm"
            >
              <option value="simple">Simple</option>
              <option value="very_simple">Very Simple</option>
              <option value="balanced">Balanced</option>
            </select>
          </div>
        </div>

        <div
          className="rounded-lg border border-bloom-border p-4"
          style={buildReadingStyle(prefs)}
        >
          <p className="font-semibold mb-1">Live Reading Preview</p>
          <p>
            Reading feels calmer when spacing, typography, and contrast adapt to your eyes.
          </p>
        </div>
      </section>

      {/* Privacy Controls */}
      <section className="rounded-xl border border-bloom-border bg-bloom-paper p-5 space-y-3">
        <h2 className="text-base font-bold">Privacy & Data Processing</h2>
        <p className="text-xs text-bloom-muted">
          BLOOM CONNECT never monitors your browsing history, keystrokes, or form inputs. Webpage text is only extracted when you click an explicit action or right-click a selection.
        </p>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={prefs.allow_page_extraction}
            onChange={(e) =>
              setPrefs({ ...prefs, allow_page_extraction: e.target.checked })
            }
          />
          Allow explicit full-page article extraction when I click &ldquo;Understand this webpage&rdquo;
        </label>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={prefs.save_history_in_app}
            onChange={(e) =>
              setPrefs({ ...prefs, save_history_in_app: e.target.checked })
            }
          />
          Show my recent LEXI BLOOM learning activity in the extension popup
        </label>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSavePreferences()}
            className="rounded-lg bg-bloom-teal px-4 py-2 text-sm font-semibold text-white hover:bg-bloom-teal-dark disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>
          <button
            type="button"
            onClick={() => void handleClearLocal()}
            className="rounded-lg border border-bloom-border bg-white px-4 py-2 text-sm font-semibold text-bloom-ink hover:bg-bloom-sand"
          >
            Clear Extension Local Data
          </button>
        </div>
      </section>
    </main>
  );
};
