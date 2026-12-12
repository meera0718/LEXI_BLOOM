import React from "react";
import type { SimplificationMode } from "@bloom-simplify/types/simplify";

export const MODE_OPTIONS: Array<{
  value: SimplificationMode;
  label: string;
  description: string;
}> = [
  {
    value: "simple",
    label: "Simple",
    description:
      "Clear everyday words and shorter sentences while keeping the full original meaning.",
  },
  {
    value: "very_simple",
    label: "Very Simple",
    description:
      "Extra-short sentences, common words, and smaller ideas with essential concepts explained clearly.",
  },
  {
    value: "balanced",
    label: "Balanced",
    description:
      "Untangles dense phrasing while preserving technical vocabulary and original level of detail.",
  },
];

interface ModeSelectorProps {
  selectedMode: SimplificationMode;
  onSelectMode: (mode: SimplificationMode) => void;
}

export const ModeSelector: React.FC<ModeSelectorProps> = ({
  selectedMode,
  onSelectMode,
}) => {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold text-bloom-ink mb-1">
        Choose simplification mode
      </legend>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {MODE_OPTIONS.map((option) => {
          const isSelected = selectedMode === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelectMode(option.value)}
              className={`text-left p-3.5 rounded-xl border transition-colors ${
                isSelected
                  ? "border-bloom-teal bg-bloom-teal-soft/70 ring-2 ring-bloom-teal/30"
                  : "border-bloom-border bg-white hover:bg-bloom-cream"
              }`}
            >
              <span className="block text-sm font-bold text-bloom-ink">
                {option.label}
              </span>
              <span className="block text-xs text-bloom-muted mt-1 leading-relaxed">
                {option.description}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
};
