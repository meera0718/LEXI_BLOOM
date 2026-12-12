import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Palette, RotateCcw, Save } from "lucide-react";
import { useAppearance } from "@frontend/contexts/AppearanceContext";
import {
  AVAILABLE_FONTS,
  BACKGROUND_PRESETS,
  DEFAULT_TYPOGRAPHY,
  FEATURE_LABELS,
  getAccessibleTextRecommendation,
  getContrastRatio,
  isValidHex,
  type AppearancePreference,
  type FeatureKey,
  type ThemeColors,
} from "@frontend/themes/presets";

const COLOR_FIELDS: Array<{ key: keyof ThemeColors; label: string }> = [
  { key: "app_background", label: "Application Background" },
  { key: "reading_surface_background", label: "Reading Surface Background" },
  { key: "text_color", label: "Main Text Colour" },
  { key: "heading_color", label: "Heading Colour" },
  { key: "link_color", label: "Link Colour" },
  { key: "card_background", label: "Card Background" },
  { key: "sidebar_background", label: "Sidebar Background" },
  { key: "border_color", label: "Border Colour" },
  { key: "highlight_color", label: "Highlight Colour" },
];

const FEATURE_KEYS = Object.keys(FEATURE_LABELS) as FeatureKey[];

export const AppearanceStudioPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { appearance, previewUpdate, saveAppearance, resetAllAppearance, isSaving } =
    useAppearance();

  const paramFeature = searchParams.get("feature") as FeatureKey | null;
  const [scope, setScope] = useState<"global" | FeatureKey>(
    paramFeature && FEATURE_KEYS.includes(paramFeature) ? paramFeature : "global"
  );
  const [draft, setDraft] = useState<AppearancePreference>(appearance);
  const [customThemeName, setCustomThemeName] = useState("");
  const [hexDrafts, setHexDrafts] = useState<Partial<Record<keyof ThemeColors, string>>>({});
  const [hexError, setHexError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setDraft(appearance);
  }, [appearance]);

  useEffect(() => {
    if (paramFeature && FEATURE_KEYS.includes(paramFeature)) {
      setScope(paramFeature);
    }
  }, [paramFeature]);

  const activeFeatureOverride =
    scope !== "global" ? draft.feature_overrides?.[scope] : undefined;

  const activeColors: ThemeColors = useMemo(() => {
    if (scope === "global") return draft.global_colors;
    return activeFeatureOverride?.enabled
      ? activeFeatureOverride.colors
      : draft.global_colors;
  }, [activeFeatureOverride, draft.global_colors, scope]);

  const commitDraft = (next: AppearancePreference) => {
    setDraft(next);
    previewUpdate(next);
    setStatusMessage(null);
  };

  const updateActiveColors = (
    updater: (prev: ThemeColors) => ThemeColors,
    presetId?: string
  ) => {
    if (scope === "global") {
      commitDraft({
        ...draft,
        active_preset: presetId ?? "custom",
        global_colors: updater(draft.global_colors),
      });
    } else {
      const existing = draft.feature_overrides?.[scope];
      const baseColors = existing?.colors ?? draft.global_colors;
      commitDraft({
        ...draft,
        feature_overrides: {
          ...draft.feature_overrides,
          [scope]: {
            enabled: true,
            preset_id: presetId ?? existing?.preset_id ?? "custom",
            colors: updater(baseColors),
          },
        },
      });
    }
    setHexDrafts({});
    setHexError(null);
  };

  const handleApplyPreset = (presetId: string, colors: ThemeColors) => {
    updateActiveColors(() => ({ ...colors }), presetId);
  };

  const handleHexInput = (field: keyof ThemeColors, raw: string) => {
    setHexDrafts((prev) => ({ ...prev, [field]: raw }));
    const cleaned = raw.trim();
    if (!isValidHex(cleaned)) {
      setHexError(`Enter a valid 6-digit HEX code (e.g. #FDF8EE) for ${field.replace(/_/g, " ")}.`);
      return;
    }
    setHexError(null);
    updateActiveColors((prev) => ({ ...prev, [field]: cleaned.toUpperCase() }));
  };

  const handleSaveCustomTheme = () => {
    const name = customThemeName.trim() || `Custom Theme ${(draft.custom_themes?.length ?? 0) + 1}`;
    const newTheme = {
      id: `custom-${Date.now()}`,
      name,
      colors: { ...activeColors },
    };
    commitDraft({
      ...draft,
      custom_themes: [...(draft.custom_themes || []).slice(-9), newTheme],
    });
    setCustomThemeName("");
    setStatusMessage(`Added "${name}" to your custom themes. Click Save Changes to persist.`);
  };

  const handleToggleUseGlobal = () => {
    if (scope === "global") return;
    const nextOverrides = { ...(draft.feature_overrides || {}) };
    delete nextOverrides[scope];
    commitDraft({ ...draft, feature_overrides: nextOverrides });
  };

  const handlePersist = async () => {
    if (hexError) {
      setErrorMessage("Fix invalid HEX colour input before saving.");
      return;
    }
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await saveAppearance(draft);
      setStatusMessage("Appearance & reading comfort settings saved to your account.");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not save appearance preferences."
      );
    }
  };

  const handleResetAll = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await resetAllAppearance();
      setHexDrafts({});
      setHexError(null);
      setStatusMessage("Reset all colours and typography back to Warm Cream defaults.");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not reset appearance settings."
      );
    }
  };

  const contrastRatio = getContrastRatio(
    activeColors.text_color,
    activeColors.reading_surface_background
  );
  const lowContrast = contrastRatio < 4.5;
  const recommendedText = getAccessibleTextRecommendation(
    activeColors.reading_surface_background
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold flex items-center gap-2"
            style={{ color: activeColors.heading_color }}
          >
            <Palette className="w-6 h-6" aria-hidden="true" />
            BLOOM APPEARANCE STUDIO
          </h1>
          <p className="text-sm opacity-80 mt-1">
            Choose comfortable background colours, customize reading typography, check contrast, and override individual workspaces.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handleResetAll()}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold"
            style={{ borderColor: activeColors.border_color }}
          >
            <RotateCcw className="w-4 h-4" />
            Reset All
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handlePersist()}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            style={{ backgroundColor: activeColors.heading_color }}
          >
            <Save className="w-4 h-4" />
            {isSaving ? "Saving..." : "Save Appearance Preferences"}
          </button>
        </div>
      </header>

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-teal-400 bg-teal-50 p-3 text-sm text-teal-950 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {(errorMessage || hexError) && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900"
        >
          {hexError || errorMessage}
        </div>
      )}

      {/* Scope Switcher: Global vs Feature-specific */}
      <section
        className="bloom-themed-card rounded-2xl border p-4 space-y-3"
        style={{
          backgroundColor: draft.global_colors.card_background,
          borderColor: draft.global_colors.border_color,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wide opacity-80">
            1. Editing Scope
          </h2>
          {scope !== "global" && (
            <div className="flex items-center gap-2">
              {activeFeatureOverride?.enabled ? (
                <button
                  type="button"
                  onClick={handleToggleUseGlobal}
                  className="rounded-lg border px-3 py-1 text-xs font-semibold"
                  style={{ borderColor: draft.global_colors.border_color }}
                >
                  Use Global Theme / Reset {FEATURE_LABELS[scope]}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => updateActiveColors((c) => ({ ...c }), "custom")}
                  className="rounded-lg border px-3 py-1 text-xs font-semibold"
                  style={{ borderColor: draft.global_colors.border_color }}
                >
                  Customize {FEATURE_LABELS[scope]} Independently
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setScope("global")}
            className="rounded-xl px-3 py-1.5 text-xs font-semibold border"
            style={
              scope === "global"
                ? { backgroundColor: activeColors.heading_color, color: "#FFFFFF", borderColor: activeColors.heading_color }
                : { borderColor: draft.global_colors.border_color }
            }
          >
            Global Theme
          </button>
          {FEATURE_KEYS.map((fKey) => {
            const hasCustom = Boolean(draft.feature_overrides?.[fKey]?.enabled);
            return (
              <button
                key={fKey}
                type="button"
                onClick={() => setScope(fKey)}
                className="rounded-xl px-3 py-1.5 text-xs font-semibold border"
                style={
                  scope === fKey
                    ? { backgroundColor: activeColors.heading_color, color: "#FFFFFF", borderColor: activeColors.heading_color }
                    : { borderColor: draft.global_colors.border_color }
                }
              >
                {FEATURE_LABELS[fKey]}
                {hasCustom ? " •" : ""}
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left/Middle: Presets + Independent Colour Controls + Typography */}
        <div className="xl:col-span-2 space-y-6">
          {/* 16 Background Presets */}
          <section
            className="bloom-themed-card rounded-2xl border p-5 space-y-3"
            style={{
              backgroundColor: draft.global_colors.card_background,
              borderColor: draft.global_colors.border_color,
            }}
          >
            <h2 className="text-base font-bold">
              2. Background Colour Presets (16 Comfortable Tints)
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {BACKGROUND_PRESETS.map((preset) => {
                const isSelected =
                  scope === "global"
                    ? draft.active_preset === preset.id
                    : activeFeatureOverride?.preset_id === preset.id &&
                      activeFeatureOverride?.enabled;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset.id, preset.colors)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      isSelected ? "ring-2 ring-offset-1 ring-teal-600" : ""
                    }`}
                    style={{
                      backgroundColor: preset.colors.app_background,
                      color: preset.colors.text_color,
                      borderColor: preset.colors.border_color,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-bold">{preset.name}</span>
                      <span
                        className="h-4 w-4 rounded-full border shrink-0"
                        style={{
                          backgroundColor: preset.colors.heading_color,
                          borderColor: preset.colors.border_color,
                        }}
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-[11px] opacity-80 leading-snug">
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Independent Colour Picker + Custom Themes */}
          <section
            className="bloom-themed-card rounded-2xl border p-5 space-y-4"
            style={{
              backgroundColor: draft.global_colors.card_background,
              borderColor: draft.global_colors.border_color,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">
                3. Custom Colour Picker & Individual Surface Controls
              </h2>
              <span className="text-xs font-semibold">
                Text / Reading Surface Contrast: {contrastRatio}:1
              </span>
            </div>

            {lowContrast && (
              <div
                role="alert"
                className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Low contrast ({contrastRatio}:1, below WCAG AA 4.5:1). Reading may cause eye strain.
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateActiveColors((prev) => ({
                      ...prev,
                      text_color: recommendedText,
                    }))
                  }
                  className="rounded-lg bg-amber-900 px-3 py-1 font-semibold text-white"
                >
                  Apply Accessible Text Colour ({recommendedText})
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {COLOR_FIELDS.map((field) => {
                const currentHex = activeColors[field.key];
                const shownHex = hexDrafts[field.key] ?? currentHex;
                return (
                  <div
                    key={field.key}
                    className="rounded-xl border p-2.5 space-y-1.5"
                    style={{ borderColor: draft.global_colors.border_color }}
                  >
                    <label
                      htmlFor={`hex-${field.key}`}
                      className="block text-xs font-semibold"
                    >
                      {field.label}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        aria-label={`${field.label} picker`}
                        value={isValidHex(currentHex) ? currentHex : "#FFFFFF"}
                        onChange={(e) => handleHexInput(field.key, e.target.value)}
                        className="h-8 w-10 rounded cursor-pointer border-0 bg-transparent p-0"
                      />
                      <input
                        id={`hex-${field.key}`}
                        type="text"
                        value={shownHex}
                        onChange={(e) => handleHexInput(field.key, e.target.value)}
                        maxLength={7}
                        className="w-full rounded-lg border bg-white px-2.5 py-1 text-xs font-mono text-gray-900"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Save Custom Named Theme */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t" style={{ borderColor: draft.global_colors.border_color }}>
              <input
                type="text"
                value={customThemeName}
                onChange={(e) => setCustomThemeName(e.target.value)}
                placeholder="Name your custom theme..."
                aria-label="Custom theme name"
                className="rounded-xl border bg-white px-3 py-1.5 text-sm text-gray-900 flex-1 min-w-[180px]"
              />
              <button
                type="button"
                onClick={handleSaveCustomTheme}
                className="rounded-xl border px-3.5 py-1.5 text-xs font-semibold"
                style={{ borderColor: draft.global_colors.border_color }}
              >
                Save as Custom Theme
              </button>
            </div>

            {draft.custom_themes && draft.custom_themes.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {draft.custom_themes.map((ct) => (
                  <button
                    key={ct.id}
                    type="button"
                    onClick={() => handleApplyPreset(ct.id, ct.colors)}
                    className="rounded-xl border px-3 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor: ct.colors.app_background,
                      color: ct.colors.text_color,
                      borderColor: ct.colors.border_color,
                    }}
                  >
                    {ct.name}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Reading Comfort & Typography Settings */}
          <section
            className="bloom-themed-card rounded-2xl border p-5 space-y-4"
            style={{
              backgroundColor: draft.global_colors.card_background,
              borderColor: draft.global_colors.border_color,
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">4. Typography & Reading Comfort</h2>
              <button
                type="button"
                onClick={() =>
                  commitDraft({ ...draft, typography: DEFAULT_TYPOGRAPHY })
                }
                className="text-xs font-semibold underline"
              >
                Reset Typography
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label htmlFor="studio-font" className="block text-xs font-semibold mb-1">
                  Font Family
                </label>
                <select
                  id="studio-font"
                  value={draft.typography.font_family}
                  onChange={(e) =>
                    commitDraft({
                      ...draft,
                      typography: { ...draft.typography, font_family: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border bg-white px-3 py-1.5 text-sm text-gray-900"
                >
                  {AVAILABLE_FONTS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="studio-size" className="block text-xs font-semibold mb-1">
                  Font Size ({draft.typography.font_size}px)
                </label>
                <input
                  id="studio-size"
                  type="range"
                  min={12}
                  max={32}
                  value={draft.typography.font_size}
                  onChange={(e) =>
                    commitDraft({
                      ...draft,
                      typography: { ...draft.typography, font_size: Number(e.target.value) },
                    })
                  }
                  className="w-full"
                />
              </div>

              <div>
                <label htmlFor="studio-weight" className="block text-xs font-semibold mb-1">
                  Font Weight ({draft.typography.font_weight})
                </label>
                <select
                  id="studio-weight"
                  value={draft.typography.font_weight}
                  onChange={(e) =>
                    commitDraft({
                      ...draft,
                      typography: { ...draft.typography, font_weight: Number(e.target.value) },
                    })
                  }
                  className="w-full rounded-xl border bg-white px-3 py-1.5 text-sm text-gray-900"
                >
                  <option value={400}>Regular (400)</option>
                  <option value={500}>Medium (500)</option>
                  <option value={600}>Semi-Bold (600)</option>
                  <option value={700}>Bold (700)</option>
                </select>
              </div>

              <div>
                <label htmlFor="studio-line" className="block text-xs font-semibold mb-1">
                  Line Spacing ({draft.typography.line_spacing.toFixed(1)})
                </label>
                <input
                  id="studio-line"
                  type="range"
                  min={1.2}
                  max={2.6}
                  step={0.1}
                  value={draft.typography.line_spacing}
                  onChange={(e) =>
                    commitDraft({
                      ...draft,
                      typography: { ...draft.typography, line_spacing: Number(e.target.value) },
                    })
                  }
                  className="w-full"
                />
              </div>

              <div>
                <label htmlFor="studio-letter" className="block text-xs font-semibold mb-1">
                  Letter Spacing ({draft.typography.letter_spacing.toFixed(2)}em)
                </label>
                <input
                  id="studio-letter"
                  type="range"
                  min={0}
                  max={0.25}
                  step={0.01}
                  value={draft.typography.letter_spacing}
                  onChange={(e) =>
                    commitDraft({
                      ...draft,
                      typography: { ...draft.typography, letter_spacing: Number(e.target.value) },
                    })
                  }
                  className="w-full"
                />
              </div>

              <div>
                <label htmlFor="studio-word" className="block text-xs font-semibold mb-1">
                  Word Spacing ({draft.typography.word_spacing.toFixed(2)}em)
                </label>
                <input
                  id="studio-word"
                  type="range"
                  min={0}
                  max={0.6}
                  step={0.02}
                  value={draft.typography.word_spacing}
                  onChange={(e) =>
                    commitDraft({
                      ...draft,
                      typography: { ...draft.typography, word_spacing: Number(e.target.value) },
                    })
                  }
                  className="w-full"
                />
              </div>

              <div>
                <label htmlFor="studio-para" className="block text-xs font-semibold mb-1">
                  Paragraph Spacing ({draft.typography.paragraph_spacing.toFixed(1)}em)
                </label>
                <input
                  id="studio-para"
                  type="range"
                  min={0.4}
                  max={2.5}
                  step={0.1}
                  value={draft.typography.paragraph_spacing}
                  onChange={(e) =>
                    commitDraft({
                      ...draft,
                      typography: {
                        ...draft.typography,
                        paragraph_spacing: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full"
                />
              </div>

              <div>
                <label htmlFor="studio-width" className="block text-xs font-semibold mb-1">
                  Reading Width ({draft.typography.reading_width}ch)
                </label>
                <input
                  id="studio-width"
                  type="range"
                  min={45}
                  max={110}
                  step={1}
                  value={draft.typography.reading_width}
                  onChange={(e) =>
                    commitDraft({
                      ...draft,
                      typography: { ...draft.typography, reading_width: Number(e.target.value) },
                    })
                  }
                  className="w-full"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-2 text-sm">
              {[
                { key: "reading_ruler", label: "Reading Ruler Guide" },
                { key: "focus_mode", label: "Focus Mode" },
                { key: "reduced_motion", label: "Reduced Motion" },
                { key: "high_contrast", label: "High Contrast Emphasis" },
              ].map((toggle) => {
                const k = toggle.key as
                  | "reading_ruler"
                  | "focus_mode"
                  | "reduced_motion"
                  | "high_contrast";
                return (
                  <label key={k} className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.typography[k])}
                      onChange={(e) =>
                        commitDraft({
                          ...draft,
                          typography: { ...draft.typography, [k]: e.target.checked },
                        })
                      }
                    />
                    {toggle.label}
                  </label>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Live Preview */}
        <aside className="space-y-4">
          <section
            aria-label="Live Appearance Preview"
            className="rounded-2xl border p-5 space-y-4 sticky top-24"
            style={{
              backgroundColor: activeColors.app_background,
              color: activeColors.text_color,
              borderColor: activeColors.border_color,
              fontFamily: `"${draft.typography.font_family}", Verdana, Arial, sans-serif`,
              fontSize: `${draft.typography.font_size}px`,
              fontWeight: draft.typography.font_weight,
              lineHeight: draft.typography.line_spacing,
              letterSpacing: `${draft.typography.letter_spacing}em`,
              wordSpacing: `${draft.typography.word_spacing}em`,
            }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider opacity-75">
                Live Preview ({scope === "global" ? "Global" : FEATURE_LABELS[scope]})
              </span>
            </div>

            {/* Simulated Header + Sidebar Preview */}
            <div
              className="rounded-xl border overflow-hidden"
              style={{ borderColor: activeColors.border_color }}
            >
              <div
                className="px-3 py-2 border-b flex items-center justify-between text-[11px] font-bold"
                style={{
                  backgroundColor: activeColors.card_background,
                  borderColor: activeColors.border_color,
                  color: activeColors.heading_color,
                }}
              >
                <span>Header: LEXI BLOOM</span>
                <span>Profile</span>
              </div>
              <div className="grid grid-cols-12">
                <div
                  className="col-span-4 p-2.5 border-r space-y-1 text-[10px]"
                  style={{
                    backgroundColor: activeColors.sidebar_background,
                    borderColor: activeColors.border_color,
                  }}
                >
                  <div
                    className="rounded px-2 py-1 font-semibold text-white"
                    style={{ backgroundColor: activeColors.heading_color }}
                  >
                    Sidebar Active
                  </div>
                  <div className="px-2 py-0.5 opacity-80">Reader</div>
                  <div className="px-2 py-0.5 opacity-80">Simplify</div>
                </div>
                <div className="col-span-8 p-2.5 space-y-2 text-[11px]">
                  <input
                    type="text"
                    readOnly
                    aria-label="Preview input"
                    value="Sample input field"
                    className="w-full rounded border px-2 py-1 text-[11px]"
                    style={{
                      backgroundColor: activeColors.reading_surface_background,
                      borderColor: activeColors.border_color,
                      color: activeColors.text_color,
                    }}
                  />
                </div>
              </div>
            </div>

            <div
              className="rounded-xl border p-4 space-y-3"
              style={{
                backgroundColor: activeColors.reading_surface_background,
                borderColor: activeColors.border_color,
              }}
            >
              <h3
                className="text-lg font-bold"
                style={{ color: activeColors.heading_color }}
              >
                Sample Reading Heading
              </h3>
              <p style={{ marginBottom: `${draft.typography.paragraph_spacing}em` }}>
                Green plants absorb energy from sunlight inside leaves.{" "}
                <mark
                  className="rounded px-1"
                  style={{
                    backgroundColor: activeColors.highlight_color,
                    color: activeColors.text_color,
                  }}
                >
                  Highlighted key sentence stands out clearly.
                </mark>
              </p>
              <p>
                Explore{" "}
                <a
                  href="#preview-link"
                  onClick={(e) => e.preventDefault()}
                  className="underline font-semibold"
                  style={{ color: activeColors.link_color }}
                >
                  contextual vocabulary links
                </a>{" "}
                without harsh glare or crowding.
              </p>
            </div>

            <div
              className="rounded-xl border p-3.5 flex items-center justify-between gap-2"
              style={{
                backgroundColor: activeColors.card_background,
                borderColor: activeColors.border_color,
              }}
            >
              <span className="text-xs font-semibold">Sample Workspace Card</span>
              <button
                type="button"
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                style={{ backgroundColor: activeColors.heading_color }}
              >
                Sample Action
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};
