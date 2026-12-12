import { DEFAULT_WEB_APP_URL } from "@connect-shared/constants";
import type {
  ConnectPreferences,
  ConnectTheme,
  PageSourceContext,
} from "@connect-shared/types";
import type { CSSProperties } from "react";

export const THEME_STYLES: Record<
  ConnectTheme,
  { backgroundColor: string; color: string; borderColor: string }
> = {
  cream: {
    backgroundColor: "#FDF8EE",
    color: "#1F2937",
    borderColor: "#D9D2C5",
  },
  paper: {
    backgroundColor: "#FFFDF8",
    color: "#1F2937",
    borderColor: "#D9D2C5",
  },
  mint: {
    backgroundColor: "#EDF7F2",
    color: "#17342E",
    borderColor: "#B7D9CC",
  },
  high_contrast: {
    backgroundColor: "#111827",
    color: "#F9FAFB",
    borderColor: "#4B5563",
  },
};

export function buildReadingStyle(prefs: ConnectPreferences): CSSProperties {
  const palette = THEME_STYLES[prefs.theme] ?? THEME_STYLES.cream;
  return {
    fontFamily: `"${prefs.font_family}", Verdana, Arial, sans-serif`,
    fontSize: `${prefs.font_size}px`,
    lineHeight: prefs.line_spacing,
    letterSpacing: `${prefs.letter_spacing}em`,
    wordSpacing: `${prefs.word_spacing}em`,
    backgroundColor: palette.backgroundColor,
    color: palette.color,
  };
}

export async function openWebAppPath(
  path: string,
  baseUrl = DEFAULT_WEB_APP_URL
): Promise<void> {
  const normalizedBase = (baseUrl || DEFAULT_WEB_APP_URL).replace(/\/+$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const targetUrl = `${normalizedBase}${cleanPath}`;
  if (typeof chrome !== "undefined" && chrome.tabs?.create) {
    await chrome.tabs.create({ url: targetUrl });
    return;
  }
  window.open(targetUrl, "_blank", "noopener,noreferrer");
}

export function extractDomainFromUrl(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

export function buildSourceProvenanceSummary(source: PageSourceContext): string {
  const kind =
    source.mode === "full_page" ? "Extracted Webpage" : "Selected Text";
  return `${kind} · ${source.domain || source.url}`;
}
