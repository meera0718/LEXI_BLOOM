import type { TranscriptSegment } from "@connect-shared/types";
import {
  finalizeNormalizedContext,
  type ExtractionResult,
  type WebpageExtractionAdapter,
} from "./types";

/**
 * Extracts accessible captions or visible transcript panels from video lessons
 * (e.g., YouTube transcript segments, HTML5 <track> caption cues, or ARIA transcript blocks).
 * Never attempts to bypass DRM or scrape private endpoints.
 */
export const videoTranscriptAdapter: WebpageExtractionAdapter = {
  id: "video_transcript_adapter",
  sourceType: "video_transcript",

  canHandle(doc: Document, url: string): boolean {
    const hasYoutubeSegments = Boolean(
      doc.querySelector(
        "ytd-transcript-segment-renderer, [data-testid='transcript-segment'], .rc-Transcript .rc-Phrase"
      )
    );
    const hasTranscriptRegion = Boolean(
      doc.querySelector("[aria-label*='transcript' i], [data-purpose='transcript-panel'], .video-transcript")
    );
    const hasHtml5Captions = Boolean(
      doc.querySelector("video track[kind='captions'], video track[kind='subtitles']")
    );
    const isVideoHostWithTranscript =
      /youtube\.com|khanacademy\.org|coursera\.org|edx\.org/i.test(url) &&
      (hasYoutubeSegments || hasTranscriptRegion || hasHtml5Captions);
    return hasYoutubeSegments || hasTranscriptRegion || hasHtml5Captions || isVideoHostWithTranscript;
  },

  extract(doc: Document, url: string, maxChars: number): ExtractionResult {
    const segments: TranscriptSegment[] = [];

    // 1. DOM transcript segment renderers (YouTube, Coursera, accessible players)
    const segEls = doc.querySelectorAll(
      "ytd-transcript-segment-renderer, [data-testid='transcript-segment'], [data-purpose='cue-text'], .rc-Phrase"
    );
    segEls.forEach((el) => {
      const tsEl = el.querySelector(
        ".segment-timestamp, [data-purpose='timestamp'], time, .timestamp"
      );
      const bodyEl = el.querySelector(
        ".segment-text, yt-formatted-string.segment-text, .phrase-text, span"
      );
      const ts = (tsEl?.textContent || "").replace(/\s+/g, " ").trim() || undefined;
      const rawText = ((bodyEl?.textContent || el.textContent) || "")
        .replace(/\s+/g, " ")
        .trim();
      const text = ts && rawText.startsWith(ts) ? rawText.slice(ts.length).trim() : rawText;
      if (text) {
        segments.push({ timestamp: ts, text });
      }
    });

    // 2. HTML5 <track> TextTrack cues if loaded in memory
    if (segments.length === 0) {
      const tracks = doc.querySelectorAll(
        "video track[kind='captions'], video track[kind='subtitles']"
      );
      tracks.forEach((t) => {
        const trackEl = t as HTMLTrackElement;
        const cueList = trackEl.track?.cues;
        if (cueList && cueList.length > 0) {
          for (let i = 0; i < cueList.length; i += 1) {
            const cue = cueList[i] as unknown as { startTime?: number; text?: string };
            const txt = (cue.text || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
            if (txt) {
              const mins = cue.startTime ? Math.floor(cue.startTime / 60) : 0;
              const secs = cue.startTime ? Math.floor(cue.startTime % 60) : 0;
              segments.push({
                timestamp: cue.startTime !== undefined
                  ? `${mins}:${String(secs).padStart(2, "0")}`
                  : undefined,
                text: txt,
              });
            }
          }
        }
      });
    }

    // 3. Fallback generic transcript container paragraphs
    if (segments.length === 0) {
      const container = doc.querySelector(
        "[aria-label*='transcript' i], [data-purpose='transcript-panel'], .video-transcript"
      );
      container?.querySelectorAll("p, li, div > span").forEach((el) => {
        const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
        if (txt.length >= 6) segments.push({ text: txt });
      });
    }

    if (segments.length === 0) {
      return {
        error:
          "No visible captions or transcript text were detected on this video page. Open the video's Transcript panel or turn on captions first, then capture again.",
        errorCode: "TRANSCRIPT_NOT_AVAILABLE",
      };
    }

    const joined = segments
      .map((s) => (s.timestamp ? `[${s.timestamp}] ${s.text}` : s.text))
      .join("\n");

    return finalizeNormalizedContext({
      title: (doc.title || "Video Lesson Transcript").replace(/\s+-\s+YouTube$/i, "").trim(),
      url,
      text: joined,
      maxChars,
      sourceType: "video_transcript",
      adapterId: "video_transcript_adapter",
      paragraphs: segments.map((s) => s.text),
      transcriptSegments: segments,
    });
  },
};
