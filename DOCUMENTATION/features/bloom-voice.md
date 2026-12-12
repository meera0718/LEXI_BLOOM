# Feature Specification: BLOOM VOICE (Version 1)

- **API Mount:** `/api/v1/voice/*` (`GET/PUT /preferences`, `POST/GET/PATCH/DELETE /sessions`, `PUT /sessions/{id}/progress`, `POST /sessions/{id}/complete`).
- **Database Tables:** `voice_preferences`, `voice_sessions`, `voice_session_events` (migration `b4933fb98ff2`).
- **Speech Engine:** `WebSpeechSynthesisAdapter` (`BLOOM_VOICE/frontend/src/speech_engine/webSpeechAdapter.ts`) handling `voiceschanged`, play/pause/resume/stop, sentence progression, and cleanup on navigation.
- **Integration:** Accepts passages from `BLOOM_READER` and `BLOOM_SIMPLIFY` and resolves source text via authorized services without duplicating document storage.
