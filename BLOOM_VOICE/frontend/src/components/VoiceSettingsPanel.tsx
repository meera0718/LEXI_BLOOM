import React from "react";
import { Volume2 } from "lucide-react";
import type {
  BrowserVoiceOption,
  VoicePreferenceUpdate,
  VoicePreferences,
} from "@bloom-voice/types/voice";

const SPEED_PRESETS = [
  { label: "Very slow", rate: 0.65 },
  { label: "Slow", rate: 0.85 },
  { label: "Normal", rate: 1.0 },
  { label: "Fast", rate: 1.35 },
];

interface VoiceSettingsPanelProps {
  preferences: VoicePreferences;
  voices: BrowserVoiceOption[];
  isSaving: boolean;
  onUpdate: (patch: VoicePreferenceUpdate) => void;
}

export const VoiceSettingsPanel: React.FC<VoiceSettingsPanelProps> = ({
  preferences,
  voices,
  isSaving,
  onUpdate,
}) => {
  const uniqueLanguages = Array.from(new Set(voices.map((v) => v.lang))).sort();

  return (
    <aside
      aria-labelledby="voice-settings-heading"
      className="bg-bloom-paper border border-bloom-border rounded-2xl p-5 shadow-sm space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-bloom-teal" aria-hidden="true" />
          <h2
            id="voice-settings-heading"
            className="text-base font-bold text-bloom-ink"
          >
            Voice & Comfort Settings
          </h2>
        </div>
        {isSaving && (
          <span className="text-xs text-bloom-muted" role="status">
            Saving...
          </span>
        )}
      </div>

      {/* Speed Presets + Custom Slider */}
      <div className="space-y-2">
        <span className="block text-xs font-semibold uppercase tracking-wider text-bloom-muted">
          Reading Speed ({preferences.speech_rate.toFixed(2)}x)
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {SPEED_PRESETS.map((preset) => {
            const active = Math.abs(preferences.speech_rate - preset.rate) < 0.03;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onUpdate({ speech_rate: preset.rate })}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                  active
                    ? "bg-bloom-teal text-white border-bloom-teal"
                    : "bg-white text-bloom-ink border-bloom-border hover:bg-bloom-sand"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <label htmlFor="voice-rate-slider" className="sr-only">
          Custom speech speed
        </label>
        <input
          id="voice-rate-slider"
          type="range"
          min={0.5}
          max={2.0}
          step={0.05}
          value={preferences.speech_rate}
          onChange={(e) => onUpdate({ speech_rate: Number(e.target.value) })}
          className="w-full accent-bloom-teal"
        />
      </div>

      {/* Pitch & Volume */}
      <div className="space-y-2 border-t border-bloom-border pt-3">
        <div>
          <div className="flex justify-between text-xs mb-1">
            <label htmlFor="voice-pitch-slider" className="font-medium">
              Pitch
            </label>
            <span>{preferences.pitch.toFixed(1)}</span>
          </div>
          <input
            id="voice-pitch-slider"
            type="range"
            min={0.5}
            max={2.0}
            step={0.1}
            value={preferences.pitch}
            onChange={(e) => onUpdate({ pitch: Number(e.target.value) })}
            className="w-full accent-bloom-teal"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1">
            <label htmlFor="voice-volume-slider" className="font-medium">
              Volume
            </label>
            <span>{Math.round(preferences.volume * 100)}%</span>
          </div>
          <input
            id="voice-volume-slider"
            type="range"
            min={0.0}
            max={1.0}
            step={0.05}
            value={preferences.volume}
            onChange={(e) => onUpdate({ volume: Number(e.target.value) })}
            className="w-full accent-bloom-teal"
          />
        </div>
      </div>

      {/* Browser Voices & Language */}
      <div className="space-y-2 border-t border-bloom-border pt-3">
        <div>
          <label
            htmlFor="voice-select"
            className="block text-xs font-medium text-bloom-ink mb-1"
          >
            Available browser voices ({voices.length})
          </label>
          {voices.length === 0 ? (
            <p className="text-xs text-bloom-muted">
              No device voices reported by your browser yet. System default will
              be used if available.
            </p>
          ) : (
            <select
              id="voice-select"
              value={preferences.preferred_voice_identifier ?? ""}
              onChange={(e) =>
                onUpdate({
                  preferred_voice_identifier: e.target.value || null,
                })
              }
              className="w-full px-3 py-2 rounded-xl border border-bloom-border bg-white text-xs text-bloom-ink"
            >
              <option value="">Browser Default Voice</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang}){v.default ? " ★ Default" : ""}
                </option>
              ))}
            </select>
          )}
        </div>

        {uniqueLanguages.length > 0 && (
          <div>
            <label
              htmlFor="voice-lang-select"
              className="block text-xs font-medium text-bloom-ink mb-1"
            >
              Language
            </label>
            <select
              id="voice-lang-select"
              value={preferences.preferred_language}
              onChange={(e) =>
                onUpdate({ preferred_language: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl border border-bloom-border bg-white text-xs text-bloom-ink"
            >
              {uniqueLanguages.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Behaviour toggles */}
      <div className="space-y-2 border-t border-bloom-border pt-3 text-sm">
        <label className="flex items-center justify-between cursor-pointer">
          <span>Sentence highlighting</span>
          <input
            type="checkbox"
            checked={preferences.sentence_highlighting}
            onChange={(e) =>
              onUpdate({ sentence_highlighting: e.target.checked })
            }
            className="w-4 h-4 accent-bloom-teal"
          />
        </label>
        <label className="flex items-center justify-between cursor-pointer">
          <span>Auto-scroll to active sentence</span>
          <input
            type="checkbox"
            checked={preferences.auto_scroll}
            onChange={(e) => onUpdate({ auto_scroll: e.target.checked })}
            className="w-4 h-4 accent-bloom-teal"
          />
        </label>
        <label className="flex items-center justify-between cursor-pointer">
          <span>Auto-continue to next sentence</span>
          <input
            type="checkbox"
            checked={preferences.auto_continue}
            onChange={(e) => onUpdate({ auto_continue: e.target.checked })}
            className="w-4 h-4 accent-bloom-teal"
          />
        </label>
      </div>
    </aside>
  );
};
