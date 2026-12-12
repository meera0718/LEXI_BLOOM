# Feature Guide: BLOOM WORDS

## Backend Endpoints (`/api/v1/words`)

- `POST /explore`, `GET /explore/{entry_id}` — Contextual word exploration & retrieval.
- `GET /search` — Search across saved/explored vocabulary entries.
- `POST /entries`, `GET /entries`, `GET/PATCH/DELETE /entries/{entry_id}`, `POST /entries/{entry_id}/save` — Vocabulary bank & notes CRUD.
- `GET/POST /collections`, `PATCH/DELETE /collections/{collection_id}`, `POST/DELETE /collections/{collection_id}/entries` — Vocabulary collections.
- `GET /flashcards`, `POST /flashcards/sessions`, `GET /flashcards/sessions/{session_id}`, `POST /flashcards/sessions/{session_id}/review` — Persistent flashcard practice & review recording.
- `POST /reviews`, `GET /reviews/due`, `GET /statistics` — Spaced repetition schedule & real DB statistics.
- `GET /preferences`, `PUT /preferences` — Vocabulary preferences.

## Testing

- Unit & API tests: `BLOOM_WORDS/backend/tests/test_words_backend.py` (SQLite + `ControlledWordsAIProvider` + `UnconfiguredAIProvider`).
- Frontend tests: `BLOOM_WORDS/frontend/src/tests/WordsWorkspace.test.tsx` (Vitest + mocked `fetch` + simulated `SpeechSynthesis`).
