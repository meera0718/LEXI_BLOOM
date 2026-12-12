import React from "react";
import { BookMarked } from "lucide-react";
import type { DifficultTermItem } from "@bloom-simplify/types/simplify";

interface VocabularySupportPanelProps {
  terms: DifficultTermItem[];
}

export const VocabularySupportPanel: React.FC<VocabularySupportPanelProps> = ({
  terms,
}) => {
  if (terms.length === 0) return null;

  return (
    <section
      aria-labelledby="vocab-support-heading"
      className="bg-bloom-paper border border-bloom-border rounded-2xl p-5 shadow-sm space-y-3"
    >
      <div className="flex items-center gap-2">
        <BookMarked className="w-4 h-4 text-bloom-teal" aria-hidden="true" />
        <h3
          id="vocab-support-heading"
          className="text-base font-bold text-bloom-ink"
        >
          Difficult Words Explained
        </h3>
      </div>

      <ul className="space-y-3">
        {terms.map((term, idx) => (
          <li
            key={`${term.word}-${idx}`}
            className="p-3.5 rounded-xl bg-bloom-cream border border-bloom-border space-y-1"
          >
            <p className="text-sm font-bold text-bloom-ink">{term.word}</p>
            <p className="text-sm text-bloom-ink">
              <span className="font-semibold">Simple meaning: </span>
              {term.simple_definition}
            </p>
            <p className="text-xs text-bloom-muted">
              <span className="font-semibold">In this passage: </span>
              {term.contextual_meaning}
            </p>
            {term.example_sentence && (
              <p className="text-xs text-bloom-muted italic">
                Example: "{term.example_sentence}"
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};
