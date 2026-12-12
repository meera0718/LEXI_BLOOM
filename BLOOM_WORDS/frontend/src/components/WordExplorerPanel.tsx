import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Network,
  RotateCcw,
  Save,
  Search,
  Volume2,
} from "lucide-react";

import { WebSpeechSynthesisAdapter } from "@bloom-voice/speech_engine/webSpeechAdapter";
import type { BrowserVoiceOption } from "@bloom-voice/types/voice";
import type {
  VocabularyCollection,
  VocabularyEntry,
  VocabularySourceType,
} from "@bloom-words/types/words";

interface WordExplorerPanelProps {
  entry: VocabularyEntry | null;
  collections: VocabularyCollection[];
  initialWord?: string;
  initialContext?: string;
  initialSourceType?: VocabularySourceType;
  exploring: boolean;
  onExplore: (payload: {
    word: string;
    context_sentence?: string;
    language: string;
    source_type: VocabularySourceType;
  }) => Promise<void>;
  onToggleSave: (entryId: string, nextSaved: boolean) => Promise<void>;
  onUpdateEntry: (
    entryId: string,
    patch: { personal_notes?: string; is_difficult?: boolean }
  ) => Promise<void>;
  onAttachCollection: (collectionId: string, entryId: string) => Promise<void>;
  onVisualizeWordWeb: (entry: VocabularyEntry) => void;
}

