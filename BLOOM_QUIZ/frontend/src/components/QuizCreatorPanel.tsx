import React, { useState } from "react";
import { Sparkles } from "lucide-react";

import type {
  ExplanationTiming,
  QuestionType,
  QuizDifficulty,
  QuizPreferences,
  QuizSourceType,
} from "@bloom-quiz/types/quiz";

export interface SourceDocumentOption {
  id: string;
  original_filename: string;
}

export interface SourceSimplifyOption {
  id: string;
  source_title: string | null;
  simplification_mode: string;
}

interface QuizCreatorPanelProps {
  preferences: QuizPreferences | null;
  readerDocs: SourceDocumentOption[];
  simplifyResults: SourceSimplifyOption[];
  initialSourceType?: QuizSourceType;
  initialDocumentId?: string;
  initialResultId?: string;
  initialTitle?: string;
  initialText?: string;
  submitting: boolean;
  onGenerate: (payload: {
    title?: string;
    source_type: QuizSourceType;
    source_document_id?: string | null;
    source_result_id?: string | null;
    source_text?: string;
    question_count: number;
    question_types: QuestionType[];
    difficulty: QuizDifficulty;
    language: string;
    show_explanations_mode: ExplanationTiming;
    read_aloud_enabled: boolean;
    simplified_wording: boolean;
    instructions?: string;
  }) => Promise<void>;
}

const QUESTION_TYPE_OPTIONS: { value: QuestionType; label: string }[] = [
  { value: "multiple_choice", label: "Multiple Choice" },
  { value: "true_false", label: "True / False" },
  { value: "fill_in_the_blank", label: "Fill in the Blank" },
  { value: "short_answer", label: "Short Answer" },
  { value: "matching", label: "Matching Pairs" },
];

