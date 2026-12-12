import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  FileUp,
  Headphones,
  Info,
  Layers,
  Library,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import type { DocumentContentResponse, ReaderSearchMatch } from "@bloom-reader/types/reader";

interface ReaderTopToolbarProps {
  documentContent: DocumentContentResponse | null;
  documentCount: number;
  currentPageNumber: number;
  totalPages: number;
  onSelectPage: (page: number) => void;
  showLibrary: boolean;
  onToggleLibrary: () => void;
  onOpenUpload: () => void;
  showSettings: boolean;
  onToggleSettings: () => void;
  isFocusWorkspace: boolean;
  onToggleFocusWorkspace: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  // Search within document
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  searchMatches: ReaderSearchMatch[];
  activeMatchIdx: number;
  onJumpToMatch: (idx: number) => void;
  // Built-in BLOOM VOICE reading bar
  voiceSupported: boolean;
  isVoiceOpen: boolean;
  onToggleVoiceBar: () => void;
  voicePlaying: boolean;
  voicePaused: boolean;
  voiceRate: number;
  onVoiceRateChange: (rate: number) => void;
  voiceAutoScroll: boolean;
  onVoiceAutoScrollChange: (enabled: boolean) => void;
  voiceScope: "page" | "selection" | "document";
  onVoiceScopeChange: (scope: "page" | "selection" | "document") => void;
  hasSelection: boolean;
  onVoicePlayPause: () => void;
  onVoiceStop: () => void;
  onVoiceRepeatSentence: () => void;
  voiceActiveSentenceLabel: string | null;
  voiceError: string | null;
  // Document & cross-feature actions
  onOpenDetails: () => void;
  onStartRename: () => void;
  onReprocess: () => void;
  onOpenFullVoice: () => void;
  onOpenFullSimplify: () => void;
  onOpenFullLens: () => void;
}

