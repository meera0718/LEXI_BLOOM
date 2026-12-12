export type FeatureKey =
  | "reader"
  | "simplify"
  | "voice"
  | "visual"
  | "quiz"
  | "words"
  | "notes"
  | "lens"
  | "connect";

export interface ThemeColors {
  app_background: string;
  reading_surface_background: string;
  text_color: string;
  heading_color: string;
  link_color: string;
  card_background: string;
  sidebar_background: string;
  border_color: string;
  highlight_color: string;
}

export interface FeatureThemeOverride {
  enabled: boolean;
  preset_id?: string | null;
  colors: ThemeColors;
}

export interface CustomSavedTheme {
  id: string;
  name: string;
  colors: ThemeColors;
}

export interface TypographySettings {
  font_family: string;
  font_size: number;
  font_weight: number;
  line_spacing: number;
  letter_spacing: number;
  word_spacing: number;
  paragraph_spacing: number;
  reading_width: number;
  reading_ruler: boolean;
  focus_mode: boolean;
  reduced_motion: boolean;
  high_contrast: boolean;
}

export interface DashboardLayoutConfig {
  layout_mode: "spacious" | "balanced" | "compact";
  section_order: string[];
  hidden_sections: string[];
}

export type DashboardLayoutsMap = Record<string, DashboardLayoutConfig>;

export interface AppearancePreference {
  id?: string;
  user_id?: string;
  active_preset: string;
  global_colors: ThemeColors;
  feature_overrides: Partial<Record<FeatureKey, FeatureThemeOverride>>;
  custom_themes: CustomSavedTheme[];
  typography: TypographySettings;
  dashboard_layouts?: DashboardLayoutsMap;
  updated_at?: string;
}

export interface BackgroundPreset {
  id: string;
  name: string;
  description: string;
  colors: ThemeColors;
}

export const AVAILABLE_FONTS: Array<{
  value: string;
  label: string;
  note: string;
}> = [
  {
    value: "Verdana",
    label: "Verdana",
    note: "Wide letterforms installed natively across desktop systems",
  },
  {
    value: "Arial",
    label: "Arial / Sans",
    note: "Clean sans-serif installed on all browsers",
  },
  {
    value: "Tahoma",
    label: "Tahoma",
    note: "Clear distinct counters for d/b and p/q recognition",
  },
  {
    value: "Trebuchet MS",
    label: "Trebuchet MS",
    note: "Humanist open-aperture system sans-serif",
  },
  {
    value: "Georgia",
    label: "Georgia Serif",
    note: "Readable serif with open letter spacing",
  },
  {
    value: "Atkinson Hyperlegible",
    label: "Atkinson Hyperlegible (system fallback Verdana)",
    note: "Uses Atkinson Hyperlegible if installed/loaded, otherwise Verdana",
  },
];

export const DEFAULT_TYPOGRAPHY: TypographySettings = {
  font_family: "Verdana",
  font_size: 17,
  font_weight: 400,
  line_spacing: 1.6,
  letter_spacing: 0.03,
  word_spacing: 0.08,
  paragraph_spacing: 1.0,
  reading_width: 72,
  reading_ruler: false,
  focus_mode: false,
  reduced_motion: false,
  high_contrast: false,
};

