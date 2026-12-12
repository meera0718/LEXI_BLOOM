import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  RotateCcw,
  Shuffle,
  Volume2,
} from "lucide-react";

import { WebSpeechSynthesisAdapter } from "@bloom-voice/speech_engine/webSpeechAdapter";
import type {
  FlashcardReviewOutcome,
  FlashcardSession,
  VocabularyCollection,
  VocabularyReviewRecord,
} from "@bloom-words/types/words";

interface FlashcardsWorkspaceProps {
  collections: VocabularyCollection[];
  activeSession: FlashcardSession | null;
  lastReview: VocabularyReviewRecord | null;
  creating: boolean;
  reviewing: boolean;
  onStartSession: (opts: {
    collection_id?: string | null;
    only_saved: boolean;
    only_due: boolean;
    only_difficult: boolean;
    shuffle: boolean;
  }) => Promise<void>;
  onSubmitReview: (entryId: string, outcome: FlashcardReviewOutcome) => Promise<void>;
}

export const FlashcardsWorkspace: React.FC<FlashcardsWorkspaceProps> = ({
  collections,
  activeSession,
  lastReview,
  creating,
  reviewing,
  onStartSession,
  onSubmitReview,
}) => {
  const speechRef = useRef<WebSpeechSynthesisAdapter>(new WebSpeechSynthesisAdapter());
  const [collectionId, setCollectionId] = useState("");
  const [onlyDue, setOnlyDue] = useState(false);
  const [onlyDifficult, setOnlyDifficult] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);

  useEffect(() => {
    if (activeSession) {
      setCardIndex(
        Math.min(activeSession.current_index, Math.max(activeSession.cards.length - 1, 0))
      );
      setFlipped(false);
    }
  }, [activeSession?.id, activeSession?.current_index]);

  useEffect(() => {
    return () => {
      speechRef.current.cancel();
    };
  }, []);

  const currentCard = activeSession?.cards[cardIndex];

  const speakCard = (text: string) => {
    if (!speechRef.current.isSupported()) {
      setSpeechError("Browser voice playback is unavailable on this device.");
      return;
    }
    setSpeechError(null);
    speechRef.current.speakSentence({
      text,
      rate: 0.85,
      pitch: 1.0,
      volume: 1.0,
      onEnd: () => undefined,
      onError: (msg) => setSpeechError(msg),
    });
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Flashcard collection filter"
            value={collectionId}
            onChange={(e) => setCollectionId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
          >
            <option value="">All Saved Words</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.entry_count})
              </option>
            ))}
          </select>
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-800">
            <input
              type="checkbox"
              checked={onlyDue}
              onChange={(e) => setOnlyDue(e.target.checked)}
              className="accent-violet-700"
            />
            <span>Due only</span>
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-800">
            <input
              type="checkbox"
              checked={onlyDifficult}
              onChange={(e) => setOnlyDifficult(e.target.checked)}
              className="accent-violet-700"
            />
            <span>Difficult only</span>
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-800">
            <input
              type="checkbox"
              checked={shuffle}
              onChange={(e) => setShuffle(e.target.checked)}
              className="accent-violet-700"
            />
            <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Shuffle</span>
          </label>
        </div>

        <button
          type="button"
          disabled={creating}
          onClick={() =>
            void onStartSession({
              collection_id: collectionId || null,
              only_saved: true,
              only_due: onlyDue,
              only_difficult: onlyDifficult,
              shuffle,
            })
          }
          className="px-4 py-2.5 rounded-xl bg-violet-800 text-white text-sm font-semibold hover:bg-violet-900 disabled:opacity-60"
        >
          {creating ? "Building Deck..." : "Start Flashcard Session"}
        </button>
      </div>

      {!activeSession || !currentCard ? (
        <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-8 text-center">
          <p className="text-base font-semibold text-stone-800">
            Start a flashcard session from your saved vocabulary bank
          </p>
          <p className="text-sm text-stone-600 mt-1">
            Each review schedules your next practice interval based on your confidence.
          </p>
        </div>
      ) : activeSession.status === "completed" ? (
        <div className="bg-emerald-50 rounded-2xl border border-emerald-300 p-6 text-center space-y-3">
          <h3 className="text-xl font-bold text-emerald-950">Flashcard Session Complete!</h3>
          <p className="text-sm text-emerald-900">
            Reviewed {activeSession.reviewed_count} cards · Known: {activeSession.known_count} ·
            Needs Practice: {activeSession.needs_practice_count}
          </p>
          <button
            type="button"
            onClick={() =>
              void onStartSession({
                collection_id: collectionId || null,
                only_saved: true,
                only_due: onlyDue,
                only_difficult: onlyDifficult,
                shuffle: true,
              })
            }
            className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-sm font-semibold hover:bg-emerald-900"
          >
            Practice Again (Shuffled)
          </button>
        </div>
      ) : (
        <div className="max-w-2xl mx-auto space-y-4">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-600">
            <span>
              Card {cardIndex + 1} of {activeSession.cards.length}
            </span>
            <span>
              Known: {activeSession.known_count} · Needs Practice:{" "}
              {activeSession.needs_practice_count}
            </span>
          </div>

          <div className="bg-white rounded-2xl border-2 border-violet-200 p-8 shadow-sm text-center space-y-4">
            <div className="flex flex-wrap justify-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-bloom-lavender text-bloom-ink text-xs font-semibold">
                {currentCard.part_of_speech}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-bloom-sky text-bloom-ink text-xs font-semibold capitalize">
                {currentCard.difficulty_level}
              </span>
              <button
                type="button"
                onClick={() => speakCard(currentCard.pronunciation_metadata.tts_text || currentCard.word)}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-bloom-border text-xs font-semibold text-bloom-ink"
              >
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pronounce</span>
              </button>
            </div>

            <h3 className="text-4xl font-bold text-bloom-ink tracking-wide">
              {currentCard.word}
            </h3>
            <p className="text-base font-medium text-bloom-teal">
              {currentCard.syllable_breakdown.segmented_display}
              {currentCard.syllable_breakdown.stressed_syllable
                ? ` (stress: ${currentCard.syllable_breakdown.stressed_syllable})`
                : ""}
            </p>
            {speechError && (
              <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                {speechError}
              </p>
            )}

            {!flipped ? (
              <button
                type="button"
                onClick={() => setFlipped(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-bloom-teal text-white text-sm font-semibold hover:bg-bloom-teal-dark"
              >
                <Eye className="w-4 h-4" aria-hidden="true" />
                <span>Reveal Answer</span>
              </button>
            ) : (
              <div className="pt-4 border-t border-bloom-border text-left space-y-3">
                <p className="text-base text-bloom-ink">
                  <strong>Simple Meaning:</strong> {currentCard.simple_definition}
                </p>
                {currentCard.detailed_definition && (
                  <p className="text-sm text-bloom-muted">
                    <strong>Detailed Meaning:</strong> {currentCard.detailed_definition}
                  </p>
                )}
                {currentCard.context_sentence && (
                  <p className="text-sm text-bloom-ink">
                    <strong>Context:</strong> “{currentCard.context_sentence}”
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-bloom-ink">
                  <p>
                    <strong>Example:</strong> {currentCard.example_sentences.simple}
                  </p>
                  <button
                    type="button"
                    onClick={() => speakCard(currentCard.example_sentences.simple || currentCard.word)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-bloom-border text-xs font-semibold"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hear Example</span>
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setFlipped(false)}
                    className="px-3 py-2 rounded-xl border border-bloom-border text-xs font-semibold text-bloom-muted hover:bg-bloom-sand"
                  >
                    Hide Answer
                  </button>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={reviewing}
                      onClick={() => void onSubmitReview(currentCard.id, "needs_practice")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-amber-400 bg-amber-100 text-amber-950 text-sm font-semibold hover:bg-amber-200"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>Needs Practice</span>
                    </button>
                    <button
                      type="button"
                      disabled={reviewing}
                      onClick={() => void onSubmitReview(currentCard.id, "known")}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-bloom-teal text-white text-sm font-semibold hover:bg-bloom-teal-dark"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Mark as Known</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {lastReview && (
            <p className="text-xs text-center text-stone-600">
              Last review scheduled next practice in{" "}
              <strong>{lastReview.scheduled_interval_days} day(s)</strong> (status:{" "}
              {lastReview.new_status.replace(/_/g, " ")}).
            </p>
          )}

          <div className="flex justify-between">
            <button
              type="button"
              disabled={cardIndex === 0}
              onClick={() => {
                setCardIndex((i) => Math.max(0, i - 1));
                setFlipped(false);
              }}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-stone-300 text-sm font-medium disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span>Previous Card</span>
            </button>
            <button
              type="button"
              disabled={cardIndex + 1 >= activeSession.cards.length}
              onClick={() => {
                setCardIndex((i) => Math.min(activeSession.cards.length - 1, i + 1));
                setFlipped(false);
              }}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-stone-300 text-sm font-medium disabled:opacity-40"
            >
              <span>Next Card</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