export const ReaderTopToolbar: React.FC<ReaderTopToolbarProps> = ({
  documentContent,
  documentCount,
  currentPageNumber,
  totalPages,
  onSelectPage,
  showLibrary,
  onToggleLibrary,
  onOpenUpload,
  showSettings,
  onToggleSettings,
  isFocusWorkspace,
  onToggleFocusWorkspace,
  isFullscreen,
  onToggleFullscreen,
  searchQuery,
  onSearchQueryChange,
  searchMatches,
  activeMatchIdx,
  onJumpToMatch,
  voiceSupported,
  isVoiceOpen,
  onToggleVoiceBar,
  voicePlaying,
  voicePaused,
  voiceRate,
  onVoiceRateChange,
  voiceAutoScroll,
  onVoiceAutoScrollChange,
  voiceScope,
  onVoiceScopeChange,
  hasSelection,
  onVoicePlayPause,
  onVoiceStop,
  onVoiceRepeatSentence,
  voiceActiveSentenceLabel,
  voiceError,
  onOpenDetails,
  onStartRename,
  onReprocess,
  onOpenFullVoice,
  onOpenFullSimplify,
  onOpenFullLens,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const closeOnClick = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener("mousedown", closeOnClick);
    return () => document.removeEventListener("mousedown", closeOnClick);
  }, []);

  const progressPercent =
    totalPages > 0 ? Math.round((currentPageNumber / totalPages) * 100) : 0;

  return (
    <header
      aria-label="Reader toolbar"
      className="sticky top-0 z-20 rounded-2xl border border-[#D4DFD9] bg-[#FFFDF9]/95 backdrop-blur-sm px-3 sm:px-4 py-2.5 shadow-sm space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Left: Back to Library, Upload trigger, Document Title */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {isFocusWorkspace ? (
            <button
              type="button"
              onClick={onToggleFocusWorkspace}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#719D91] bg-[#A8CBBE]/35 px-3 py-1.5 text-xs font-semibold text-[#384553] hover:bg-[#A8CBBE]/55 shrink-0"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Exit Focus Mode</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onToggleLibrary}
                aria-expanded={showLibrary}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition shrink-0 ${
                  showLibrary
                    ? "border-[#719D91] bg-[#DCECF7] text-[#384553]"
                    : "border-[#D4DFD9] bg-[#FFF8EE] text-[#384553] hover:bg-[#DCECF7]/60"
                }`}
              >
                {documentContent ? (
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Library className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Library ({documentCount})</span>
              </button>

              <button
                type="button"
                onClick={onOpenUpload}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#719D91] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 shrink-0"
              >
                <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Upload Document</span>
              </button>
            </>
          )}

          {documentContent ? (
            <div className="min-w-0 flex items-center gap-2 pl-1">
              <h1
                id="reader-doc-title"
                title={documentContent.original_filename}
                className="text-sm sm:text-base font-bold text-[#384553] truncate"
              >
                {documentContent.original_filename}
              </h1>
              <span className="hidden sm:inline-block rounded-full bg-[#EAE2F5] px-2 py-0.5 text-[10px] font-bold uppercase text-[#384553] shrink-0">
                {documentContent.original_format}
              </span>
            </div>
          ) : (
            <h1 className="text-sm sm:text-base font-bold text-[#384553] truncate pl-1">
              BLOOM READER
            </h1>
          )}
        </div>

        {/* Center/Right Controls */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {documentContent && totalPages > 0 && (
            <div className="flex items-center gap-1 rounded-xl border border-[#D4DFD9] bg-[#FFF8EE] px-1.5 py-1">
              <button
                type="button"
                aria-label="Previous page"
                disabled={currentPageNumber <= 1}
                onClick={() => onSelectPage(currentPageNumber - 1)}
                className="inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-xs font-semibold text-[#384553] hover:bg-white disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Previous</span>
              </button>
              <span className="px-1.5 text-xs font-semibold text-[#384553] whitespace-nowrap">
                {documentContent.original_format === "pptx" ? "Slide" : "Page"}{" "}
                {currentPageNumber} of {totalPages}
              </span>
              <button
                type="button"
                aria-label="Next page"
                disabled={currentPageNumber >= totalPages}
                onClick={() => onSelectPage(currentPageNumber + 1)}
                className="inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-xs font-semibold text-[#384553] hover:bg-white disabled:opacity-40"
              >
                <span className="hidden md:inline">Next</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span
                aria-label={`Reading progress ${progressPercent}%`}
                className="hidden xl:inline-flex items-center gap-1.5 pl-1.5 pr-1 text-[11px] font-medium text-[#566675]"
              >
                <span>{progressPercent}%</span>
                <span className="w-12 h-1.5 rounded-full bg-[#D4DFD9] overflow-hidden inline-block">
                  <span
                    className="block h-full bg-[#719D91]"
                    style={{ width: `${progressPercent}%` }}
                  />
                </span>
              </span>
            </div>
          )}

          {documentContent && (
            <>
              <button
                type="button"
                onClick={() => setSearchOpen((v) => !v)}
                aria-expanded={searchOpen}
                aria-label="Search within document"
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                  searchOpen || searchQuery
                    ? "border-[#719D91] bg-[#DCECF7] text-[#384553]"
                    : "border-[#D4DFD9] bg-white text-[#384553] hover:bg-[#FFF8EE]"
                }`}
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Search</span>
              </button>

              <button
                type="button"
                onClick={onToggleVoiceBar}
                aria-expanded={isVoiceOpen}
                aria-label="Read aloud controls"
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                  isVoiceOpen || voicePlaying
                    ? "border-[#719D91] bg-[#A8CBBE]/45 text-[#384553]"
                    : "border-[#D4DFD9] bg-white text-[#384553] hover:bg-[#FFF8EE]"
                }`}
              >
                <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {voicePlaying ? (voicePaused ? "Paused" : "Listening") : "Listen"}
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onToggleSettings}
            aria-expanded={showSettings}
            aria-label="Reading Settings"
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
              showSettings
                ? "border-[#719D91] bg-[#EAE2F5] text-[#384553]"
                : "border-[#D4DFD9] bg-white text-[#384553] hover:bg-[#FFF8EE]"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Settings</span>
          </button>

          {!isFocusWorkspace && (
            <button
              type="button"
              onClick={onToggleFocusWorkspace}
              aria-pressed={isFocusWorkspace}
              aria-label="Focus mode"
              className="inline-flex items-center gap-1 rounded-xl border border-[#D4DFD9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#384553] hover:bg-[#FFF8EE]"
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Focus Mode</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-pressed={isFullscreen}
            aria-label={isFullscreen ? "Exit full screen" : "Full screen"}
            className="inline-flex items-center gap-1 rounded-xl border border-[#D4DFD9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#384553] hover:bg-[#FFF8EE]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden xl:inline">
              {isFullscreen ? "Exit" : "Full screen"}
            </span>
          </button>

          {documentContent && (
            <div className="relative" ref={moreRef}>
              <button
                type="button"
                aria-expanded={moreOpen}
                aria-label="More actions"
                onClick={() => setMoreOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#D4DFD9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#384553] hover:bg-[#FFF8EE]"
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              </button>

              {moreOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-56 rounded-2xl border border-[#D4DFD9] bg-[#FFFDF9] p-1.5 shadow-lg z-30 space-y-0.5 text-xs"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreOpen(false);
                      onStartRename();
                    }}
                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-[#384553] hover:bg-[#FFF8EE]"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#719D91]" />
                    <span>Rename document</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenDetails();
                    }}
                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-[#384553] hover:bg-[#FFF8EE]"
                  >
                    <Info className="h-3.5 w-3.5 text-[#719D91]" />
                    <span>Processing & OCR details</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreOpen(false);
                      onReprocess();
                    }}
                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-[#384553] hover:bg-[#FFF8EE]"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-[#719D91]" />
                    <span>Reprocess extraction</span>
                  </button>
                  <div className="my-1 border-t border-[#EAE2D5]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenFullVoice();
                    }}
                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-[#384553] hover:bg-[#DCECF7]/60"
                  >
                    <Headphones className="h-3.5 w-3.5 text-[#719D91]" />
                    <span>Open full BLOOM VOICE</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenFullSimplify();
                    }}
                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-[#384553] hover:bg-[#DCECF7]/60"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#719D91]" />
                    <span>Simplify current page</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenFullLens();
                    }}
                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-[#384553] hover:bg-[#EAE2F5]/60"
                  >
                    <Layers className="h-3.5 w-3.5 text-[#719D91]" />
                    <span>Create Pack in BLOOM LENS</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Expandable Search Bar */}
      {documentContent && searchOpen && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#D4DFD9] bg-[#FFF8EE] px-3 py-2">
          <Search className="h-3.5 w-3.5 text-[#566675]" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Search text across pages..."
            aria-label="Search text inside document"
            className="flex-1 min-w-[180px] bg-transparent text-xs text-[#384553] focus:outline-none"
          />
          {searchQuery.trim() && (
            <div className="flex items-center gap-1 text-xs font-semibold text-[#384553]">
              <span>
                {searchMatches.length === 0
                  ? "0 matches"
                  : `${activeMatchIdx + 1} of ${searchMatches.length}`}
              </span>
              <button
                type="button"
                aria-label="Previous search match"
                disabled={searchMatches.length === 0}
                onClick={() => onJumpToMatch(activeMatchIdx - 1)}
                className="rounded-lg border border-[#D4DFD9] bg-white p-1 hover:bg-[#DCECF7]/50 disabled:opacity-40"
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Next search match"
                disabled={searchMatches.length === 0}
                onClick={() => onJumpToMatch(activeMatchIdx + 1)}
                className="rounded-lg border border-[#D4DFD9] bg-white p-1 hover:bg-[#DCECF7]/50 disabled:opacity-40"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <button
            type="button"
            aria-label="Close search bar"
            onClick={() => {
              onSearchQueryChange("");
              setSearchOpen(false);
            }}
            className="rounded-lg p-1 text-[#566675] hover:bg-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Compact Embedded BLOOM VOICE Playback Bar */}
      {documentContent && isVoiceOpen && (
        <div
          aria-label="BLOOM VOICE reading controls"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#A8CBBE] bg-[#DCECF7]/45 px-3 py-2 text-xs text-[#384553]"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {!voiceSupported ? (
              <span className="font-medium text-amber-900">
                Browser speech synthesis is unavailable on this device. Open full BLOOM VOICE or adjust browser audio settings.
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onVoicePlayPause}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#719D91] px-2.5 py-1 font-semibold text-white hover:opacity-95"
                >
                  {voicePlaying && !voicePaused ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{voicePaused ? "Resume" : "Play"}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={!voicePlaying}
                  onClick={onVoiceStop}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4DFD9] bg-white px-2 py-1 font-semibold disabled:opacity-45"
                >
                  <Square className="h-3 w-3" aria-hidden="true" />
                  <span>Stop</span>
                </button>
                <button
                  type="button"
                  disabled={!voicePlaying}
                  onClick={onVoiceRepeatSentence}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4DFD9] bg-white px-2 py-1 font-semibold disabled:opacity-45"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Repeat sentence</span>
                </button>

                <label className="inline-flex items-center gap-1 pl-1 font-semibold">
                  <span>Speed</span>
                  <select
                    aria-label="Speech speed"
                    value={String(voiceRate)}
                    onChange={(e) => onVoiceRateChange(Number(e.target.value))}
                    className="rounded-lg border border-[#D4DFD9] bg-white px-1.5 py-0.5 text-xs"
                  >
                    <option value="0.7">0.7x (Very slow)</option>
                    <option value="0.85">0.85x (Gentle)</option>
                    <option value="1">1.0x (Normal)</option>
                    <option value="1.2">1.2x (Brisk)</option>
                  </select>
                </label>

                <label className="inline-flex items-center gap-1 pl-1 font-semibold">
                  <span>Read</span>
                  <select
                    aria-label="Voice reading scope"
                    value={voiceScope}
                    onChange={(e) =>
                      onVoiceScopeChange(
                        e.target.value as "page" | "selection" | "document"
                      )
                    }
                    className="rounded-lg border border-[#D4DFD9] bg-white px-1.5 py-0.5 text-xs"
                  >
                    <option value="page">Current page</option>
                    <option value="document">Full document</option>
                    {hasSelection && <option value="selection">Selected text</option>}
                  </select>
                </label>

                <label className="inline-flex items-center gap-1 pl-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={voiceAutoScroll}
                    onChange={(e) => onVoiceAutoScrollChange(e.target.checked)}
                    className="accent-[#719D91]"
                  />
                  <span>Auto-scroll</span>
                </label>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#566675]">
            {voiceActiveSentenceLabel && <span>{voiceActiveSentenceLabel}</span>}
            {voiceError && (
              <span role="alert" className="text-red-700 font-semibold">
                {voiceError}
              </span>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
