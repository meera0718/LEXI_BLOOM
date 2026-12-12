import {
  collectStructuredBlocks,
  finalizeNormalizedContext,
  NOISE_SELECTOR,
  type ExtractionResult,
  type WebpageExtractionAdapter,
} from "./types";

const PLATFORM_SELECTORS: Array<{
  id: string;
  hostMatch: RegExp;
  selectors: string[];
}> = [
  {
    id: "wikipedia_lms",
    hostMatch: /wikipedia\.org|wikibooks\.org|wiktionary\.org/i,
    selectors: ["#mw-content-text .mw-parser-output", "#bodyContent"],
  },
  {
    id: "khan_academy",
    hostMatch: /khanacademy\.org/i,
    selectors: ["[data-testid='article-content']", "article", "main"],
  },
  {
    id: "coursera_edx",
    hostMatch: /coursera\.org|edx\.org/i,
    selectors: [".rc-ReadingItem", ".vert-mod", "[role='main'] article", "main"],
  },
  {
    id: "canvas_moodle_classroom",
    hostMatch: /instructure\.com|moodle|classroom\.google\.com/i,
    selectors: [
      "#wiki_page_show .user_content",
      "[role='main'] .course-content",
      "[role='main']",
      "main",
    ],
  },
];

/**
 * Feature-detects common educational/LMS DOM landmarks without hardcoding brittle single-site assumptions.
 */
export const lmsPlatformAdapter: WebpageExtractionAdapter = {
  id: "lms_platform_adapter",
  sourceType: "lms_lesson",

  canHandle(doc: Document, url: string): boolean {
    return PLATFORM_SELECTORS.some(
      (p) =>
        p.hostMatch.test(url) &&
        p.selectors.some((sel) => Boolean(doc.querySelector(sel)))
    );
  },

  extract(doc: Document, url: string, maxChars: number): ExtractionResult {
    const cloned = doc.cloneNode(true) as Document;
    cloned.querySelectorAll(NOISE_SELECTOR).forEach((el) => el.remove());

    const matched = PLATFORM_SELECTORS.find((p) => p.hostMatch.test(url));
    let root: Element | null = null;
    if (matched) {
      for (const sel of matched.selectors) {
        const candidate = cloned.querySelector(sel);
        if (candidate && (candidate.textContent || "").trim().length >= 30) {
          root = candidate;
          break;
        }
      }
    }

    if (!root) {
      return {
        error: "LMS container did not expose readable lesson text.",
        errorCode: "EXTRACTION_EMPTY",
      };
    }

    const structure = collectStructuredBlocks(root);
    const lines: string[] = [];
    root.querySelectorAll("h1, h2, h3, h4, p, li, blockquote, td").forEach((el) => {
      const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (txt) lines.push(txt);
    });

    const deduped = lines.filter((line, idx) => idx === 0 || line !== lines[idx - 1]);
    return finalizeNormalizedContext({
      title: (doc.title || "Learning Lesson").trim(),
      url,
      text: deduped.join("\n\n"),
      maxChars,
      sourceType: "lms_lesson",
      adapterId: matched ? `lms_${matched.id}` : "lms_platform_adapter",
      ...structure,
    });
  },
};
