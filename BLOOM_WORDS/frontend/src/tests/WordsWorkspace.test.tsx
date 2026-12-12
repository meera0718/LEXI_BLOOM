import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WordsWorkspacePage } from "@bloom-words/pages/WordsWorkspacePage";

const SAMPLE_ENTRY = {
  id: "word-1",
  user_id: "u1",
  word: "photosynthesis",
  normalized_word: "photosynthesis",
  language: "English",
  part_of_speech: "noun",
  simple_definition: "How plants turn sunlight into food.",
  detailed_definition: "Process in chloroplasts converting sunlight, water, and CO2 into glucose.",
  context_sentence: "Leaves perform photosynthesis during sunny days.",
  context_meaning: "Describes green leaves creating sugar food using daylight.",
  context_explanation: {
    meaning_in_context: "Describes green leaves creating sugar food using daylight.",
    why_used_here: "Explains the plant energy process.",
    simpler_sentence: "Leaves use sunlight to make plant food.",
    has_multiple_meanings: false,
    original_sentence_preserved: "Leaves perform photosynthesis during sunny days.",
  },
  simpler_sentence: "Leaves use sunlight to make plant food.",
  alternative_meanings: [],
  example_sentences: {
    simple: "Plants need light for photosynthesis.",
    everyday: "Garden leaves run photosynthesis every morning.",
    context_specific: "During photosynthesis, leaves capture sunlight.",
  },
  pronunciation_metadata: {
    pronunciation_guide: "foh-toh-SIN-thuh-sis",
    phonetic_transcription: null,
    ipa_available: false,
    audio_available: false,
    tts_provider: "bloom_voice_client_tts",
    tts_text: "photosynthesis",
    language: "English",
    note: "Runs in browser via BLOOM VOICE.",
  },
  syllable_breakdown: {
    syllables: ["pho", "to", "syn", "the", "sis"],
    syllable_count: 5,
    segmented_display: "pho · to · syn · the · sis",
    is_approximation: true,
    method: "rule_based_english_heuristic",
    pronunciation_guidance: "Read smoothly in 5 beats.",
    limitation_note: "Heuristic approximation only.",
  },
  word_forms: {
    root_word: "synth",
    prefix: "photo-",
    suffix: "-sis",
    related_forms: ["photosynthetic"],
    inflections: [],
    synonyms: ["carbon fixation"],
    antonyms: [],
  },
  learning_tips: {
    memory_aid: "Photo means light.",
    word_association: "Sun + leaf food",
    common_usage_mistakes: null,
    related_vocabulary: ["chlorophyll"],
  },
  category: "science",
  difficulty_level: "intermediate",
  is_saved: false,
  is_difficult: false,
  review_status: "new",
  personal_notes: null,
  source_type: "manual",
  source_document_id: null,
  source_result_id: null,
  source_quiz_id: null,
  source_page_number: null,
  source_reference_metadata: {},
  review_count: 0,
  correct_streak: 0,
  next_review_at: "2026-12-11T00:00:00Z",
  last_reviewed_at: null,
  collection_ids: [],
  created_at: "2026-12-11T00:00:00Z",
  updated_at: "2026-12-11T00:00:00Z",
};

