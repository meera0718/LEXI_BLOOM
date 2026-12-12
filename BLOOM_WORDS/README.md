# BLOOM WORDS

Contextual vocabulary learning, syllable analysis, personal vocabulary bank, and flashcard module for **LEXI BLOOM**.

## Ownership & Architecture

- `BLOOM_WORDS/backend/` — SQLAlchemy models (`vocabulary_entries`, `vocabulary_collections`, `vocabulary_collection_items`, `vocabulary_flashcard_sessions`, `vocabulary_reviews`, `vocabulary_preferences`), syllable utilities, validators, AI exploration prompt builders, spaced review scheduler, and FastAPI router mounted at `/api/v1/words`.
- `BLOOM_WORDS/frontend/` — React/TypeScript workspace (`WordsDashboard`, `WordExplorerPanel`, `VocabularyBankPanel`, `FlashcardsWorkspace`, `WordsWorkspacePage`) mounted at `/words` via `FRONTEND/`.
- Central migrations live in `DATABASE/migrations/`.

## Implemented Capabilities & Transparency

1. **Contextual Word Exploration**: Explains meaning in the exact preserved source sentence, simple/detailed definitions, simpler sentence phrasing, three example sentences, word forms (root, prefix, suffix, synonyms, antonyms), and memory aids.
2. **Language-Aware Syllable Segmentation**: Uses deterministic English heuristic syllabification (`BLOOM_WORDS/backend/utils/syllables.py`) and explicitly labels results with `is_approximation: true` and limitation notes (rather than claiming dictionary authority).
3. **Honest Pronunciation & Voice Integration**: Returns `phonetic_transcription: null`, `ipa_available: false`, and `audio_available: false` unless a real provider is configured, delegating spoken pronunciation to `BLOOM VOICE` `WebSpeechSynthesisAdapter` (`SpeechSynthesis`).
4. **Vocabulary Bank & Collections**: Save/unsave words, mark difficult words, edit personal notes, filter/search saved words, and group entries into custom collections.
5. **Flashcards & Spaced Review Scheduling**: Supports filtered/shuffled persistent sessions and progressive spaced intervals (`needs_practice` -> 1 day; `known` -> 1, 3, 7, 14, 30 days) with real database statistics.
