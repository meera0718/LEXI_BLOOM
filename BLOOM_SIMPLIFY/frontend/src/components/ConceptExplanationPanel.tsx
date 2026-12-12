import React from "react";
import { Lightbulb } from "lucide-react";
import type { ConceptExplanationItem } from "@bloom-simplify/types/simplify";

interface ConceptExplanationPanelProps {
  notes: ConceptExplanationItem[];
}

export const ConceptExplanationPanel: React.FC<ConceptExplanationPanelProps> = ({
  notes,
}) => {
  if (notes.length === 0) return null;

  return (
    <section
      aria-labelledby="concept-notes-heading"
      className="bg-bloom-paper border border-bloom-border rounded-2xl p-5 shadow-sm space-y-3"
    >
      <div className="flex items-center gap-2">
        <Lightbulb className="w-4 h-4 text-bloom-amber" aria-hidden="true" />
        <h3
          id="concept-notes-heading"
          className="text-base font-bold text-bloom-ink"
        >
          Concept Explanations (Separate Study Notes)
        </h3>
      </div>
      <p className="text-xs text-bloom-muted">
        These short notes clarify challenging ideas from the source without
        altering the simplified passage above.
      </p>

      <ul className="space-y-3">
        {notes.map((note, idx) => (
          <li
            key={`${note.concept}-${idx}`}
            className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200/80 space-y-1"
          >
            <p className="text-sm font-bold text-bloom-ink">{note.concept}</p>
            <p className="text-sm text-bloom-ink leading-relaxed">
              {note.explanation}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
};
