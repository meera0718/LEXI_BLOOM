import { Readability } from "@mozilla/readability";
import {
  collectStructuredBlocks,
  finalizeNormalizedContext,
  NOISE_SELECTOR,
  type ExtractionResult,
  type WebpageExtractionAdapter,
} from "./types";

export const articleExtractorAdapter: WebpageExtractionAdapter = {
  id: "article_readability_adapter",
  sourceType: "article",

  canHandle(doc: Document): boolean {
    return Boolean(doc.querySelector("article, [itemprop='articleBody'], main p"));
  },

  extract(doc: Document, url: string, maxChars: number): ExtractionResult {
    const cloned = doc.cloneNode(true) as Document;
    cloned.querySelectorAll(NOISE_SELECTOR).forEach((el) => el.remove());

    const canonical =
      cloned.querySelector("link[rel='canonical']")?.getAttribute("href")?.trim() || url;
    const targetUrl = /^https?:\/\//i.test(canonical) ? canonical : url;

    const structuredRoot =
      cloned.querySelector("article, [itemprop='articleBody'], main") ?? cloned.body;
    const structure = collectStructuredBlocks(structuredRoot);

    try {
      const reader = new Readability(cloned);
      const parsed = reader.parse();
      if (parsed && (parsed.textContent || "").trim().length >= 30) {
        const text = (parsed.textContent || "")
          .replace(/\n{3,}/g, "\n\n")
          .replace(/[ \t]{2,}/g, " ")
          .trim();
        return finalizeNormalizedContext({
          title: (parsed.title || doc.title || "Article").trim(),
          url: targetUrl,
          text,
          maxChars,
          sourceType: "article",
          adapterId: "article_readability_adapter",
          ...structure,
        });
      }
    } catch {
      return {
        error: "Readability could not parse article content.",
        errorCode: "READABILITY_FALLBACK",
      };
    }

    return {
      error: "No article body detected.",
      errorCode: "EXTRACTION_EMPTY",
    };
  },
};
