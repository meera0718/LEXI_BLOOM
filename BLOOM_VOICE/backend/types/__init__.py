"""Domain enums and contracts for BLOOM_VOICE."""

from enum import StrEnum


class VoiceSourceType(StrEnum):
    TEXT = "text"
    READER_DOCUMENT = "reader_document"
    SIMPLIFY_RESULT = "simplify_result"


class VoicePlaybackStatus(StrEnum):
    READY = "ready"
    PLAYING = "playing"
    PAUSED = "paused"
    STOPPED = "stopped"
    COMPLETED = "completed"


class VoiceEventType(StrEnum):
    STARTED = "started"
    PAUSED = "paused"
    RESUMED = "resumed"
    STOPPED = "stopped"
    SENTENCE_CHANGED = "sentence_changed"
    COMPLETED = "completed"


__all__ = ["VoiceEventType", "VoicePlaybackStatus", "VoiceSourceType"]
