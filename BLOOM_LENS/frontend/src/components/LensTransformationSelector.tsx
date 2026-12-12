import React, { useState } from "react";
import { ChevronDown, ChevronRight, Layers, Sparkles } from "lucide-react";

import type {
  LensPreset,
  LensPresetType,
  LensTransformationType,
} from "@bloom-lens/api/lensTypes";

interface LensTransformationSelectorProps {
  presets: LensPreset[];
  selectedPreset: LensPresetType | "";
  selectedTransformations: LensTransformationType[];
  detailLevel: string;
  quizDifficulty: string;
  submitting: boolean;
  onSelectPreset: (preset: LensPreset) => void;
  onToggleTransformation: (t: LensTransformationType) => void;
  onDetailLevelChange: (v: string) => void;
  onQuizDifficultyChange: (v: string) => void;
  onExecute: () => Promise<void>;
}

const TRANSFORMATION_GROUPS: {
  label: string;
  items: { id: LensTransformationType; label: string }[];
}[] = [
  {
    label: "Reading, Explanations & Audio",
    items: [
      { id: "accessible_reading", label: "Accessible Reading Text" },
      { id: "simplified_explanation", label: "Simplified Explanation" },
      { id: "very_simple_explanation", label: "Very Simple Explanation" },
      { id: "detailed_explanation", label: "Detailed Explanation" },
      { id: "text_to_speech", label: "Voice-Ready Content (BLOOM VOICE)" },
    ],
  },
  {
    label: "Visual Maps & Practice",
    items: [
      { id: "visual_mind_map", label: "Mind Map" },
      { id: "concept_map", label: "Concept Map" },
      { id: "flowchart", label: "Flowchart" },
      { id: "visual_summary", label: "Visual Summary" },
      { id: "quiz", label: "Quiz" },
    ],
  },
  {
    label: "Vocabulary & Study Notes",
    items: [
      { id: "vocabulary_extraction", label: "Vocabulary Extraction" },
      { id: "vocabulary_explanations", label: "Vocabulary Explanations" },
      { id: "flashcards", label: "Flashcards" },
      { id: "structured_study_notes", label: "Study Notes" },
      { id: "revision_notes", label: "Revision Notes" },
      { id: "qa_notes", label: "Q&A Study Notes" },
      { id: "learning_summary", label: "Short Summary" },
      { id: "key_concepts", label: "Key Concepts" },
      { id: "step_by_step_explanation", label: "Step-by-Step Guide" },
    ],
  },
];

const LABEL_BY_ID: Record<string, string> = Object.fromEntries(
  TRANSFORMATION_GROUPS.flatMap((g) => g.items.map((item) => [item.id, item.label]))
);

export const LensTransformationSelector: React.FC<LensTransformationSelectorProps> = ({
  presets,
  selectedPreset,
  selectedTransformations,
  detailLevel,
  quizDifficulty,
  submitting,
  onSelectPreset,
  onToggleTransformation,
  onDetailLevelChange,
  onQuizDifficultyChange,
  onExecute,
}) => {
  const [showAllCustom, setShowAllCustom] = useState(false);

  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-5">
      <div className="flex items-center gap-2">
        <span className="w-6 h-6 rounded-full bg-indigo-900 text-white text-xs font-bold inline-flex items-center justify-center">
          2
        </span>
        <h2 className="text-lg font-bold text-stone-900">
          Choose Learning Pack or Custom Transformations
        </h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {presets.map((preset) => {
          const active = selectedPreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset)}
              className={`text-left p-3.5 rounded-xl border transition space-y-1 ${
                active
                  ? "bg-indigo-50 border-indigo-600 ring-1 ring-indigo-600"
                  : "bg-stone-50 border-stone-200 hover:bg-stone-100"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-stone-900">{preset.name}</span>
                <Layers className="w-4 h-4 text-indigo-700" aria-hidden="true" />
              </div>
              <p className="text-xs text-stone-600">{preset.description}</p>
            </button>
          );
        })}
      </div>

      <div>
        <button
          type="button"
          onClick={() => setShowAllCustom((v) => !v)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-900 hover:underline"
        >
          {showAllCustom ? (
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          )}
          <span>
            Customize individual outputs ({selectedTransformations.length} selected)
          </span>
        </button>

        {showAllCustom && (
          <div className="mt-3 space-y-4 border-t border-stone-200 pt-4">
            {TRANSFORMATION_GROUPS.map((group) => (
              <fieldset key={group.label} className="space-y-2">
                <legend className="text-xs font-bold uppercase tracking-wider text-stone-600">
                  {group.label}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {group.items.map((item) => {
                    const checked = selectedTransformations.includes(item.id);
                    return (
                      <label
                        key={item.id}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs cursor-pointer ${
                          checked
                            ? "bg-indigo-50 border-indigo-500 text-indigo-950 font-semibold"
                            : "bg-white border-stone-300 text-stone-700"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleTransformation(item.id)}
                          className="accent-indigo-700"
                        />
                        <span>{item.label}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl bg-stone-50 border border-stone-200 p-3.5 space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-stone-600">
          Selected Outputs ({selectedTransformations.length})
        </p>
        {selectedTransformations.length === 0 ? (
          <p className="text-xs text-rose-700">
            Select a learning pack or choose at least one custom output above.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {selectedTransformations.map((t) => (
              <span
                key={t}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-950 text-xs font-semibold"
              >
                <span>{LABEL_BY_ID[t] || t.replace(/_/g, " ")}</span>
                <button
                  type="button"
                  aria-label={`Remove ${LABEL_BY_ID[t] || t}`}
                  onClick={() => onToggleTransformation(t)}
                  className="text-indigo-700 hover:text-indigo-950 font-bold leading-none"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-stone-200">
        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-stone-700">Explanation Detail Level</span>
          <select
            value={detailLevel}
            onChange={(e) => onDetailLevelChange(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm"
          >
            <option value="brief">Brief</option>
            <option value="standard">Standard</option>
            <option value="comprehensive">Comprehensive</option>
          </select>
        </label>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-stone-700">Quiz Difficulty</span>
          <select
            value={quizDifficulty}
            onChange={(e) => onQuizDifficultyChange(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm"
          >
            <option value="adaptive">Adaptive</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
      </div>

      <button
        type="button"
        disabled={submitting || selectedTransformations.length === 0}
        onClick={() => void onExecute()}
        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-800 text-white text-sm font-semibold hover:bg-indigo-900 disabled:opacity-50"
      >
        <Sparkles className="w-4 h-4" aria-hidden="true" />
        <span>
          {submitting
            ? "Running Multi-Feature Orchestration..."
            : `Run BLOOM LENS (${selectedTransformations.length} outputs)`}
        </span>
      </button>
    </div>
  );
};
