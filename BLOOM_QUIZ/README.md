# BLOOM QUIZ

Dyslexia-friendly active-recall assessment module for **LEXI BLOOM**.

## Ownership & Architecture

- `BLOOM_QUIZ/backend/` — SQLAlchemy models (`quizzes`, `quiz_questions`, `quiz_attempts`, `quiz_responses`, `quiz_preferences`), Pydantic schemas, validators, AI prompt builders, evaluation/adaptive difficulty services, and FastAPI router mounted at `/api/v1/quiz`.
- `BLOOM_QUIZ/frontend/` — React/TypeScript workspace (`QuizDashboard`, `QuizCreatorPanel`, `QuizPlayer`, `QuizResultsView`, `QuizHistoryPanel`, `QuizWorkspacePage`) mounted at `/quiz` via `FRONTEND/`.
- Central migrations live in `DATABASE/migrations/`.

## Implemented Capabilities

1. **5 Question Formats**: `multiple_choice`, `true_false`, `fill_in_the_blank`, `short_answer`, and `matching`.
2. **Difficulty & Bounded Adaptive Progression**: Supports `easy`, `medium`, `hard`, and `adaptive` (+1 level after 2 consecutive correct answers, -1 level after 2 consecutive incorrect answers, bounded strictly between `easy` and `hard`).
3. **Answer Hiding Prior to Submission**: `correct_answer`, `accepted_answers`, and unrevealed answers are excluded from learner quiz/attempt payloads until evaluation/submission.
4. **Short Answer Evaluation**: Uses structured AI grading (`AI_ENGINE`) checking essential concepts, with transparent concept-coverage rubric fallback when offline.
5. **Cross-Feature Integration**: Accepts source content from `BLOOM READER` and `BLOOM SIMPLIFY`, reads questions/options/feedback aloud via `BLOOM VOICE` `WebSpeechSynthesisAdapter`, and transfers terms to `BLOOM WORDS` or revision topics to `BLOOM VISUAL`.
