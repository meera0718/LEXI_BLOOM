import React from "react";
import { Chrome, HelpCircle, Laptop, LogOut, ShieldCheck } from "lucide-react";
import type {
  ConnectCapabilities,
  ConnectPreferences,
  ConnectSessionItem,
} from "./connectTypes";

interface ConnectSettingsPanelProps {
  capabilities: ConnectCapabilities | null;
  sessions: ConnectSessionItem[];
  prefs: ConnectPreferences | null;
  loading: boolean;
  onPrefsChange: (next: ConnectPreferences) => void;
  onSavePrefs: () => Promise<void>;
  onDisconnectSession: (sessionId: string) => Promise<void>;
}

export const ConnectSettingsPanel: React.FC<ConnectSettingsPanelProps> = ({
  capabilities,
  sessions,
  prefs,
  loading,
  onPrefsChange,
  onSavePrefs,
  onDisconnectSession,
}) => {
  return (
    <div className="space-y-5">
      {/* Connected Devices & Sessions */}
      <section className="rounded-2xl border border-[#D8D1C5] bg-[#FFFDF9] p-5 space-y-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#384553]">
              Connected Chrome Extension Sessions
            </h2>
            <p className="text-xs text-[#566675]">
              Manage Chrome extension devices authenticated to your LEXI BLOOM account.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D8D1C5] bg-[#DCECF7]/70 px-3 py-1 text-xs font-semibold text-[#384553]">
            <Chrome className="h-3.5 w-3.5" />
            {loading
              ? "Checking..."
              : sessions.length > 0
              ? `${sessions.length} Active Session(s)`
              : "No active extension session"}
          </span>
        </div>

        {sessions.length === 0 ? (
          <p className="text-sm text-[#566675]">
            No Chrome extension session is currently signed in. Install the unpacked extension below and sign in from its popup, or continue using all 8 tools directly in this web workspace.
          </p>
        ) : (
          <ul className="space-y-2">
            {sessions.map((s) => (
              <li
                key={s.id}
                className="rounded-xl border border-[#D8D1C5] bg-[#FFF8EE] p-3 flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <Laptop className="h-4 w-4 text-[#719D91] shrink-0" />
                  <div>
                    <p className="font-semibold text-[#384553] flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-[#719D91]" />
                      <span>
                        {s.device_label} (v{s.extension_version})
                      </span>
                    </p>
                    <p className="text-xs text-[#566675]">
                      Last active {new Date(s.last_active_at).toLocaleString()}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void onDisconnectSession(s.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D8D1C5] bg-white px-2.5 py-1 text-xs font-semibold text-[#384553] hover:bg-rose-50 hover:text-rose-700"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Disconnect</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Privacy & Extraction Preferences */}
      {prefs && (
        <section className="rounded-2xl border border-[#D8D1C5] bg-[#FFFDF9] p-5 space-y-4 shadow-sm">
          <div>
            <h2 className="text-base font-bold text-[#384553]">
              Behavior & Privacy Preferences
            </h2>
            <p className="text-xs text-[#566675]">
              Shared defaults synced between your web workspace and Chrome extension.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="block space-y-1">
              <span className="font-semibold text-[#384553]">
                Default Simplification Mode
              </span>
              <select
                value={prefs.default_simplification_mode}
                onChange={(e) =>
                  onPrefsChange({
                    ...prefs,
                    default_simplification_mode: e.target.value as
                      | "simple"
                      | "very_simple"
                      | "balanced",
                  })
                }
                className="w-full rounded-xl border border-[#D8D1C5] bg-white px-3 py-2 text-sm text-[#384553]"
              >
                <option value="simple">Simple</option>
                <option value="very_simple">Very Simple</option>
                <option value="balanced">Balanced</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-semibold text-[#384553]">
                Default Speech Speed ({prefs.preferred_speech_rate.toFixed(2)}x)
              </span>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.1}
                value={prefs.preferred_speech_rate}
                onChange={(e) =>
                  onPrefsChange({
                    ...prefs,
                    preferred_speech_rate: Number(e.target.value),
                  })
                }
                className="w-full accent-[#719D91]"
              />
            </label>
          </div>

          <div className="space-y-2 text-xs text-[#384553]">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={prefs.allow_page_extraction}
                onChange={(e) =>
                  onPrefsChange({ ...prefs, allow_page_extraction: e.target.checked })
                }
                className="accent-[#719D91]"
              />
              <span>Allow explicit webpage article extraction when requested</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={prefs.save_history_in_app}
                onChange={(e) =>
                  onPrefsChange({ ...prefs, save_history_in_app: e.target.checked })
                }
                className="accent-[#719D91]"
              />
              <span>Save captured sources and generated materials to My Learning Library</span>
            </label>
          </div>

          <button
            type="button"
            onClick={() => void onSavePrefs()}
            className="rounded-xl bg-[#719D91] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
          >
            Save Extension Preferences
          </button>
        </section>
      )}

      {/* Install & Diagnostics */}
      <section className="rounded-2xl border border-[#D8D1C5] bg-[#FFFDF9] p-5 space-y-3 shadow-sm text-xs text-[#384553]">
        <h2 className="text-base font-bold">Chrome Extension Setup & Privacy Policy</h2>
        <ol className="list-decimal pl-5 space-y-1">
          <li>
            Open <code>chrome://extensions</code> in Google Chrome and enable{" "}
            <strong>Developer mode</strong>.
          </li>
          <li>
            Click <strong>Load unpacked</strong> and select{" "}
            <code>BLOOM_CONNECT/extension/dist/</code>.
          </li>
          <li>Sign in with your LEXI BLOOM account in the popup or side panel.</li>
        </ol>

        {capabilities && (
          <div className="rounded-xl border border-[#D8D1C5] bg-[#FFF8EE] p-3 space-y-1">
            <p>
              <strong>Build Version:</strong> {capabilities.extension_version} ·{" "}
              <strong>Min Chrome:</strong> v{capabilities.min_chrome_version}+ ·{" "}
              <strong>Limits:</strong> Selection {capabilities.max_selection_chars} chars, Webpage{" "}
              {capabilities.max_page_chars} chars
            </p>
            <p className="text-[#566675]">{capabilities.privacy_summary}</p>
          </div>
        )}

        <div className="rounded-xl border border-[#D8D1C5] bg-[#EAE2F5]/45 p-3 flex items-start gap-2">
          <HelpCircle className="h-4 w-4 text-[#384553] shrink-0 mt-0.5" />
          <p className="text-[#566675]">
            <strong>Compatibility & Troubleshooting:</strong> Chrome blocks extraction on{" "}
            <code>chrome://</code>, Chrome Web Store, and native sandboxed PDF plugins. If a page limits automatic capture, highlight text on the page or paste the learning excerpt directly on the <em>Learn Anywhere</em> tab.
          </p>
        </div>
      </section>
    </div>
  );
};