describe("BLOOM WORDS Frontend Workspace", () => {
  beforeEach(() => {
    window.localStorage.setItem("lexi_bloom_access_token", "test-token");
    vi.restoreAllMocks();
  });

  it("explores word with syllables, pronounces via SpeechSynthesis, saves to bank, and runs flashcard review", async () => {
    const speakMock = vi.fn();
    class FakeUtterance {
      text: string;
      rate = 1;
      pitch = 1;
      volume = 1;
      lang = "en-US";
      voice: unknown = null;
      onend: (() => void) | null = null;
      onerror: ((ev: unknown) => void) | null = null;
      constructor(t: string) {
        this.text = t;
      }
    }
    vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [],
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      speak: speakMock,
      cancel: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
    });

    let currentEntry = { ...SAMPLE_ENTRY };
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/words/statistics")) {
        return new Response(
          JSON.stringify({
            total_explored: 1,
            total_saved: currentEntry.is_saved ? 1 : 0,
            difficult_count: 0,
            new_count: 1,
            learning_count: 0,
            needs_practice_count: 0,
            revisit_count: 0,
            known_count: 0,
            mastered_count: 0,
            due_for_review_count: 1,
            total_reviews_completed: 0,
            known_reviews_count: 0,
            needs_practice_reviews_count: 0,
            accuracy_percentage: 0,
            total_collections: 0,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/words/entries") && (!init?.method || init.method === "GET")) {
        return new Response(
          JSON.stringify({
            items: [currentEntry],
            pagination: { page: 1, page_size: 20, total_items: 1, total_pages: 1 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/words/reviews/due")) {
        return new Response(
          JSON.stringify({
            items: currentEntry.is_saved ? [currentEntry] : [],
            pagination: { page: 1, page_size: 20, total_items: 1, total_pages: 1 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/words/collections")) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/words/explore")) {
        return new Response(JSON.stringify(currentEntry), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/save")) {
        currentEntry = { ...currentEntry, is_saved: true };
        return new Response(JSON.stringify(currentEntry), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/words/flashcards/sessions")) {
        return new Response(
          JSON.stringify({
            id: "sess-1",
            user_id: "u1",
            title: "Flashcard Review",
            collection_id: null,
            entry_ids: [currentEntry.id],
            cards: [currentEntry],
            current_index: 0,
            reviewed_count: 0,
            known_count: 0,
            needs_practice_count: 0,
            shuffled: false,
            status: "in_progress",
            started_at: "2026-12-11T00:00:00Z",
            completed_at: null,
            created_at: "2026-12-11T00:00:00Z",
            updated_at: "2026-12-11T00:00:00Z",
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.endsWith("/review")) {
        return new Response(
          JSON.stringify({
            session: {
              id: "sess-1",
              user_id: "u1",
              title: "Flashcard Review",
              collection_id: null,
              entry_ids: [currentEntry.id],
              cards: [{ ...currentEntry, review_status: "learning" }],
              current_index: 0,
              reviewed_count: 1,
              known_count: 1,
              needs_practice_count: 0,
              shuffled: false,
              status: "completed",
              started_at: "2026-12-11T00:00:00Z",
              completed_at: "2026-12-11T00:01:00Z",
              created_at: "2026-12-11T00:00:00Z",
              updated_at: "2026-12-11T00:01:00Z",
            },
            review: {
              id: "rev-1",
              user_id: "u1",
              entry_id: currentEntry.id,
              session_id: "sess-1",
              outcome: "known",
              previous_status: "new",
              new_status: "learning",
              scheduled_interval_days: 1,
              next_review_at: "2026-12-12T00:00:00Z",
              response_time_ms: null,
              reviewed_at: "2026-12-11T00:01:00Z",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter>
        <WordsWorkspacePage />
      </MemoryRouter>
    );

    const user = userEvent.setup();
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/e\.g\., photosynthesis/i)).toBeInTheDocument();
    });

    await user.type(screen.getByPlaceholderText(/e\.g\., photosynthesis/i), "photosynthesis");
    await user.click(screen.getByRole("button", { name: /^explore word$/i }));

    await waitFor(() => {
      expect(screen.getByText(/pho · to · syn · the · sis/i)).toBeInTheDocument();
      expect(screen.getByText(/heuristic approximation only/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /^pronounce$/i }));
    expect(speakMock).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /^hear example$/i }));
    expect(speakMock).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole("button", { name: /^save word$/i }));
    await waitFor(() => {
      expect(screen.getByText(/saved in bank/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("tab", { name: /flashcards/i }));
    await user.click(screen.getByRole("button", { name: /start flashcard session/i }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /reveal answer/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /reveal answer/i }));
    await user.click(screen.getByRole("button", { name: /mark as known/i }));

    await waitFor(() => {
      expect(screen.getByText(/flashcard session complete/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("tab", { name: /vocabulary bank/i }));
    await user.click(screen.getByRole("button", { name: /^delete word photosynthesis$/i }));
    expect(screen.getByRole("button", { name: /^confirm remove$/i })).toBeInTheDocument();
  });

  it("offers retry recovery when exploration fails initially", async () => {
    let attempts = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/words/statistics")) {
        return new Response(
          JSON.stringify({
            total_explored: 0,
            total_saved: 0,
            difficult_count: 0,
            new_count: 0,
            learning_count: 0,
            needs_practice_count: 0,
            revisit_count: 0,
            known_count: 0,
            mastered_count: 0,
            due_for_review_count: 0,
            total_reviews_completed: 0,
            known_reviews_count: 0,
            needs_practice_reviews_count: 0,
            accuracy_percentage: 0,
            total_collections: 0,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (
        url.includes("/words/entries") ||
        url.includes("/words/reviews/due") ||
        url.includes("/words/collections")
      ) {
        return new Response(
          JSON.stringify({
            items: [],
            pagination: { page: 1, page_size: 20, total_items: 0, total_pages: 1 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.endsWith("/words/explore") && init?.method === "POST") {
        attempts += 1;
        if (attempts === 1) {
          return new Response(
            JSON.stringify({
              error: true,
              error_code: "AI_PROVIDER_ERROR",
              message: "Temporary AI provider issue.",
            }),
            { status: 502, headers: { "Content-Type": "application/json" } }
          );
        }
        return new Response(
          JSON.stringify({
            ...SAMPLE_ENTRY,
            id: "word-beautiful",
            word: "beautiful",
            syllable_breakdown: {
              syllables: ["beau", "ti", "ful"],
              syllable_count: 3,
              segmented_display: "beau · ti · ful",
              stressed_syllable: "beau",
              stressed_index: 0,
              is_approximation: true,
              method: "pronunciation_dictionary_pattern",
              pronunciation_guidance: "Read in 3 beats.",
              limitation_note: "Pronunciation-guided breakdown; stress marks primary beat.",
            },
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter>
        <WordsWorkspacePage />
      </MemoryRouter>
    );

    const user = userEvent.setup();
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/e\.g\., photosynthesis/i)).toBeInTheDocument();
    });

    await user.type(screen.getByPlaceholderText(/e\.g\., photosynthesis/i), "beautiful");
    await user.click(screen.getByRole("button", { name: /^explore word$/i }));

    await waitFor(() => {
      expect(screen.getByText(/temporary ai provider issue/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /^retry$/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /^retry$/i }));

    await waitFor(() => {
      expect(screen.getByText(/beau · ti · ful/i)).toBeInTheDocument();
    });
  });
});
