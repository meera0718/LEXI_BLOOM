# BLOOM_VOICE — Text-to-Speech & Audio Learning

## Current Implementation Status
- **Backend (`BLOOM_VOICE/backend/`):** **Implemented (Version 1)** — Preferences (`voice_preferences`), listening sessions (`voice_sessions`), meaningful playback events (`voice_session_events`), authorized Reader/Simplify source resolution, and REST endpoints under `/api/v1/voice/*`.
- **Frontend (`BLOOM_VOICE/frontend/`):** **Implemented (Version 1)** — Isolated `WebSpeechSynthesisAdapter` (`speech_engine/`), sentence-by-sentence playback & highlighting, speed presets (`Very slow`, `Slow`, `Normal`, `Fast`, custom slider), pitch/volume sliders, live browser voice discovery (`voiceschanged`), session resume/history, and Reader/Simplify handoff.

## Compatibility Notes
- Uses browser Web Speech API (`window.speechSynthesis`). Browser audio voices depend on the user's OS and browser; if unsupported, the UI shows an explicit compatibility message without faking playback.
