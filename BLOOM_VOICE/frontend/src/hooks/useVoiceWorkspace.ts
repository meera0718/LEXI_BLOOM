import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError } from "@frontend/api/client";
import {
  completeVoiceSession,
  createVoiceSession,
  deleteVoiceSession,
  getVoicePreferences,
  getVoiceSession,
  listVoiceSessions,
  saveVoiceProgress,
  updateVoicePreferences,
} from "@bloom-voice/api/voiceApi";
import {
  type SpeechEngineAdapter,
  WebSpeechSynthesisAdapter,
} from "@bloom-voice/speech_engine/webSpeechAdapter";
import type {
  BrowserVoiceOption,
  VoicePlaybackStatus,
  VoicePreferenceUpdate,
  VoicePreferences,
  VoiceSession,
  VoiceTransfer,
} from "@bloom-voice/types/voice";
import { splitIntoSentences } from "@bloom-voice/utils/sentenceSplitter";

const DEFAULT_VOICE_PREFS: VoicePreferences = {
  id: "",
  user_id: "",
  preferred_voice_identifier: null,
  preferred_language: "en-US",
  speech_rate: 1.0,
  pitch: 1.0,
  volume: 1.0,
  auto_scroll: true,
  sentence_highlighting: true,
  auto_continue: true,
  created_at: "",
  updated_at: "",
};

