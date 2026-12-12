import type { DashboardLayoutConfig, DashboardLayoutsMap } from "@frontend/themes/presets";

export type DashboardId =
  | "home"
  | "reader"
  | "voice"
  | "simplify"
  | "visual"
  | "quiz"
  | "words"
  | "notes"
  | "lens"
  | "connect";

export interface DashboardSectionDefinition {
  id: string;
  label: string;
  description: string;
  essential?: boolean;
}

export interface DashboardDefinition {
  id: DashboardId;
  label: string;
  route: string;
  description: string;
  sections: DashboardSectionDefinition[];
}

export const DASHBOARD_DEFINITIONS: DashboardDefinition[] = [
  {
    id: "home",
    label: "Home Dashboard",
    route: "/",
    description: "Control sections shown on your student overview.",
    sections: [
      { id: "welcome", label: "Welcome & Primary Action", description: "Personal greeting and quick start action", essential: true },
      { id: "continue_learning", label: "Continue Learning", description: "Recent documents and active items", essential: false },
      { id: "quick_tools", label: "Learning Tools", description: "Organized shortcuts to workspaces", essential: false },
      { id: "recent_activity", label: "Recent Activity", description: "Cross-feature history feed", essential: false },
    ],
  },
  {
    id: "reader",
    label: "BLOOM READER",
    route: "/reader",
    description: "Balance document library and reading workspace.",
    sections: [
      { id: "library_upload", label: "Document Library & Upload", description: "Upload files and manage saved documents", essential: false },
      { id: "reading_workspace", label: "Reading Workspace", description: "Focused page reader and passage actions", essential: true },
      { id: "reading_preferences", label: "Reading Controls", description: "Typography, spacing, and focus settings", essential: false },
    ],
  },
  {
    id: "voice",
    label: "BLOOM VOICE",
    route: "/voice",
    description: "Arrange playback panel, text input, and listening settings.",
    sections: [
      { id: "playback_panel", label: "Main Playback Panel & Text", description: "Play/pause, sentence highlight, and transcript", essential: true },
      { id: "source_input", label: "Source Text Input", description: "Session title and pasted learning content", essential: false },
      { id: "voice_settings", label: "Voice & Speed Settings", description: "Voice selection, rate, and auto-scroll", essential: false },
      { id: "recent_sessions", label: "Recent Audio Sessions", description: "Resume previous listening sessions", essential: false },
    ],
  },
  {
    id: "simplify",
    label: "BLOOM SIMPLIFY",
    route: "/simplify",
    description: "Organise source input, comparison view, and study aids.",
    sections: [
      { id: "comparison_workspace", label: "Original vs Simplified Comparison", description: "Main reading comparison and actions", essential: true },
      { id: "source_settings", label: "Source Passage & Settings", description: "Input text, mode, and depth controls", essential: false },
      { id: "vocabulary_concepts", label: "Vocabulary & Key Concepts", description: "Extracted term definitions and takeaways", essential: false },
      { id: "history", label: "Recent Simplifications", description: "Saved past simplification results", essential: false },
    ],
  },
  {
    id: "visual",
    label: "BLOOM VISUAL",
    route: "/visual",
    description: "Prioritise diagram canvas space or setup drawer.",
    sections: [
      { id: "diagram_canvas", label: "Main Diagram Canvas & Properties", description: "React Flow workspace, node editor, and export", essential: true },
      { id: "source_generator", label: "Source Document & Generation", description: "Upload PDF, choose Reader doc, and settings", essential: false },
      { id: "saved_visuals", label: "Saved Visualizations", description: "Browse and reopen past diagrams", essential: false },
    ],
  },
  {
    id: "quiz",
    label: "BLOOM QUIZ",
    route: "/quiz",
    description: "Control visibility of quiz history and metrics alongside quiz player.",
    sections: [
      { id: "quiz_workspace", label: "Active Quiz Workspace", description: "Create, take, and review quizzes", essential: true },
      { id: "quiz_history", label: "Previous Quizzes & History", description: "Saved quizzes and past attempts", essential: false },
    ],
  },
  {
    id: "words",
    label: "BLOOM WORDS",
    route: "/words",
    description: "Organise word discovery, collections, and flashcards.",
    sections: [
      { id: "word_workspace", label: "Word Discovery & Detail", description: "Search, syllables, pronunciation, and flashcards", essential: true },
      { id: "vocab_bank", label: "Personal Vocabulary Bank", description: "Saved words and collections", essential: false },
    ],
  },
  {
    id: "notes",
    label: "BLOOM NOTES",
    route: "/notes",
    description: "Prioritise spacious writing editor and optional side panels.",
    sections: [
      { id: "notes_editor", label: "Main Writing Editor", description: "TipTap editor, formatting, and save/export", essential: true },
      { id: "notes_library", label: "Notes Library, Folders & Tags", description: "Browse and organise saved notes", essential: false },
      { id: "notes_assist", label: "Annotations & Source Context", description: "Guided notes, dictation, and highlights", essential: false },
    ],
  },
  {
    id: "lens",
    label: "BLOOM LENS",
    route: "/lens",
    description: "Arrange transformation builder, progress, and recent packs.",
    sections: [
      { id: "lens_workspace", label: "Transformation Builder & Results", description: "Configure sources, run packs, and export", essential: true },
      { id: "lens_history", label: "Recent Study Packs", description: "Reopen past multi-tool jobs", essential: false },
    ],
  },
  {
    id: "connect",
    label: "BLOOM CONNECT",
    route: "/connect",
    description: "Arrange extension status, installation guide, preferences, and activity.",
    sections: [
      { id: "connection_status", label: "Connection Status & Sessions", description: "Active Chrome extension sessions", essential: true },
      { id: "install_guide", label: "Installation & Capabilities", description: "Load unpacked guide and browser rules", essential: false },
      { id: "extension_prefs", label: "Extension Preferences", description: "Default speech rate and simplification mode", essential: false },
      { id: "extension_activity", label: "Recent Activity & Troubleshooting", description: "Latest captures and diagnostics", essential: false },
    ],
  },
];

export function getDashboardDefinition(id: DashboardId): DashboardDefinition {
  return (
    DASHBOARD_DEFINITIONS.find((d) => d.id === id) ?? DASHBOARD_DEFINITIONS[0]
  );
}

export function resolveDashboardLayout(
  layouts: DashboardLayoutsMap | undefined,
  dashboardId: DashboardId
): {
  layoutMode: "spacious" | "balanced" | "compact";
  orderedSectionIds: string[];
  hiddenSectionIds: string[];
} {
  const def = getDashboardDefinition(dashboardId);
  const allIds = def.sections.map((s) => s.id);
  const essentialIds = new Set(
    def.sections.filter((s) => s.essential).map((s) => s.id)
  );
  const saved: DashboardLayoutConfig | undefined = layouts?.[dashboardId];

  const orderedSet: string[] = [];
  if (saved?.section_order?.length) {
    for (const sid of saved.section_order) {
      if (allIds.includes(sid) && !orderedSet.includes(sid)) {
        orderedSet.push(sid);
      }
    }
  }
  for (const sid of allIds) {
    if (!orderedSet.includes(sid)) {
      orderedSet.push(sid);
    }
  }

  const hidden = (saved?.hidden_sections ?? []).filter(
    (sid) => allIds.includes(sid) && !essentialIds.has(sid)
  );

  return {
    layoutMode: saved?.layout_mode ?? "balanced",
    orderedSectionIds: orderedSet,
    hiddenSectionIds: hidden,
  };
}