export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  {
    id: "pastel_bloom",
    name: "Pastel Bloom",
    description: "Coordinated warm cream, pale lavender, soft sky blue, sage, and muted teal.",
    colors: {
      app_background: "#FFF8EE",
      reading_surface_background: "#FFFDF9",
      text_color: "#384553",
      heading_color: "#3D6A60",
      link_color: "#4F7D72",
      card_background: "#FFFDF9",
      sidebar_background: "#EAE2F5",
      border_color: "#D4DFD9",
      highlight_color: "#DCECF7",
    },
  },
  {
    id: "pure_white",
    name: "Pure White",
    description: "Crisp white workspace with high ink contrast.",
    colors: {
      app_background: "#FFFFFF",
      reading_surface_background: "#FFFFFF",
      text_color: "#111827",
      heading_color: "#0F4C4C",
      link_color: "#1D6F6E",
      card_background: "#FAFAFA",
      sidebar_background: "#F3F4F6",
      border_color: "#D1D5DB",
      highlight_color: "#FEF08A",
    },
  },
  {
    id: "warm_white",
    name: "Warm White",
    description: "Softened white reducing screen glare.",
    colors: {
      app_background: "#FAF8F5",
      reading_surface_background: "#FFFDF9",
      text_color: "#1F2937",
      heading_color: "#145352",
      link_color: "#1D6F6E",
      card_background: "#FFFFFF",
      sidebar_background: "#F3EFE9",
      border_color: "#DFD9CE",
      highlight_color: "#FDE68A",
    },
  },
  {
    id: "cream",
    name: "Cream",
    description: "Classic dyslexia-friendly warm cream paper.",
    colors: {
      app_background: "#FDF8EE",
      reading_surface_background: "#FFFDF8",
      text_color: "#1F2937",
      heading_color: "#145352",
      link_color: "#1D6F6E",
      card_background: "#FFFDF8",
      sidebar_background: "#F3ECE0",
      border_color: "#D9D2C5",
      highlight_color: "#FEF08A",
    },
  },
  {
    id: "ivory",
    name: "Ivory",
    description: "Gentle parchment tint for longer study.",
    colors: {
      app_background: "#FBF7EA",
      reading_surface_background: "#FFFDF4",
      text_color: "#22252A",
      heading_color: "#3F4E22",
      link_color: "#1D6F6E",
      card_background: "#FFFDF7",
      sidebar_background: "#F2ECD8",
      border_color: "#D8D0BA",
      highlight_color: "#FDE047",
    },
  },
  {
    id: "soft_yellow",
    name: "Soft Yellow",
    description: "Warm buttercream tint easing visual stress.",
    colors: {
      app_background: "#FEF9E3",
      reading_surface_background: "#FFFDF0",
      text_color: "#1F2937",
      heading_color: "#78350F",
      link_color: "#0F5E5D",
      card_background: "#FFFDF4",
      sidebar_background: "#F9F0CB",
      border_color: "#E4D7A7",
      highlight_color: "#BAE6FD",
    },
  },
  {
    id: "pale_peach",
    name: "Pale Peach",
    description: "Gentle apricot warmth for calm focus.",
    colors: {
      app_background: "#FFF2E8",
      reading_surface_background: "#FFF8F3",
      text_color: "#231F20",
      heading_color: "#7C2D12",
      link_color: "#145352",
      card_background: "#FFFBF8",
      sidebar_background: "#FCE4D4",
      border_color: "#E8C7B2",
      highlight_color: "#FDE68A",
    },
  },
  {
    id: "soft_pink",
    name: "Soft Pink",
    description: "Light rose overlay minimizing harsh black-on-white flicker.",
    colors: {
      app_background: "#FDF0F4",
      reading_surface_background: "#FFF7FA",
      text_color: "#251E24",
      heading_color: "#831843",
      link_color: "#1D4ED8",
      card_background: "#FFF9FB",
      sidebar_background: "#F8E1E9",
      border_color: "#E5C1CE",
      highlight_color: "#FEF08A",
    },
  },
  {
    id: "pale_lavender",
    name: "Pale Lavender",
    description: "Calm violet tint popular for Irlen-sensitive readers.",
    colors: {
      app_background: "#F3EEFA",
      reading_surface_background: "#FAF7FD",
      text_color: "#1E1B2E",
      heading_color: "#4C1D95",
      link_color: "#5B21B6",
      card_background: "#FCF9FF",
      sidebar_background: "#EAE2F8",
      border_color: "#C4B5FD",
      highlight_color: "#FDE68A",
    },
  },
  {
    id: "soft_lilac",
    name: "Soft Lilac",
    description: "Subtle muted lilac backdrop.",
    colors: {
      app_background: "#F5EFFA",
      reading_surface_background: "#FBF8FD",
      text_color: "#231F30",
      heading_color: "#581C87",
      link_color: "#4338CA",
      card_background: "#FFFFFF",
      sidebar_background: "#ECE1F5",
      border_color: "#D3C0E8",
      highlight_color: "#FEF08A",
    },
  },
  {
    id: "light_blue",
    name: "Light Blue",
    description: "Cool azure background reducing visual fatigue.",
    colors: {
      app_background: "#EDF5FD",
      reading_surface_background: "#F5FAFF",
      text_color: "#142236",
      heading_color: "#1E3A8A",
      link_color: "#1D4ED8",
      card_background: "#F9FCFF",
      sidebar_background: "#DFECFA",
      border_color: "#BDD5F0",
      highlight_color: "#FEF08A",
    },
  },
  {
    id: "sky_blue",
    name: "Sky Blue",
    description: "Bright sky-tinted reading backdrop.",
    colors: {
      app_background: "#E8F6FE",
      reading_surface_background: "#F3FAFF",
      text_color: "#0F293A",
      heading_color: "#0369A1",
      link_color: "#0E7490",
      card_background: "#F9FDFF",
      sidebar_background: "#D8EEFB",
      border_color: "#B4DAF0",
      highlight_color: "#FDE68A",
    },
  },
  {
    id: "soft_mint",
    name: "Soft Mint",
    description: "Fresh mint green easing sustained reading sessions.",
    colors: {
      app_background: "#ECFDF5",
      reading_surface_background: "#F4FEF9",
      text_color: "#112A24",
      heading_color: "#065F46",
      link_color: "#047857",
      card_background: "#F9FFFC",
      sidebar_background: "#DCF7EB",
      border_color: "#A7DFC8",
      highlight_color: "#FEF08A",
    },
  },
  {
    id: "sage_green",
    name: "Sage Green",
    description: "Muted botanical green with balanced warmth.",
    colors: {
      app_background: "#EFF4EE",
      reading_surface_background: "#F6FAF5",
      text_color: "#1C291F",
      heading_color: "#2F5238",
      link_color: "#1D6F6E",
      card_background: "#FAFDF9",
      sidebar_background: "#E2EAE0",
      border_color: "#C2D1BE",
      highlight_color: "#FEF08A",
    },
  },
  {
    id: "light_grey",
    name: "Light Grey",
    description: "Neutral matte grey avoiding bright reflection.",
    colors: {
      app_background: "#F1F3F5",
      reading_surface_background: "#F8F9FA",
      text_color: "#181C20",
      heading_color: "#1F2937",
      link_color: "#0F5E5D",
      card_background: "#FFFFFF",
      sidebar_background: "#E5E7EB",
      border_color: "#CBD5E1",
      highlight_color: "#FEF08A",
    },
  },
  {
    id: "charcoal",
    name: "Charcoal",
    description: "Soft low-glare charcoal surface with crisp cream text.",
    colors: {
      app_background: "#23272E",
      reading_surface_background: "#2C313A",
      text_color: "#F3F4F6",
      heading_color: "#99F6E4",
      link_color: "#5EEAD4",
      card_background: "#2C313A",
      sidebar_background: "#1B1F25",
      border_color: "#434A57",
      highlight_color: "#854D0E",
    },
  },
  {
    id: "dark_reading",
    name: "Dark Reading Mode",
    description: "Deep slate dark theme for low-light focus.",
    colors: {
      app_background: "#12171E",
      reading_surface_background: "#19212C",
      text_color: "#F8FAFC",
      heading_color: "#A7F3D0",
      link_color: "#67E8F9",
      card_background: "#1B232E",
      sidebar_background: "#0E1319",
      border_color: "#334155",
      highlight_color: "#713F12",
    },
  },
];

export const DEFAULT_APPEARANCE_PREF: AppearancePreference = {
  active_preset: "pastel_bloom",
  global_colors: BACKGROUND_PRESETS[0].colors,
  feature_overrides: {},
  custom_themes: [],
  typography: DEFAULT_TYPOGRAPHY,
  dashboard_layouts: {},
};

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

export function isValidHex(hex: string): boolean {
  return HEX_RE.test(hex.trim());
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(fgHex: string, bgHex: string): number {
  if (!isValidHex(fgHex) || !isValidHex(bgHex)) return 1;
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function getAccessibleTextRecommendation(bgHex: string): string {
  if (!isValidHex(bgHex)) return "#1F2937";
  const lum = relativeLuminance(bgHex);
  return lum > 0.35 ? "#111827" : "#F8FAFC";
}

export const FEATURE_LABELS: Record<FeatureKey, string> = {
  reader: "BLOOM READER",
  simplify: "BLOOM SIMPLIFY",
  voice: "BLOOM VOICE",
  visual: "BLOOM VISUAL",
  quiz: "BLOOM QUIZ",
  words: "BLOOM WORDS",
  notes: "BLOOM NOTES",
  lens: "BLOOM LENS",
  connect: "BLOOM CONNECT",
};