export function useVoiceWorkspace(
  incomingTransfer?: VoiceTransfer | null,
  adapterOverride?: SpeechEngineAdapter
) {
  const adapterRef = useRef<SpeechEngineAdapter>(
    adapterOverride ?? new WebSpeechSynthesisAdapter()
  );

  const [sourceText, setSourceText] = useState(
    incomingTransfer?.source_text ?? ""
  );
  const [sessionTitle, setSessionTitle] = useState(
    incomingTransfer?.session_title ?? "Guided Listening Session"
  );
  const [sourceContext, setSourceContext] = useState<VoiceTransfer | null>(
    incomingTransfer ?? null
  );

  const [preferences, setPreferences] =
    useState<VoicePreferences>(DEFAULT_VOICE_PREFS);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);

  const [voices, setVoices] = useState<BrowserVoiceOption[]>([]);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [playbackStatus, setPlaybackStatus] =
    useState<VoicePlaybackStatus>("ready");
  const [currentSentenceIndex, setCurrentSentenceIndex] = useState(0);

  const [activeSession, setActiveSession] = useState<VoiceSession | null>(null);
  const [sessions, setSessions] = useState<VoiceSession[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const sentences = useMemo(() => splitIntoSentences(sourceText), [sourceText]);

  // Refs to read latest values inside async utterance callbacks
  const prefsRef = useRef(preferences);
  prefsRef.current = preferences;
  const sentencesRef = useRef(sentences);
  sentencesRef.current = sentences;
  const sessionRef = useRef(activeSession);
  sessionRef.current = activeSession;

  useEffect(() => {
    if (incomingTransfer) {
      adapterRef.current.cancel();
      setPlaybackStatus("ready");
      setCurrentSentenceIndex(0);
      setActiveSession(null);
      setSourceText(incomingTransfer.source_text);
      setSessionTitle(incomingTransfer.session_title);
      setSourceContext(incomingTransfer);
      setError(null);
    }
  }, [incomingTransfer]);

  useEffect(() => {
    const adapter = adapterRef.current;
    const supported = adapter.isSupported();
    setSpeechSupported(supported);
    if (supported) {
      setVoices(adapter.getVoices());
      const unsub = adapter.onVoicesChanged((updated) => setVoices(updated));
      return () => {
        unsub();
        adapter.cancel();
      };
    }
    return () => adapter.cancel();
  }, []);

  const refreshSessions = useCallback(async () => {
    setIsLoadingSessions(true);
    try {
      const res = await listVoiceSessions(1, 25);
      setSessions(res.items);
    } catch {
      // Surface API errors on explicit interactions
    } finally {
      setIsLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    void refreshSessions();
    getVoicePreferences()
      .then((prefs) => setPreferences(prefs))
      .catch(() => {
        // Keep safe defaults
      });
  }, [refreshSessions]);

  const syncProgressBackend = useCallback(
    async (
      sessionId: string,
      index: number,
      status: VoicePlaybackStatus,
      eventType?: string
    ) => {
      try {
        const updated = await saveVoiceProgress(sessionId, {
          current_sentence_index: index,
          playback_status: status,
          event_type: eventType,
        });
        setActiveSession(updated);
      } catch {
        // Non-blocking telemetry failure does not crash browser playback
      }
    },
    []
  );

  const speakAtIndex = useCallback(
    (index: number, sessionObj?: VoiceSession | null) => {
      const list = sentencesRef.current;
      if (list.length === 0) {
        setError("Enter or import text before starting playback.");
        setPlaybackStatus("stopped");
        return;
      }
      if (!adapterRef.current.isSupported()) {
        setError(
          "Your browser does not support Web Speech API synthesis. Try Chrome, Edge, or Safari."
        );
        setPlaybackStatus("stopped");
        return;
      }

      const clamped = Math.max(0, Math.min(index, list.length - 1));
      setCurrentSentenceIndex(clamped);
      setPlaybackStatus("playing");
      setError(null);

      const sess = sessionObj ?? sessionRef.current;
      if (sess) {
        void syncProgressBackend(
          sess.id,
          clamped,
          "playing",
          "sentence_changed"
        );
      }

      const p = prefsRef.current;
      adapterRef.current.speakSentence({
        text: list[clamped],
        voiceIdentifier: p.preferred_voice_identifier,
        language: p.preferred_language,
        rate: p.speech_rate,
        pitch: p.pitch,
        volume: p.volume,
        onEnd: () => {
          const nextIdx = clamped + 1;
          const total = sentencesRef.current.length;
          if (nextIdx < total && prefsRef.current.auto_continue) {
            speakAtIndex(nextIdx, sess);
          } else if (nextIdx >= total) {
            setPlaybackStatus("completed");
            if (sess) {
              void completeVoiceSession(sess.id)
                .then((done) => {
                  setActiveSession(done);
                  void refreshSessions();
                })
                .catch(() => {});
            }
          } else {
            setPlaybackStatus("paused");
          }
        },
        onError: (msg) => {
          setError(msg);
          setPlaybackStatus("stopped");
        },
      });
    },
    [refreshSessions, syncProgressBackend]
  );

  const ensureSessionAndPlay = useCallback(
    async (startIndex = currentSentenceIndex) => {
      if (sentences.length === 0) {
        setError("Please add text or import a passage first.");
        return;
      }
      let sess = activeSession;
      if (!sess || sess.total_sentences !== sentences.length) {
        try {
          sess = await createVoiceSession({
            source_type: sourceContext?.source_type ?? "text",
            source_document_id: sourceContext?.source_document_id ?? null,
            source_result_id: sourceContext?.source_result_id ?? null,
            source_page_number: sourceContext?.source_page_number ?? null,
            session_title: sessionTitle.trim() || "Guided Listening Session",
            total_sentences: sentences.length,
          });
          setActiveSession(sess);
          void refreshSessions();
        } catch (err) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Unable to create listening session."
          );
          return;
        }
      }
      speakAtIndex(startIndex, sess);
    },
    [
      activeSession,
      currentSentenceIndex,
      refreshSessions,
      sentences.length,
      sessionTitle,
      sourceContext,
      speakAtIndex,
    ]
  );

  const handlePause = useCallback(() => {
    adapterRef.current.pause();
    setPlaybackStatus("paused");
    if (activeSession) {
      void syncProgressBackend(
        activeSession.id,
        currentSentenceIndex,
        "paused",
        "paused"
      );
    }
  }, [activeSession, currentSentenceIndex, syncProgressBackend]);

  const handleResume = useCallback(() => {
    if (playbackStatus === "paused") {
      adapterRef.current.resume();
      setPlaybackStatus("playing");
      if (activeSession) {
        void syncProgressBackend(
          activeSession.id,
          currentSentenceIndex,
          "playing",
          "resumed"
        );
      }
    } else {
      void ensureSessionAndPlay(currentSentenceIndex);
    }
  }, [
    activeSession,
    currentSentenceIndex,
    ensureSessionAndPlay,
    playbackStatus,
    syncProgressBackend,
  ]);

  const handleStop = useCallback(() => {
    adapterRef.current.cancel();
    setPlaybackStatus("stopped");
    if (activeSession) {
      void syncProgressBackend(
        activeSession.id,
        currentSentenceIndex,
        "stopped",
        "stopped"
      );
    }
  }, [activeSession, currentSentenceIndex, syncProgressBackend]);

  const handleRepeatSentence = useCallback(() => {
    void ensureSessionAndPlay(currentSentenceIndex);
  }, [currentSentenceIndex, ensureSessionAndPlay]);

  const handlePreviousSentence = useCallback(() => {
    const prevIdx = Math.max(0, currentSentenceIndex - 1);
    setCurrentSentenceIndex(prevIdx);
    if (playbackStatus === "playing") {
      void ensureSessionAndPlay(prevIdx);
    }
  }, [currentSentenceIndex, ensureSessionAndPlay, playbackStatus]);

  const handleNextSentence = useCallback(() => {
    const nextIdx = Math.min(Math.max(0, sentences.length - 1), currentSentenceIndex + 1);
    setCurrentSentenceIndex(nextIdx);
    if (playbackStatus === "playing") {
      void ensureSessionAndPlay(nextIdx);
    }
  }, [currentSentenceIndex, ensureSessionAndPlay, playbackStatus, sentences.length]);

  const handleSelectSentence = useCallback(
    (idx: number) => {
      setCurrentSentenceIndex(idx);
      void ensureSessionAndPlay(idx);
    },
    [ensureSessionAndPlay]
  );

  const handleUpdatePreferences = useCallback(
    async (patch: VoicePreferenceUpdate) => {
      setPreferences((prev) => ({ ...prev, ...patch }));
      setIsSavingPrefs(true);
      try {
        const saved = await updateVoicePreferences(patch);
        setPreferences(saved);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Failed to save listening preferences."
        );
      } finally {
        setIsSavingPrefs(false);
      }
    },
    []
  );

  const handleLoadSession = useCallback(async (sessionId: string) => {
    adapterRef.current.cancel();
    setError(null);
    try {
      const loaded = await getVoiceSession(sessionId);
      setActiveSession(loaded);
      setSessionTitle(loaded.session_title);
      setCurrentSentenceIndex(loaded.current_sentence_index);
      setPlaybackStatus("ready");
      if (loaded.resolved_text) {
        setSourceText(loaded.resolved_text);
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load listening session."
      );
    }
  }, []);

  const handleDeleteSession = useCallback(
    async (sessionId: string) => {
      try {
        await deleteVoiceSession(sessionId);
        if (activeSession?.id === sessionId) {
          adapterRef.current.cancel();
          setActiveSession(null);
          setPlaybackStatus("ready");
        }
        await refreshSessions();
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : "Failed to delete listening session."
        );
      }
    },
    [activeSession?.id, refreshSessions]
  );

  return {
    sourceText,
    setSourceText,
    sessionTitle,
    setSessionTitle,
    sourceContext,
    sentences,
    currentSentenceIndex,
    playbackStatus,
    speechSupported,
    voices,
    preferences,
    isSavingPrefs,
    activeSession,
    sessions,
    isLoadingSessions,
    error,
    setError,
    handlePlay: () => void ensureSessionAndPlay(currentSentenceIndex),
    handlePause,
    handleResume,
    handleStop,
    handleRepeatSentence,
    handlePreviousSentence,
    handleNextSentence,
    handleSelectSentence,
    handleUpdatePreferences,
    handleLoadSession,
    handleDeleteSession,
  };
}
