import type { BrowserVoiceOption } from "@bloom-voice/types/voice";

export interface SpeakSentenceParams {
  text: string;
  voiceIdentifier?: string | null;
  language?: string;
  rate: number;
  pitch: number;
  volume: number;
  onEnd: () => void;
  onError: (message: string) => void;
}

export interface SpeechEngineAdapter {
  readonly providerName: string;
  isSupported(): boolean;
  getVoices(): BrowserVoiceOption[];
  onVoicesChanged(cb: (voices: BrowserVoiceOption[]) => void): () => void;
  speakSentence(params: SpeakSentenceParams): void;
  pause(): void;
  resume(): void;
  cancel(): void;
}

/**
 * Browser Web Speech API (SpeechSynthesis) adapter.
 * Isolates browser-specific synthesis APIs away from React UI components.
 */
export class WebSpeechSynthesisAdapter implements SpeechEngineAdapter {
  readonly providerName = "browser_web_speech_api";
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private cancelledProgrammatically = false;

  isSupported(): boolean {
    return (
      typeof window !== "undefined" &&
      "speechSynthesis" in window &&
      typeof SpeechSynthesisUtterance !== "undefined"
    );
  }

  getVoices(): BrowserVoiceOption[] {
    if (!this.isSupported()) return [];
    const raw = window.speechSynthesis.getVoices();
    return raw.map((v) => ({
      voiceURI: v.voiceURI,
      name: v.name,
      lang: v.lang,
      localService: v.localService,
      default: v.default,
    }));
  }

  onVoicesChanged(cb: (voices: BrowserVoiceOption[]) => void): () => void {
    if (!this.isSupported()) return () => {};
    const handler = () => cb(this.getVoices());
    window.speechSynthesis.addEventListener("voiceschanged", handler);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", handler);
    };
  }

  speakSentence(params: SpeakSentenceParams): void {
    if (!this.isSupported()) {
      params.onError(
        "Speech synthesis is not supported in this browser or device."
      );
      return;
    }

    // Prevent overlapping utterances cleanly
    this.cancelledProgrammatically = true;
    window.speechSynthesis.cancel();
    this.cancelledProgrammatically = false;

    const utterance = new SpeechSynthesisUtterance(params.text);
    utterance.rate = params.rate;
    utterance.pitch = params.pitch;
    utterance.volume = params.volume;
    if (params.language) {
      utterance.lang = params.language;
    }

    if (params.voiceIdentifier) {
      const match = window.speechSynthesis
        .getVoices()
        .find((v) => v.voiceURI === params.voiceIdentifier);
      if (match) {
        utterance.voice = match;
        utterance.lang = match.lang || utterance.lang;
      }
    }

    utterance.onend = () => {
      if (this.activeUtterance !== utterance) return;
      this.activeUtterance = null;
      if (!this.cancelledProgrammatically) {
        params.onEnd();
      }
    };

    utterance.onerror = (event) => {
      if (this.activeUtterance !== utterance) return;
      this.activeUtterance = null;
      const errCode = (event as SpeechSynthesisErrorEvent).error;
      if (
        this.cancelledProgrammatically ||
        errCode === "canceled" ||
        errCode === "interrupted"
      ) {
        return;
      }
      params.onError(
        `Browser speech synthesis failed${errCode ? ` (${errCode})` : ""}.`
      );
    };

    this.activeUtterance = utterance;
    window.speechSynthesis.speak(utterance);
  }

  pause(): void {
    if (this.isSupported()) {
      window.speechSynthesis.pause();
    }
  }

  resume(): void {
    if (this.isSupported()) {
      window.speechSynthesis.resume();
    }
  }

  cancel(): void {
    if (this.isSupported()) {
      this.cancelledProgrammatically = true;
      this.activeUtterance = null;
      window.speechSynthesis.cancel();
    }
  }
}