export const WordExplorerPanel: React.FC<WordExplorerPanelProps> = ({
  entry,
  collections,
  initialWord = "",
  initialContext = "",
  initialSourceType = "manual",
  exploring,
  onExplore,
  onToggleSave,
  onUpdateEntry,
  onAttachCollection,
  onVisualizeWordWeb,
}) => {
  const speechRef = useRef<WebSpeechSynthesisAdapter>(new WebSpeechSynthesisAdapter());
  const [wordInput, setWordInput] = useState(entry?.word ?? initialWord);
  const [contextInput, setContextInput] = useState(
    entry?.context_sentence ?? initialContext
  );
  const [language, setLanguage] = useState(entry?.language ?? "English");
  const [notesDraft, setNotesDraft] = useState(entry?.personal_notes ?? "");
  const [selectedCollectionId, setSelectedCollectionId] = useState("");
  const [speechStatus, setSpeechStatus] = useState<string | null>(null);
  const [voices, setVoices] = useState<BrowserVoiceOption[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState<string>("");
  const [speechRate, setSpeechRate] = useState<number>(0.85);
  const [notesSavedNotice, setNotesSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (entry) {
      setWordInput(entry.word);
      setContextInput(entry.context_sentence ?? "");
      setNotesDraft(entry.personal_notes ?? "");
      setNotesSavedNotice(null);
    }
  }, [entry?.id]);

  useEffect(() => {
    const adapter = speechRef.current;
    if (adapter.isSupported()) {
      setVoices(adapter.getVoices());
    }
    const unsubscribe = adapter.onVoicesChanged((loaded) => {
      setVoices(loaded);
    });
    return () => {
      unsubscribe();
      adapter.cancel();
    };
  }, []);

  const speak = (text: string) => {
    const adapter = speechRef.current;
    if (!adapter.isSupported()) {
      setSpeechStatus("Browser SpeechSynthesis is unavailable on this device.");
      return;
    }
    setSpeechStatus(null);
    adapter.speakSentence({
      text,
      voiceIdentifier: selectedVoiceUri || undefined,
      rate: speechRate,
      pitch: 1.0,
      volume: 1.0,
      onEnd: () => setSpeechStatus(null),
      onError: (msg) => setSpeechStatus(msg),
    });
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!wordInput.trim()) return;
          void onExplore({
            word: wordInput.trim(),
            context_sentence: contextInput.trim() || undefined,
            language,
            source_type: initialSourceType,
          });
        }}
        className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <label className="block space-y-1 md:col-span-2">
            <span className="text-xs font-semibold text-stone-700">Word or Phrase</span>
            <input
              type="text"
              value={wordInput}
              onChange={(e) => setWordInput(e.target.value)}
              placeholder="Enter a word or phrase..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm text-stone-900"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-stone-700">Language</span>
            <input
              type="text"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm text-stone-900"
            />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={exploring || !wordInput.trim()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-violet-800 text-white text-sm font-semibold hover:bg-violet-900 disabled:opacity-60"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>{exploring ? "Exploring..." : "Explore"}</span>
            </button>
          </div>
        </div>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-stone-700">
            Surrounding Context Sentence (preserved without altering original phrasing)
          </span>
          <textarea
            rows={2}
            value={contextInput}
            onChange={(e) => setContextInput(e.target.value)}
            placeholder="Paste the sentence where you encountered this word..."
            className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm text-stone-900"
          />
        </label>
      </form>

      {!entry ? (
        <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-8 text-center">
          <p className="text-base font-semibold text-stone-800">
            Search any word above to see syllables, plain-language meaning, and examples
          </p>
        </div>
      ) : (
        <div className="bg-bloom-paper rounded-2xl border border-bloom-border p-6 shadow-sm space-y-6">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-bloom-border pb-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-3xl font-bold text-bloom-ink tracking-wide">
                  {entry.word}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-bloom-lavender/45 text-bloom-ink text-xs font-semibold">
                  {entry.part_of_speech}
                </span>
                {entry.difficulty_level && (
                  <span className="px-2.5 py-0.5 rounded-full bg-bloom-sky/60 text-bloom-ink text-xs font-semibold capitalize">
                    {entry.difficulty_level}
                  </span>
                )}
                <span className="px-2.5 py-0.5 rounded-full bg-bloom-sand text-bloom-muted text-xs font-semibold">
                  {entry.syllable_breakdown.syllable_count} syllables
                </span>
              </div>

              {entry.syllable_breakdown.syllables?.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5" aria-label="Syllable breakdown">
                  {entry.syllable_breakdown.syllables.map((syl, idx) => {
                    const isStressed = idx === entry.syllable_breakdown.stressed_index;
                    return (
                      <React.Fragment key={`${syl}-${idx}`}>
                        {idx > 0 && (
                          <span className="text-bloom-muted font-bold select-none" aria-hidden="true">
                            ·
                          </span>
                        )}
                        <span
                          className={`px-2.5 py-1 rounded-lg text-base font-semibold tracking-wide border ${
                            isStressed
                              ? "bg-bloom-lavender/50 border-bloom-teal text-bloom-ink underline decoration-2 underline-offset-4"
                              : "bg-bloom-sand/60 border-bloom-border text-bloom-ink"
                          }`}
                          title={isStressed ? "Primary stressed syllable" : undefined}
                        >
                          {syl}
                        </span>
                      </React.Fragment>
                    );
                  })}
                </div>
              )}

              <p className="text-sm font-semibold text-bloom-teal-dark tracking-wider">
                {entry.syllable_breakdown.segmented_display}
                {entry.syllable_breakdown.stressed_syllable && (
                  <span className="ml-3 text-xs font-medium text-bloom-muted">
                    Stress: <strong className="text-bloom-ink">{entry.syllable_breakdown.stressed_syllable}</strong>
                  </span>
                )}
              </p>

              <p className="text-xs text-bloom-muted">
                Pronunciation guide:{" "}
                <strong className="text-bloom-ink">
                  {entry.pronunciation_metadata.pronunciation_guide}
                </strong>
                {entry.syllable_breakdown.is_approximation && entry.syllable_breakdown.limitation_note
                  ? ` · ${entry.syllable_breakdown.limitation_note}`
                  : ""}
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    speak(entry.pronunciation_metadata?.tts_text || entry.word)
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-bloom-border bg-bloom-paper text-sm font-semibold text-bloom-ink hover:bg-bloom-sand/60"
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  <span>Pronounce</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    speak(`${entry.pronunciation_metadata?.tts_text || entry.word}. ${entry.simple_definition}`)
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-bloom-border bg-bloom-paper text-sm font-semibold text-bloom-ink hover:bg-bloom-sand/60"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Replay With Meaning</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onToggleSave(entry.id, !entry.is_saved)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border ${
                    entry.is_saved
                      ? "bg-bloom-teal text-white border-bloom-teal-dark"
                      : "bg-bloom-paper text-bloom-ink border-bloom-border hover:bg-bloom-sand/60"
                  }`}
                >
                  {entry.is_saved ? (
                    <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Bookmark className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{entry.is_saved ? "Saved in Bank" : "Save Word"}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateEntry(entry.id, { is_difficult: !entry.is_difficult })
                  }
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold border ${
                    entry.is_difficult
                      ? "bg-amber-200 border-amber-400 text-amber-950"
                      : "bg-bloom-paper border-bloom-border text-bloom-muted hover:bg-bloom-sand/60"
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                  <span>{entry.is_difficult ? "Marked Difficult" : "Mark Difficult"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onVisualizeWordWeb(entry)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-300 bg-bloom-sky/45 text-bloom-ink text-sm font-semibold hover:bg-bloom-sky/75"
                >
                  <Network className="w-4 h-4" aria-hidden="true" />
                  <span>Visualize Word Web</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-bloom-muted">
                <label className="inline-flex items-center gap-1.5">
                  <span>Speed</span>
                  <select
                    aria-label="Pronunciation speed"
                    value={speechRate}
                    onChange={(e) => setSpeechRate(Number(e.target.value))}
                    className="px-2 py-1 rounded-lg border border-bloom-border bg-bloom-paper text-bloom-ink"
                  >
                    <option value={0.7}>Slow (0.7x)</option>
                    <option value={0.85}>Clear (0.85x)</option>
                    <option value={1.0}>Normal (1.0x)</option>
                  </select>
                </label>
                {voices.length > 0 && (
                  <label className="inline-flex items-center gap-1.5">
                    <span>Voice</span>
                    <select
                      aria-label="Pronunciation voice"
                      value={selectedVoiceUri}
                      onChange={(e) => setSelectedVoiceUri(e.target.value)}
                      className="max-w-[180px] px-2 py-1 rounded-lg border border-bloom-border bg-bloom-paper text-bloom-ink"
                    >
                      <option value="">System Default</option>
                      {voices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </div>
          </div>

          {speechStatus && (
            <p
              role="status"
              className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2"
            >
              {speechStatus}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2 rounded-xl bg-bloom-sand/45 border border-bloom-border p-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-bloom-muted">
                Simple Definition
              </h3>
              <p className="text-base text-bloom-ink leading-relaxed">
                {entry.simple_definition}
              </p>
              <h4 className="text-xs font-bold uppercase tracking-wider text-bloom-muted pt-2">
                Detailed Explanation
              </h4>
              <p className="text-sm text-bloom-ink leading-relaxed">
                {entry.detailed_definition}
              </p>
            </div>

            <div className="space-y-2 rounded-xl bg-bloom-lavender/30 border border-bloom-border p-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-bloom-ink">
                Meaning in Context
              </h3>
              {entry.context_sentence && (
                <blockquote className="text-sm italic text-bloom-ink border-l-4 border-bloom-teal pl-3">
                  “{entry.context_sentence}”
                </blockquote>
              )}
              <p className="text-sm text-bloom-ink leading-relaxed">
                {entry.context_meaning}
              </p>
              {entry.simpler_sentence && (
                <p className="text-xs text-bloom-muted">
                  <strong className="text-bloom-ink">Simpler version:</strong>{" "}
                  {entry.simpler_sentence}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl border border-bloom-border p-4 space-y-2 bg-bloom-paper">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-bloom-muted">
                  Example Sentences
                </h3>
                {(entry.example_sentences.simple || entry.example_sentences.everyday) && (
                  <button
                    type="button"
                    onClick={() =>
                      speak(
                        entry.example_sentences.simple ||
                          entry.example_sentences.everyday ||
                          entry.word
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-bloom-border text-xs font-semibold text-bloom-ink hover:bg-bloom-sand/60"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hear Example</span>
                  </button>
                )}
              </div>
              <p className="text-sm text-bloom-ink">
                <strong>Simple:</strong> {entry.example_sentences.simple}
              </p>
              <p className="text-sm text-bloom-ink">
                <strong>Everyday:</strong> {entry.example_sentences.everyday}
              </p>
              <p className="text-sm text-bloom-ink">
                <strong>In Context:</strong> {entry.example_sentences.context_specific}
              </p>
            </div>

            <div className="rounded-xl border border-bloom-border p-4 space-y-2 bg-bloom-paper">
              <h3 className="text-xs font-bold uppercase tracking-wider text-bloom-muted">
                Word Building & Related Words
              </h3>
              <p className="text-sm text-bloom-ink">
                <strong>Root:</strong> {entry.word_forms.root_word || "N/A"} ·{" "}
                <strong>Prefix:</strong> {entry.word_forms.prefix || "None"} ·{" "}
                <strong>Suffix:</strong> {entry.word_forms.suffix || "None"}
              </p>
              {!!entry.word_forms.synonyms?.length && (
                <p className="text-sm text-bloom-ink">
                  <strong>Synonyms:</strong> {entry.word_forms.synonyms.join(", ")}
                </p>
              )}
              {!!entry.word_forms.antonyms?.length && (
                <p className="text-sm text-bloom-ink">
                  <strong>Antonyms:</strong> {entry.word_forms.antonyms.join(", ")}
                </p>
              )}
              {!!entry.learning_tips.related_vocabulary?.length && (
                <div className="pt-1 space-y-1">
                  <p className="text-xs font-semibold text-bloom-muted">Related Vocabulary:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {entry.learning_tips.related_vocabulary.slice(0, 5).map((rel) => (
                      <button
                        key={rel}
                        type="button"
                        disabled={exploring}
                        onClick={() =>
                          void onExplore({
                            word: rel,
                            language,
                            source_type: "manual",
                          })
                        }
                        className="px-2 py-0.5 rounded-full bg-bloom-sand/75 border border-bloom-border text-xs font-medium text-bloom-ink hover:bg-bloom-sky/45"
                      >
                        {rel}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-bloom-border p-4 space-y-2 bg-bloom-paper">
              <h3 className="text-xs font-bold uppercase tracking-wider text-bloom-muted">
                Memory & Learning Tips
              </h3>
              <p className="text-sm text-bloom-ink">
                {entry.learning_tips.memory_aid || "Break the word into its sound beats."}
              </p>
              {entry.learning_tips.common_usage_mistakes && (
                <p className="text-xs text-bloom-muted">
                  <strong className="text-bloom-ink">Watch out:</strong>{" "}
                  {entry.learning_tips.common_usage_mistakes}
                </p>
              )}
              {entry.learning_tips.word_association && (
                <p className="text-xs text-bloom-muted">
                  <strong className="text-bloom-ink">Association:</strong>{" "}
                  {entry.learning_tips.word_association}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-bloom-border">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-bloom-ink">
                Personal Notes
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Write your own memory cue..."
                  className="flex-1 px-3 py-2 rounded-xl border border-bloom-border bg-bloom-paper text-sm text-bloom-ink"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateEntry(entry.id, { personal_notes: notesDraft });
                    setNotesSavedNotice("Notes saved.");
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-bloom-teal text-white text-sm font-semibold hover:bg-bloom-teal-dark"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>Save Notes</span>
                </button>
              </div>
              {notesSavedNotice && (
                <p className="text-xs text-bloom-teal-dark font-medium">{notesSavedNotice}</p>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-stone-700">
                Add to Collection
              </label>
              <div className="flex gap-2">
                <select
                  aria-label="Choose vocabulary collection"
                  value={selectedCollectionId}
                  onChange={(e) => setSelectedCollectionId(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm"
                >
                  <option value="">-- Select collection --</option>
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.entry_count})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedCollectionId}
                  onClick={() => void onAttachCollection(selectedCollectionId, entry.id)}
                  className="px-4 py-2 rounded-xl border border-stone-300 text-sm font-semibold text-stone-800 hover:bg-stone-100 disabled:opacity-50"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
