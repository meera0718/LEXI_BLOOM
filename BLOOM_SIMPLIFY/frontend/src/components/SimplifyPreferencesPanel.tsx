import React from "react";
import { SlidersHorizontal } from "lucide-react";
import type {
  SimplificationMode,
  SimplificationPreferenceUpdate,
  SimplificationPreferences,
  SimplifyOutputStyle,
} from "@bloom-simplify/types/simplify";

interface SimplifyPreferencesPanelProps {
  preferences: SimplificationPreferences;
  isSaving: boolean;
  onUpdate: (patch: SimplificationPreferenceUpdate) => void;
}

export const SimplifyPreferencesPanel: React.FC<
  SimplifyPreferencesPanelProps
> = ({ preferences, isSaving, onUpdate }) => {
  return (
    <section
      aria-labelledby="simplify-prefs-heading"
      className="bg-bloom-paper border border-bloom-border rounded-2xl p-5 shadow-sm space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal
            className="w-4 h-4 text-bloom-teal"
            aria-hidden="true"
          />
          <h2
            id="simplify-prefs-heading"
            className="text-base font-bold text-bloom-ink"
          >
            Simplification Preferences
          </h2>
        </div>
        {isSaving && (
          <span className="text-xs text-bloom-muted" role="status">
            Saving...
          </span>
        )}
      </div>

      <div className="space-y-2.5 text-sm">
        <div>
          <label
            htmlFor="simplify-default-mode"
            className="block text-xs font-medium text-bloom-ink mb-1"
          >
            Default mode
          </label>
          <select
            id="simplify-default-mode"
            value={preferences.default_simplification_mode}
            onChange={(e) =>
              onUpdate({
                default_simplification_mode: e.target
                  .value as SimplificationMode,
              })
            }
            className="w-full px-3 py-2 rounded-xl border border-bloom-border bg-white text-sm text-bloom-ink"
          >
            <option value="simple">Simple</option>
            <option value="very_simple">Very Simple</option>
            <option value="balanced">Balanced</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="simplify-output-style"
            className="block text-xs font-medium text-bloom-ink mb-1"
          >
            Output style
          </label>
          <select
            id="simplify-output-style"
            value={preferences.preferred_output_style}
            onChange={(e) =>
              onUpdate({
                preferred_output_style: e.target.value as SimplifyOutputStyle,
              })
            }
            className="w-full px-3 py-2 rounded-xl border border-bloom-border bg-white text-sm text-bloom-ink"
          >
            <option value="paragraphs">Short paragraphs</option>
            <option value="bullet_points">Bullet points</option>
          </select>
        </div>

        <label className="flex items-center justify-between cursor-pointer pt-1">
          <span>Preserve technical terms</span>
          <input
            type="checkbox"
            checked={preferences.preserve_technical_terms}
            onChange={(e) =>
              onUpdate({ preserve_technical_terms: e.target.checked })
            }
            className="w-4 h-4 accent-bloom-teal"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer">
          <span>Include vocabulary support</span>
          <input
            type="checkbox"
            checked={preferences.include_vocabulary_support}
            onChange={(e) =>
              onUpdate({ include_vocabulary_support: e.target.checked })
            }
            className="w-4 h-4 accent-bloom-teal"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer">
          <span>Include concept explanations</span>
          <input
            type="checkbox"
            checked={preferences.include_concept_explanations}
            onChange={(e) =>
              onUpdate({ include_concept_explanations: e.target.checked })
            }
            className="w-4 h-4 accent-bloom-teal"
          />
        </label>
      </div>
    </section>
  );
};
