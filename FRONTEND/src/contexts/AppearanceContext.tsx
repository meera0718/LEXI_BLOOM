import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { apiFetch } from "@frontend/api/client";
import { useAuth } from "@frontend/authentication/AuthContext";
import {
  DEFAULT_APPEARANCE_PREF,
  type AppearancePreference,
  type DashboardLayoutConfig,
  type DashboardLayoutsMap,
  type FeatureKey,
  type ThemeColors,
} from "@frontend/themes/presets";
import {
  resolveDashboardLayout,
  type DashboardId,
} from "@frontend/themes/dashboardLayouts";

const APPEARANCE_CACHE_KEY = "lexi_bloom_appearance_cache";
const DASHBOARD_LAYOUTS_CACHE_KEY = "lexi_bloom_dashboard_layouts_cache";

interface AppearanceContextValue {
  appearance: AppearancePreference;
  dashboardLayouts: DashboardLayoutsMap;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  previewUpdate: (next: AppearancePreference) => void;
  saveAppearance: (next: AppearancePreference) => Promise<void>;
  resetAllAppearance: () => Promise<void>;
  saveDashboardLayouts: (next: DashboardLayoutsMap) => Promise<void>;
  resetDashboardLayouts: (dashboardId?: DashboardId) => Promise<void>;
  resolveFeatureColors: (feature?: FeatureKey) => ThemeColors;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

function applyCssVars(
  colors: ThemeColors,
  typography: AppearancePreference["typography"]
): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--bloom-app-bg", colors.app_background);
  root.style.setProperty("--bloom-surface-bg", colors.reading_surface_background);
  root.style.setProperty("--bloom-text", colors.text_color);
  root.style.setProperty("--bloom-heading", colors.heading_color);
  root.style.setProperty("--bloom-link", colors.link_color);
  root.style.setProperty("--bloom-card-bg", colors.card_background);
  root.style.setProperty("--bloom-sidebar-bg", colors.sidebar_background);
  root.style.setProperty("--bloom-border", colors.border_color);
  root.style.setProperty("--bloom-highlight", colors.highlight_color);

  root.style.setProperty(
    "--bloom-font-family",
    `"${typography.font_family}", Verdana, Arial, sans-serif`
  );
  root.style.setProperty("--bloom-font-size", `${typography.font_size}px`);
  root.style.setProperty("--bloom-font-weight", String(typography.font_weight));
  root.style.setProperty("--bloom-line-height", String(typography.line_spacing));
  root.style.setProperty("--bloom-letter-spacing", `${typography.letter_spacing}em`);
  root.style.setProperty("--bloom-word-spacing", `${typography.word_spacing}em`);
  root.style.setProperty("--bloom-paragraph-spacing", `${typography.paragraph_spacing}em`);
  root.style.setProperty("--bloom-reading-width", `${typography.reading_width}ch`);
  root.dataset.reducedMotion = typography.reduced_motion ? "true" : "false";
}

function readCachedAppearance(): AppearancePreference {
  try {
    const raw = window.localStorage.getItem(APPEARANCE_CACHE_KEY);
    if (!raw) return DEFAULT_APPEARANCE_PREF;
    return { ...DEFAULT_APPEARANCE_PREF, ...(JSON.parse(raw) as AppearancePreference) };
  } catch {
    return DEFAULT_APPEARANCE_PREF;
  }
}