export const QuizCreatorPanel: React.FC<QuizCreatorPanelProps> = ({
  preferences,
  readerDocs,
  simplifyResults,
  initialSourceType = "text",
  initialDocumentId = "",
  initialResultId = "",
  initialTitle = "",
  initialText = "",
  submitting,
  onGenerate,
}) => {
  const [title, setTitle] = useState(initialTitle);
  const [sourceType, setSourceType] = useState<QuizSourceType>(initialSourceType);
  const [selectedDocId, setSelectedDocId] = useState(initialDocumentId);
  const [selectedResultId, setSelectedResultId] = useState(initialResultId);
  const [sourceText, setSourceText] = useState(initialText);
  const [questionCount, setQuestionCount] = useState<number>(
    preferences?.default_question_count ?? 5
  );
  const [difficulty, setDifficulty] = useState<QuizDifficulty>(
    preferences?.default_difficulty ?? "medium"
  );
  const [questionTypes, setQuestionTypes] = useState<QuestionType[]>(
    preferences?.preferred_question_types?.length
      ? preferences.preferred_question_types
      : ["multiple_choice", "true_false", "fill_in_the_blank"]
  );
  const [language, setLanguage] = useState(preferences?.preferred_language ?? "English");
  const [explanationMode, setExplanationMode] = useState<ExplanationTiming>(
    preferences?.show_explanations_mode ?? "after_each"
  );
  const [readAloudEnabled, setReadAloudEnabled] = useState(
    preferences?.read_aloud_enabled ?? true
  );
  const [simplifiedWording, setSimplifiedWording] = useState(
    preferences?.simplified_question_wording ?? true
  );
  const [instructions, setInstructions] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const toggleQuestionType = (qt: QuestionType) => {
    setQuestionTypes((prev) =>
      prev.includes(qt) ? prev.filter((item) => item !== qt) : [...prev, qt]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (questionTypes.length === 0) {
      setValidationError("Select at least one question type.");
      return;
    }
    if (sourceType === "text" && sourceText.trim().length < 15) {
      setValidationError("Enter at least 15 characters of study material.");
      return;
    }
    if (sourceType === "reader_document" && !selectedDocId) {
      setValidationError("Choose a BLOOM READER document.");
      return;
    }
    if (sourceType === "simplify_result" && !selectedResultId) {
      setValidationError("Choose a BLOOM SIMPLIFY result.");
      return;
    }

    await onGenerate({
      title: title.trim() || undefined,
      source_type: sourceType,
      source_document_id: sourceType === "reader_document" ? selectedDocId : null,
      source_result_id: sourceType === "simplify_result" ? selectedResultId : null,
      source_text: sourceType === "text" ? sourceText.trim() : undefined,
      question_count: questionCount,
      question_types: questionTypes,
      difficulty,
      language,
      show_explanations_mode: explanationMode,
      read_aloud_enabled: readAloudEnabled,
      simplified_wording: simplifiedWording,
      instructions: instructions.trim() || undefined,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm space-y-6"
    >
      <div>
        <h2 className="text-xl font-bold text-stone-900">Create a Grounded Revision Quiz</h2>
        <p className="text-sm text-stone-600 mt-1">
          Questions are generated strictly from your selected study material.
        </p>
      </div>

      {validationError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          {validationError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">Quiz Title (optional)</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Photosynthesis Check"
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">Source Material</span>
          <select
            aria-label="Source Material"
            value={sourceType}
            onChange={(e) => setSourceType(e.target.value as QuizSourceType)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm bg-white text-stone-900"
          >
            <option value="text">Manual Learning Text</option>
            <option value="reader_document">BLOOM READER Document</option>
            <option value="simplify_result">BLOOM SIMPLIFY Result</option>
          </select>
        </label>
      </div>

      {sourceType === "text" && (
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">Study Text</span>
          <textarea
            rows={5}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Paste notes, textbook excerpts, or a passage you want to revise..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </label>
      )}

      {sourceType === "reader_document" && (
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">
            Select BLOOM READER Document
          </span>
          <select
            aria-label="Select BLOOM READER Document"
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm bg-white text-stone-900"
          >
            <option value="">-- Select a document --</option>
            {readerDocs.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.original_filename}
              </option>
            ))}
          </select>
        </label>
      )}

      {sourceType === "simplify_result" && (
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">
            Select BLOOM SIMPLIFY Result
          </span>
          <select
            aria-label="Select BLOOM SIMPLIFY Result"
            value={selectedResultId}
            onChange={(e) => setSelectedResultId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm bg-white text-stone-900"
          >
            <option value="">-- Select a simplified passage --</option>
            {simplifyResults.map((res) => (
              <option key={res.id} value={res.id}>
                {(res.source_title || "Simplified Text") + ` (${res.simplification_mode})`}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">Questions</span>
          <input
            type="number"
            min={1}
            max={20}
            value={questionCount}
            onChange={(e) => setQuestionCount(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm text-stone-900"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">Difficulty</span>
          <select
            aria-label="Difficulty"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as QuizDifficulty)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm bg-white text-stone-900"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
            <option value="adaptive">Adaptive (adjusts gradually)</option>
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">Language</span>
          <input
            type="text"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm text-stone-900"
          />
        </label>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-stone-800">Question Formats</legend>
        <div className="flex flex-wrap gap-2.5">
          {QUESTION_TYPE_OPTIONS.map((opt) => {
            const active = questionTypes.includes(opt.value);
            return (
              <label
                key={opt.value}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-sm cursor-pointer ${
                  active
                    ? "bg-emerald-50 border-emerald-500 text-emerald-950 font-semibold"
                    : "bg-white border-stone-300 text-stone-700"
                }`}
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => toggleQuestionType(opt.value)}
                  className="accent-emerald-700"
                />
                <span>{opt.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-stone-800">Explanations</span>
          <select
            value={explanationMode}
            onChange={(e) => setExplanationMode(e.target.value as ExplanationTiming)}
            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
          >
            <option value="after_each">Show after each answer</option>
            <option value="at_end">Show only after full quiz submit</option>
          </select>
        </label>

        <label className="inline-flex items-center gap-2.5 pt-6 text-sm font-medium text-stone-800">
          <input
            type="checkbox"
            checked={readAloudEnabled}
            onChange={(e) => setReadAloudEnabled(e.target.checked)}
            className="accent-emerald-700 w-4 h-4"
          />
          <span>Enable BLOOM VOICE read-aloud</span>
        </label>

        <label className="inline-flex items-center gap-2.5 pt-6 text-sm font-medium text-stone-800">
          <input
            type="checkbox"
            checked={simplifiedWording}
            onChange={(e) => setSimplifiedWording(e.target.checked)}
            className="accent-emerald-700 w-4 h-4"
          />
          <span>Simplified dyslexia-friendly wording</span>
        </label>
      </div>

      <label className="block space-y-1.5">
        <span className="text-sm font-semibold text-stone-800">
          Optional Focus Instructions
        </span>
        <input
          type="text"
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder="e.g., Emphasize cause-and-effect steps"
          className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm text-stone-900"
        />
      </label>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-800 text-white text-sm font-semibold hover:bg-emerald-900 disabled:opacity-60"
      >
        <Sparkles className="w-4 h-4" aria-hidden="true" />
        <span>{submitting ? "Generating Grounded Quiz..." : "Generate Quiz"}</span>
      </button>
    </form>
  );
};
