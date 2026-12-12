import React from "react";
import { Sliders } from "lucide-react";

import type { NotePreferences } from "@bloom-notes/api/notesTypes";

interface NotesAccessibilityControlsProps {
  preferences: NotePreferences;
  onUpdate: (patch: Partial<Omit<NotePreferences, "id" | "user_id" | "updated_at">>) => void;
}

export const NotesAccessibilityControls: React.FC<NotesAccessibilityControlsProps> = ({
  preferences,
  onUpdate,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-600">
        <Sliders className="w-4 h-4 text-amber-800" aria-hidden="true" />
        <span>Dyslexia Note Style</span>
      </div>

      <label className="block space-y-1 text-xs">
        <span className="font-semibold text-stone-700">Font Family</span>
        <select
          value={preferences.font_family}
          onChange={(e) => onUpdate({ font_family: e.target.value })}
          className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
        >
          <option value="Atkinson Hyperlegible">Atkinson Hyperlegible</option>
          <option value="OpenDyslexic">OpenDyslexic</option>
          <option value="Verdana">Verdana</option>
          <option value="Georgia">Georgia</option>
        </select>
      </label>

      <label className="block space-y-1 text-xs">
        <span className="font-semibold text-stone-700">
          Font Size: {preferences.font_size}px
        </span>
        <input
          type="range"
          min={14}
          max={30}
          value={preferences.font_size}
          onChange={(e) => onUpdate({ font_size: Number(e.target.value) })}
          className="w-full"
        />
      </label>

      <label className="block space-y-1 text-xs">
        <span className="font-semibold text-stone-700">
          Line Spacing: {preferences.line_spacing.toFixed(1)}
        </span>
        <input
          type="range"
          min={1.3}
          max={2.6}
          step={0.1}
          value={preferences.line_spacing}
          onChange={(e) => onUpdate({ line_spacing: Number(e.target.value) })}
          className="w-full"
        />
      </label>

      <label className="block space-y-1 text-xs">
        <span className="font-semibold text-stone-700">
          Letter Spacing: {preferences.letter_spacing.toFixed(2)}em
        </span>
        <input
          type="range"
          min={0.0}
          max={0.18}
          step={0.01}
          value={preferences.letter_spacing}
          onChange={(e) => onUpdate({ letter_spacing: Number(e.target.value) })}
          className="w-full"
        />
      </label>

      <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-800">
        <input
          type="checkbox"
          checked={preferences.focus_mode}
          onChange={(e) => onUpdate({ focus_mode: e.target.checked })}
          className="accent-amber-800"
        />
        <span>Reduced Visual Distractions</span>
      </label>
    </div>
  );
};
