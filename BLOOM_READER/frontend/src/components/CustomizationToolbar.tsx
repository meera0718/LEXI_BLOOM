import React from "react";
import { Link } from "react-router-dom";
import { Palette, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import type {
  ReaderPresetId,
  ReaderScrollMode,
  ReadingPreferenceUpdate,
  ReadingPreferences,
} from "@bloom-reader/types/reader";

const FONT_OPTIONS = [
  "Atkinson Hyperlegible",
  "OpenDyslexic",
  "Lexend",
  "Verdana",
  "Arial",
  "sans-serif",
];

const SURFACE_PRESETS: Array<{
  label: string;
  bg: string;
  text: string;
}> = [
  { label: "Warm Cream", bg: "#FDF8EE", text: "#1F2937" },
  { label: "Paper White", bg: "#FFFDF9", text: "#1F2937" },
  { label: "Sky Mist", bg: "#DCECF7", text: "#1E293B" },
  { label: "Soft Sage", bg: "#EEF7F3", text: "#1F2937" },
  { label: "Pale Lavender", bg: "#EAE2F5", text: "#1E1B4B" },
  { label: "High Contrast", bg: "#111827", text: "#F9FAFB" },
];

const READING_PRESETS: Array<{ id: ReaderPresetId; label: string }> = [
  { id: "comfortable", label: "Comfortable" },
  { id: "wide_spacing", label: "Wide Spacing" },
  { id: "focus_reading", label: "Focus Reading" },
  { id: "large_text", label: "Large Text" },
  { id: "low_distraction", label: "Low Visual Distraction" },
];

interface CustomizationToolbarProps {
  preferences: ReadingPreferences;
  scrollMode: ReaderScrollMode;
  paragraphSpacing: number;
  reduceDistractions: boolean;
  autoScrollEnabled: boolean;
  autoScrollSpeed: number;
  isSaving: boolean;
  onUpdate: (patch: ReadingPreferenceUpdate) => void;
  onUpdateBehavior: (patch: {
    scrollMode?: ReaderScrollMode;
    paragraphSpacing?: number;
    reduceDistractions?: boolean;
    autoScrollEnabled?: boolean;
    autoScrollSpeed?: number;
  }) => void;
  onApplyPreset: (presetId: ReaderPresetId) => void;
  onReset: () => void;
  onClose?: () => void;
}

export const CustomizationToolbar: React.FC<CustomizationToolbarProps> = ({
  preferences,
  scrollMode,
  paragraphSpacing,
  reduceDistractions,
  autoScrollEnabled,
  autoScrollSpeed,
  isSaving,
  onUpdate,
  onUpdateBehavior,
  onApplyPreset,
  onReset,
  onClose,
}) => {
  return (
    <aside
      aria-labelledby="customization-heading"
      className="bg-[#FFFDF9] border border-[#D4DFD9] rounded-2xl p-4 sm:p-5 shadow-sm space-y-5 max-h-[82vh] overflow-y-auto"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal
            className="w-4 h-4 text-[#719D91]"
            aria-hidden="true"
          />
          <h2
            id="customization-heading"
            className="text-base font-bold text-[#384553]"
          >
            Reading Settings
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {isSaving && (
            <span className="text-[11px] text-[#566675]" role="status">
              Saving...
            </span>
          )}
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#D4DFD9] bg-[#FFF8EE] hover:bg-[#DCECF7]/50 text-xs font-semibold text-[#384553]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
          {onClose && (
            <button
              type="button"
              aria-label="Close reading settings"
              onClick={onClose}
              className="rounded-lg p-1 text-[#566675] hover:bg-[#FFF8EE]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Presets */}
      <div className="space-y-2 border-t border-[#EAE2D5] pt-3.5">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#566675]">
          Presets
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {READING_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyPreset(preset.id)}
              className="rounded-xl border border-[#D4DFD9] bg-[#FFF8EE] px-2.5 py-1 text-xs font-semibold text-[#384553] hover:bg-[#DCECF7]/70"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Typography */}
      <div className="space-y-3 border-t border-[#EAE2D5] pt-3.5">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#566675]">
          Typography
        </h3>

        <div>
          <label
            htmlFor="pref-font-family"
            className="block text-xs font-medium text-[#384553] mb-1"
          >
            Font family
          </label>
          <select
            id="pref-font-family"
            value={preferences.preferred_font_family}
            onChange={(e) =>
              onUpdate({ preferred_font_family: e.target.value })
            }
            className="w-full px-3 py-1.5 rounded-xl border border-[#D4DFD9] bg-white text-xs text-[#384553]"
          >
            {FONT_OPTIONS.map((font) => (
              <option key={font} value={font}>
                {font}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1">
            <label htmlFor="pref-font-size" className="font-medium text-[#384553]">
              Font size
            </label>
            <span className="text-[#566675]">{preferences.font_size}px</span>
          </div>
          <input
            id="pref-font-size"
            type="range"
            min={12}
            max={48}
            step={1}
            value={preferences.font_size}
            onChange={(e) =>
              onUpdate({ font_size: Number(e.target.value) })
            }
            className="w-full accent-[#719D91]"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1">
            <label htmlFor="pref-line-spacing" className="font-medium text-[#384553]">
              Line height
            </label>
            <span className="text-[#566675]">{preferences.line_spacing.toFixed(1)}</span>
          </div>
          <input
            id="pref-line-spacing"
            type="range"
            min={1.0}
            max={3.0}
            step={0.1}
            value={preferences.line_spacing}
            onChange={(e) =>
              onUpdate({ line_spacing: Number(e.target.value) })
            }
            className="w-full accent-[#719D91]"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1">
            <label htmlFor="pref-letter-spacing" className="font-medium text-[#384553]">
              Letter spacing
            </label>
            <span className="text-[#566675]">{preferences.letter_spacing.toFixed(2)}em</span>
          </div>
          <input
            id="pref-letter-spacing"
            type="range"
            min={-0.05}
            max={0.5}
            step={0.01}
            value={preferences.letter_spacing}
            onChange={(e) =>
              onUpdate({ letter_spacing: Number(e.target.value) })
            }
            className="w-full accent-[#719D91]"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1">
            <label htmlFor="pref-word-spacing" className="font-medium text-[#384553]">
              Word spacing
            </label>
            <span className="text-[#566675]">{preferences.word_spacing.toFixed(2)}em</span>
          </div>
          <input
            id="pref-word-spacing"
            type="range"
            min={0.0}
            max={1.0}
            step={0.02}
            value={preferences.word_spacing}
            onChange={(e) =>
              onUpdate({ word_spacing: Number(e.target.value) })
            }
            className="w-full accent-[#719D91]"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1">
            <label htmlFor="pref-paragraph-spacing" className="font-medium text-[#384553]">
              Paragraph spacing
            </label>
            <span className="text-[#566675]">{paragraphSpacing.toFixed(2)}rem</span>
          </div>
          <input
            id="pref-paragraph-spacing"
            type="range"
            min={0.75}
            max={2.5}
            step={0.25}
            value={paragraphSpacing}
            onChange={(e) =>
              onUpdateBehavior({ paragraphSpacing: Number(e.target.value) })
            }
            className="w-full accent-[#719D91]"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1">
            <label htmlFor="pref-paragraph-width" className="font-medium text-[#384553]">
              Reading width
            </label>
            <span className="text-[#566675]">{preferences.paragraph_width}ch</span>
          </div>
          <input
            id="pref-paragraph-width"
            type="range"
            min={40}
            max={120}
            step={5}
            value={preferences.paragraph_width}
            onChange={(e) =>
              onUpdate({ paragraph_width: Number(e.target.value) })
            }
            className="w-full accent-[#719D91]"
          />
        </div>
      </div>

      {/* Reading Comfort */}
      <div className="space-y-3 border-t border-[#EAE2D5] pt-3.5">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#566675]">
            Reading Comfort
          </h3>
          <Link
            to="/settings/appearance?feature=reader"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#719D91] hover:underline"
          >
            <Palette className="w-3 h-3" aria-hidden="true" />
            <span>Studio</span>
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-1.5" aria-label="Reading surface and contrast">
          {SURFACE_PRESETS.map((surf) => {
            const active =
              preferences.background_color.toUpperCase() === surf.bg.toUpperCase();
            return (
              <button
                key={surf.label}
                type="button"
                onClick={() =>
                  onUpdate({ background_color: surf.bg, text_color: surf.text })
                }
                aria-pressed={active}
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold text-left ${
                  active
                    ? "border-[#719D91] ring-1 ring-[#719D91]"
                    : "border-[#D4DFD9]"
                }`}
                style={{ backgroundColor: surf.bg, color: surf.text }}
              >
                <span className="truncate">{surf.label}</span>
              </button>
            );
          })}
        </div>

        <label className="flex items-center justify-between text-xs font-medium text-[#384553] cursor-pointer">
          <span>Reading ruler</span>
          <input
            type="checkbox"
            checked={preferences.reading_ruler_enabled}
            onChange={(e) =>
              onUpdate({ reading_ruler_enabled: e.target.checked })
            }
            className="w-4 h-4 accent-[#719D91]"
          />
        </label>

        <div>
          <label
            htmlFor="pref-focus-mode"
            className="block text-xs font-medium text-[#384553] mb-1"
          >
            Focus guide
          </label>
          <select
            id="pref-focus-mode"
            value={preferences.reading_focus_mode}
            onChange={(e) =>
              onUpdate({
                reading_focus_mode: e.target.value as
                  | "none"
                  | "line"
                  | "paragraph",
              })
            }
            className="w-full px-3 py-1.5 rounded-xl border border-[#D4DFD9] bg-white text-xs text-[#384553]"
          >
            <option value="none">Off</option>
            <option value="line">Focus line</option>
            <option value="paragraph">Highlight current paragraph</option>
          </select>
        </div>

        <label className="flex items-center justify-between text-xs font-medium text-[#384553] cursor-pointer">
          <span>Keyword highlighting</span>
          <input
            type="checkbox"
            checked={preferences.keyword_highlighting_enabled}
            onChange={(e) =>
              onUpdate({ keyword_highlighting_enabled: e.target.checked })
            }
            className="w-4 h-4 accent-[#719D91]"
          />
        </label>

        <label className="flex items-center justify-between text-xs font-medium text-[#384553] cursor-pointer">
          <span>Reduce visual distractions</span>
          <input
            type="checkbox"
            checked={reduceDistractions}
            onChange={(e) =>
              onUpdateBehavior({ reduceDistractions: e.target.checked })
            }
            className="w-4 h-4 accent-[#719D91]"
          />
        </label>
      </div>

      {/* Reading Behaviour */}
      <div className="space-y-3 border-t border-[#EAE2D5] pt-3.5">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#566675]">
          Reading Behaviour
        </h3>

        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { id: "paginated", label: "Page by page" },
              { id: "continuous", label: "Continuous scroll" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={scrollMode === opt.id}
              onClick={() => onUpdateBehavior({ scrollMode: opt.id })}
              className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
                scrollMode === opt.id
                  ? "border-[#719D91] bg-[#719D91] text-white"
                  : "border-[#D4DFD9] bg-white text-[#384553] hover:bg-[#FFF8EE]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-4 gap-1">
          {(["left", "center", "right", "justify"] as const).map((align) => (
            <button
              key={align}
              type="button"
              onClick={() => onUpdate({ text_alignment: align })}
              aria-pressed={preferences.text_alignment === align}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold capitalize border ${
                preferences.text_alignment === align
                  ? "bg-[#719D91] text-white border-[#719D91]"
                  : "bg-white text-[#384553] border-[#D4DFD9]"
              }`}
            >
              {align}
            </button>
          ))}
        </div>

        <label className="flex items-center justify-between text-xs font-medium text-[#384553] cursor-pointer">
          <span>Auto-scroll reading canvas</span>
          <input
            type="checkbox"
            checked={autoScrollEnabled}
            onChange={(e) =>
              onUpdateBehavior({ autoScrollEnabled: e.target.checked })
            }
            className="w-4 h-4 accent-[#719D91]"
          />
        </label>

        {autoScrollEnabled && (
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="pref-autoscroll-speed" className="font-medium text-[#384553]">
                Auto-scroll speed
              </label>
              <span className="text-[#566675]">{autoScrollSpeed}x</span>
            </div>
            <input
              id="pref-autoscroll-speed"
              type="range"
              min={0.5}
              max={3.0}
              step={0.5}
              value={autoScrollSpeed}
              onChange={(e) =>
                onUpdateBehavior({ autoScrollSpeed: Number(e.target.value) })
              }
              className="w-full accent-[#719D91]"
            />
          </div>
        )}
      </div>
    </aside>
  );
};