function readCachedDashboardLayouts(): DashboardLayoutsMap {
  try {
    const raw = window.localStorage.getItem(DASHBOARD_LAYOUTS_CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as DashboardLayoutsMap;
  } catch {
    return {};
  }
}

export const AppearanceProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { isAuthenticated } = useAuth();
  const [appearance, setAppearance] = useState<AppearancePreference>(() =>
    readCachedAppearance()
  );
  const [dashboardLayouts, setDashboardLayouts] = useState<DashboardLayoutsMap>(
    () => readCachedDashboardLayouts()
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    applyCssVars(appearance.global_colors, appearance.typography);
    try {
      window.localStorage.setItem(APPEARANCE_CACHE_KEY, JSON.stringify(appearance));
    } catch {
      // Ignore storage failures safely
    }
  }, [appearance]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        DASHBOARD_LAYOUTS_CACHE_KEY,
        JSON.stringify(dashboardLayouts)
      );
    } catch {
      // Ignore storage failures safely
    }
  }, [dashboardLayouts]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    setIsLoading(true);
    apiFetch<AppearancePreference>("/preferences/appearance")
      .then((serverPref) => {
        if (active) {
          setAppearance(serverPref);
          if (serverPref.dashboard_layouts) {
            setDashboardLayouts(serverPref.dashboard_layouts);
          }
          setError(null);
        }
      })
      .catch(() => {
        // Non-blocking: fall back to cached preference if endpoint is mocked or unavailable
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const previewUpdate = useCallback((next: AppearancePreference) => {
    setAppearance(next);
  }, []);

  const saveAppearance = useCallback(async (next: AppearancePreference) => {
    setIsSaving(true);
    setError(null);
    setAppearance(next);
    try {
      const saved = await apiFetch<AppearancePreference>("/preferences/appearance", {
        method: "PUT",
        body: JSON.stringify({
          active_preset: next.active_preset,
          global_colors: next.global_colors,
          feature_overrides: next.feature_overrides,
          custom_themes: next.custom_themes,
          typography: next.typography,
        }),
      });
      setAppearance(saved);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to persist appearance preferences."
      );
      throw err;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const resetAllAppearance = useCallback(async () => {
    setIsSaving(true);
    setError(null);
    try {
      const reset = await apiFetch<AppearancePreference>(
        "/preferences/appearance/reset",
        { method: "POST" }
      );
      setAppearance(reset);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reset appearance preferences."
      );
      throw err;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const saveDashboardLayouts = useCallback(async (next: DashboardLayoutsMap) => {
    setIsSaving(true);
    setError(null);
    setDashboardLayouts(next);
    try {
      const saved = await apiFetch<DashboardLayoutsMap>("/preferences/dashboards", {
        method: "PUT",
        body: JSON.stringify({ dashboard_layouts: next }),
      });
      setDashboardLayouts(saved);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to persist dashboard customisations."
      );
      throw err;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const resetDashboardLayouts = useCallback(async (dashboardId?: DashboardId) => {
    setIsSaving(true);
    setError(null);
    try {
      const url = dashboardId
        ? `/preferences/dashboards/reset?dashboard_id=${encodeURIComponent(dashboardId)}`
        : "/preferences/dashboards/reset";
      const updated = await apiFetch<DashboardLayoutsMap>(url, { method: "POST" });
      setDashboardLayouts(updated);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reset dashboard layout."
      );
      throw err;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const resolveFeatureColors = useCallback(
    (feature?: FeatureKey): ThemeColors => {
      if (!feature) return appearance.global_colors;
      const override = appearance.feature_overrides?.[feature];
      if (override?.enabled) {
        return override.colors;
      }
      return appearance.global_colors;
    },
    [appearance]
  );

  const value = useMemo<AppearanceContextValue>(
    () => ({
      appearance,
      dashboardLayouts,
      isLoading,
      isSaving,
      error,
      previewUpdate,
      saveAppearance,
      resetAllAppearance,
      saveDashboardLayouts,
      resetDashboardLayouts,
      resolveFeatureColors,
    }),
    [
      appearance,
      dashboardLayouts,
      error,
      isLoading,
      isSaving,
      previewUpdate,
      resetAllAppearance,
      resetDashboardLayouts,
      resolveFeatureColors,
      saveAppearance,
      saveDashboardLayouts,
    ]
  );

  return (
    <AppearanceContext.Provider value={value}>
      {children}
    </AppearanceContext.Provider>
  );
};

export function useAppearance(): AppearanceContextValue {
  const ctx = useContext(AppearanceContext);
  if (!ctx) {
    throw new Error("useAppearance must be used inside AppearanceProvider.");
  }
  return ctx;
}

export function useDashboardLayout(dashboardId: DashboardId): {
  layoutMode: DashboardLayoutConfig["layout_mode"];
  orderedSectionIds: string[];
  hiddenSectionIds: string[];
  isVisible: (sectionId: string) => boolean;
} {
  const ctx = useContext(AppearanceContext);
  const resolved = useMemo(
    () => resolveDashboardLayout(ctx?.dashboardLayouts, dashboardId),
    [ctx?.dashboardLayouts, dashboardId]
  );
  const isVisible = useCallback(
    (sectionId: string) => !resolved.hiddenSectionIds.includes(sectionId),
    [resolved.hiddenSectionIds]
  );
  return { ...resolved, isVisible };
}
