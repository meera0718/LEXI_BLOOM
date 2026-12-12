import React, { useState } from "react";
import { useLocation } from "react-router-dom";
import { FileEdit, Headphones, Trash2 } from "lucide-react";
import { PlaybackControls } from "@bloom-voice/components/PlaybackControls";
import { VoiceSettingsPanel } from "@bloom-voice/components/VoiceSettingsPanel";
import { VoiceTextDisplay } from "@bloom-voice/components/VoiceTextDisplay";
import { useVoiceWorkspace } from "@bloom-voice/hooks/useVoiceWorkspace";
import type { VoiceTransfer } from "@bloom-voice/types/voice";
import { StateNotice, WorkspaceHeader } from "@frontend/components/ui/WorkspacePrimitives";
import { useDashboardLayout } from "@frontend/contexts/AppearanceContext";

export const VoiceWorkspacePage: React.FC = () => {
  const location = useLocation();
  const transfer =
    (location.state as { voiceTransfer?: VoiceTransfer } | null)
      ?.voiceTransfer ?? null;

  const { layoutMode, orderedSectionIds, isVisible } = useDashboardLayout("voice");
  const [showSourceInput, setShowSourceInput] = useState(true);

  const {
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
    sessions,
    isLoadingSessions,
    error,
    handlePlay,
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
  } = useVoiceWorkspace(transfer);

  const hasSidebar = isVisible("voice_settings") || isVisible("recent_sessions");

  const renderPrimaryBlock = (id: string) => {
    if (!isVisible(id)) return null;
    if (id === "playback_panel") {
      return (
        <div key="playback_panel" className="space-y-5">
          <PlaybackControls
            playbackStatus={playbackStatus}
            totalSentences={sentences.length}
            currentSentenceIndex={currentSentenceIndex}
            speechSupported={speechSupported}
            onPlay={handlePlay}
            onPause={handlePause}
            onResume={handleResume}
            onStop={handleStop}
            onRepeat={handleRepeatSentence}
            onPrevious={handlePreviousSentence}
            onNext={handleNextSentence}
          />
          <VoiceTextDisplay
            sentences={sentences}
            currentSentenceIndex={currentSentenceIndex}
            isPlaying={playbackStatus === "playing"}
            sentenceHighlighting={preferences.sentence_highlighting}
            autoScroll={preferences.auto_scroll}
            onSelectSentence={handleSelectSentence}
          />
        </div>
      );
    }
    if (id === "source_input" && showSourceInput) {
      return (
        <section
          key="source_input"
          className="bg-bloom-paper border border-bloom-border rounded-2xl p-5 space-y-3"
        >
          <div>
            <label
              htmlFor="voice-session-title"
              className="block text-xs font-semibold text-bloom-ink mb-1"
            >
              Session Title
            </label>
            <input
              id="voice-session-title"
              type="text"
              value={sessionTitle}
              onChange={(e) => setSessionTitle(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-bloom-border bg-white text-sm text-bloom-ink"
            />
          </div>

          <div>
            <label
              htmlFor="voice-source-text"
              className="block text-xs font-semibold text-bloom-ink mb-1"
            >
              Listening Content
            </label>
            <textarea
              id="voice-source-text"
              rows={4}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Paste or type study text here, or send content from BLOOM READER / BLOOM SIMPLIFY..."
              className="w-full p-3.5 rounded-xl border border-bloom-border bg-white text-sm leading-relaxed text-bloom-ink"
            />
          </div>
        </section>
      );
    }
    return null;
  };

  const renderSecondaryBlock = (id: string) => {
    if (!isVisible(id)) return null;
    if (id === "voice_settings") {
      return (
        <VoiceSettingsPanel
          key="voice_settings"
          preferences={preferences}
          voices={voices}
          isSaving={isSavingPrefs}
          onUpdate={(patch) => void handleUpdatePreferences(patch)}
        />
      );
    }
    if (id === "recent_sessions") {
      return (
        <section
          key="recent_sessions"
          aria-labelledby="voice-history-heading"
          className="bg-bloom-paper border border-bloom-border rounded-2xl p-5 space-y-3"
        >
          <div className="flex items-center gap-2">
            <Headphones className="w-4 h-4 text-bloom-teal" aria-hidden="true" />
            <h2 id="voice-history-heading" className="text-base font-bold text-bloom-ink">
              Listening Sessions
            </h2>
          </div>

          {isLoadingSessions ? (
            <p className="text-xs text-bloom-muted">Loading sessions...</p>
          ) : sessions.length === 0 ? (
            <p className="text-xs text-bloom-muted">No listening sessions saved yet.</p>
          ) : (
            <ul className="space-y-2">
              {sessions.map((sess) => (
                <li
                  key={sess.id}
                  className="p-3 rounded-xl border border-bloom-border bg-white flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-bloom-ink truncate">
                      {sess.session_title}
                    </p>
                    <p className="text-[11px] text-bloom-muted">
                      {sess.progress_percentage}% · {sess.playback_status}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleLoadSession(sess.id)}
                      className="px-2.5 py-1 rounded-lg bg-bloom-teal text-white text-xs font-semibold"
                    >
                      Resume
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSession(sess.id)}
                      aria-label={`Delete ${sess.session_title}`}
                      className="p-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      );
    }
    return null;
  };

  return (
    <div
      className={
        layoutMode === "spacious"
          ? "space-y-8"
          : layoutMode === "compact"
          ? "space-y-4"
          : "space-y-6"
      }
    >
      <WorkspaceHeader
        title="BLOOM VOICE"
        description="Guided sentence-by-sentence audio playback with speed, voice selection, and live sentence highlighting."
        actions={
          isVisible("source_input") && (
            <button
              type="button"
              onClick={() => setShowSourceInput((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl border border-bloom-border bg-bloom-paper px-3.5 py-2 text-xs font-semibold text-bloom-ink hover:bg-bloom-sand"
            >
              <FileEdit className="w-4 h-4" aria-hidden="true" />
              <span>{showSourceInput ? "Focus on Playback" : "Edit Text Input"}</span>
            </button>
          )
        }
      />

      {!speechSupported && (
        <StateNotice
          variant="info"
          message="Your browser does not support Web Speech synthesis (`speechSynthesis`). Try Chrome, Edge, or Safari."
        />
      )}

      {sourceContext && (
        <StateNotice
          variant="info"
          message={`Loaded from ${sourceContext.source_type.replace("_", " ")}: ${sourceContext.session_title}`}
        />
      )}

      {error && <StateNotice variant="error" message={error} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className={`${hasSidebar ? "lg:col-span-8" : "lg:col-span-12"} space-y-5`}>
          {orderedSectionIds.map((id) => renderPrimaryBlock(id))}
        </div>

        {hasSidebar && (
          <div className="lg:col-span-4 space-y-5">
            {orderedSectionIds.map((id) => renderSecondaryBlock(id))}
          </div>
        )}
      </div>
    </div>
  );
};
