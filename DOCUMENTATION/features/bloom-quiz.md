# Feature Guide: BLOOM QUIZ

## Backend Endpoints (`/api/v1/quiz`)

- `POST /generate` — Generate validated quiz grounded in manual text, Reader document, or Simplify result.
- `GET /quizzes`, `GET /quizzes/{quiz_id}`, `DELETE /quizzes/{quiz_id}` — List, view (learner-safe schema), and delete owned quizzes.
- `POST /quizzes/{quiz_id}/attempts`, `GET /attempts`, `GET /attempts/{attempt_id}` — Start and inspect attempts.
- `PUT /attempts/{attempt_id}/responses/{question_id}` — Save/skip/mark-for-review answers incrementally.
- `POST /attempts/{attempt_id}/resume` — Resume in-progress attempt cleanly.
- `POST /attempts/{attempt_id}/submit`, `GET /attempts/{attempt_id}/results` — Grade and reveal explanations & revision areas.
- `GET /history` — Attempt history and real average percentages.
- `GET /preferences`, `PUT /preferences` — Dyslexia-friendly quiz preferences.

## Testing

- Unit & API tests: `BLOOM_QUIZ/backend/tests/test_quiz_backend.py` (SQLite + `ControlledQuizAIProvider` + `UnconfiguredAIProvider`).
- Frontend tests: `BLOOM_QUIZ/frontend/src/tests/QuizWorkspace.test.tsx` (Vitest + mocked `fetch` + simulated `SpeechSynthesis`).
