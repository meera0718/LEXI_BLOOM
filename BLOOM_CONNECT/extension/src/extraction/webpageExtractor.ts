import { MAX_PAGE_CHARS, MAX_SELECTION_CHARS } from "@connect-shared/constants";
import { isSupportedWebUrl } from "@connect-shared/contracts/messages";
import type { PageSourceContext } from "@connect-shared/types";
import { articleExtractorAdapter } from "./articleExtractorAdapter";
import { genericWebpageAdapter } from "./genericWebpageAdapter";
import { lmsPlatformAdapter } from "./lmsPlatformAdapter";
import { pdfViewerAdapter } from "./pdfViewerAdapter";
import { extractDomain, type WebpageExtractionAdapter } from "./types";
import { videoTranscriptAdapter } from "./videoTranscriptAdapter";

const EXTRACTION_PIPELINE: WebpageExtractionAdapter[] = [
  pdfViewerAdapter,
  videoTranscriptAdapter,
  lmsPlatformAdapter,
  articleExtractorAdapter,
  genericWebpageAdapter,
];

export function isSensitiveElementFocused(doc: Document): boolean {
  const active = doc.activeElement;
  if (!active) return false;
  const tag = active.tagName.toLowerCase();
  if (tag === "input") {
    const type = ((active as HTMLInputElement).type || "text").toLowerCase();
    // Never extract user-typed password/secret/payment/form input values
    return ["password", "email", "tel", "number", "hidden", "text", "search"].includes(
      type
    );
  }
  if (tag === "textarea" || (active as HTMLElement).isContentEditable) {
    return true;
  }
  return false;
}

export function captureUserSelection(
  doc: Document,
  win: Window
): { context?: PageSourceContext; error?: string; errorCode?: string } {
  const pageUrl = win.location?.href || "";
  if (!isSupportedWebUrl(pageUrl)) {
    return {
      error: "This browser page cannot be accessed by BLOOM CONNECT.",
      errorCode: "UNSUPPORTED_PAGE_URL",
    };
  }

  if (isSensitiveElementFocused(doc)) {
    return {
      error:
        "Selection inside form inputs or password fields is blocked for privacy.",
      errorCode: "SENSITIVE_INPUT_BLOCKED",
    };
  }

  const selection = win.getSelection?.();
  const rawSelected = selection ? selection.toString() : "";
  const cleaned = rawSelected.replace(/\s+/g, " ").trim();
  if (!cleaned) {
    return {
      error: "No text is currently selected on this webpage.",
      errorCode: "EMPTY_SELECTION",
    };
  }

  let text = cleaned;
  let truncated = false;
  const warnings: string[] = [];
  if (text.length > MAX_SELECTION_CHARS) {
    text = text.slice(0, MAX_SELECTION_CHARS).trim();
    truncated = true;
    warnings.push(
      `Selected text exceeded ${MAX_SELECTION_CHARS} characters and was truncated to fit safe processing limits.`
    );
  }

  let surroundingContext: string | undefined;
  const anchorNode = selection?.anchorNode;
  const anchorEl =
    anchorNode && anchorNode.nodeType === Node.TEXT_NODE
      ? anchorNode.parentElement
      : (anchorNode as HTMLElement | null);
  const blockText = anchorEl?.closest("p, li, blockquote, td, div")?.textContent;
  if (blockText) {
    const normalizedBlock = blockText.replace(/\s+/g, " ").trim();
    if (normalizedBlock.length > 0 && normalizedBlock.length <= 800) {
      surroundingContext = normalizedBlock;
    }
  }

  const domain = extractDomain(pageUrl);
  const title = (doc.title || domain || "Webpage Selection").trim();

  return {
    context: {
      title,
      url: pageUrl,
      domain,
      text,
      surroundingContext,
      mode: "selected_text",
      sourceType: "selected_text",
      adapterId: "selected_text_adapter",
      paragraphs: [text],
      attribution: domain ? `${title} (${domain})` : title,
      capturedAt: new Date().toISOString(),
      truncated,
      warnings,
    },
  };
}

export function extractReadableWebpage(
  doc: Document,
  url: string,
  maxChars: number = MAX_PAGE_CHARS
): { context?: PageSourceContext; error?: string; errorCode?: string } {
  if (!isSupportedWebUrl(url)) {
    return {
      error:
        "Restricted browser pages (chrome://, file://, edge://, web store) cannot be extracted.",
      errorCode: "UNSUPPORTED_PAGE_URL",
    };
  }

  for (const adapter of EXTRACTION_PIPELINE) {
    if (!adapter.canHandle(doc, url)) continue;
    const result = adapter.extract(doc, url, maxChars);
    if (result.context) {
      return result;
    }
    // PDF DOM restriction or empty transcript errors are terminal guidance when matched
    if (
      result.errorCode === "PDF_DOM_RESTRICTED" ||
      result.errorCode === "TRANSCRIPT_NOT_AVAILABLE"
    ) {
      return result;
    }
  }

  return genericWebpageAdapter.extract(doc, url, maxChars);
}

export {
  articleExtractorAdapter,
  genericWebpageAdapter,
  lmsPlatformAdapter,
  pdfViewerAdapter,
  videoTranscriptAdapter,
};
