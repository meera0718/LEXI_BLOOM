import {
  collectStructuredBlocks,
  finalizeNormalizedContext,
  NOISE_SELECTOR,
  type ExtractionResult,
  type WebpageExtractionAdapter,
} from "./types";

export const genericWebpageAdapter: WebpageExtractionAdapter = {
  id: "generic_webpage_adapter",
  sourceType: "webpage",

  canHandle(): boolean {
    return true;
  },

  extract(doc: Document, url: string, maxChars: number): ExtractionResult {
    const cloned = doc.cloneNode(true) as Document;
    cloned.querySelectorAll(NOISE_SELECTOR).forEach((el) => el.remove());

    const root = cloned.querySelector("main, article, [role='main']") ?? cloned.body;
    const structure = collectStructuredBlocks(root);
    const blocks: string[] = [];

    root?.querySelectorAll("h1, h2, h3, h4, p, li, td, blockquote").forEach((el) => {
      const line = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (line.length > 0 && (blocks.length === 0 || blocks[blocks.length - 1] !== line)) {
        blocks.push(line);
      }
    });

    return finalizeNormalizedContext({
      title: (doc.title || "Extracted Webpage").trim(),
      url,
      text: blocks.join("\n\n").trim(),
      maxChars,
      sourceType: "webpage",
      adapterId: "generic_webpage_adapter",
      ...structure,
    });
  },
};
