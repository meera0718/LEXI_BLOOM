import type { ConnectSourceType, PageSourceContext } from "@connect-shared/types";

export const NOISE_SELECTOR = [
  "nav",
  "header",
  "footer",
  "aside",
  "script",
  "style",
  "noscript",
  "iframe",
  "form",
  "input",
  "textarea",
  "select",
  "[aria-hidden='true']",
  "[role='navigation']",
  "[role='banner']",
  "[role='contentinfo']",
  ".cookie-banner",
  "#cookie-banner",
  ".advertisement",
  ".ads",
].join(", ");

export interface ExtractionResult {
  context?: PageSourceContext;
  error?: string;
  errorCode?: string;
}

export interface WebpageExtractionAdapter {
  readonly id: string;
  readonly sourceType: ConnectSourceType;
  canHandle(doc: Document, url: string): boolean;
  extract(doc: Document, url: string, maxChars: number): ExtractionResult;
}

export function extractDomain(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

export function collectStructuredBlocks(root: Element | null | undefined): {
  headings: string[];
  paragraphs: string[];
  lists: string[];
  tables: string[];
} {
  if (!root) {
    return { headings: [], paragraphs: [], lists: [], tables: [] };
  }

  const headings: string[] = [];
  const paragraphs: string[] = [];
  const lists: string[] = [];
  const tables: string[] = [];

  root.querySelectorAll("h1, h2, h3, h4").forEach((el) => {
    const t = (el.textContent || "").replace(/\s+/g, " ").trim();
    if (t && !headings.includes(t)) headings.push(t);
  });

  root.querySelectorAll("p, blockquote").forEach((el) => {
    const t = (el.textContent || "").replace(/\s+/g, " ").trim();
    if (t.length >= 10) paragraphs.push(t);
  });

  root.querySelectorAll("ul, ol").forEach((el) => {
    const items = Array.from(el.querySelectorAll(":scope > li"))
      .map((li) => (li.textContent || "").replace(/\s+/g, " ").trim())
      .filter(Boolean);
    if (items.length > 0) {
      lists.push(items.map((item) => `- ${item}`).join("\n"));
    }
  });

  root.querySelectorAll("table").forEach((tbl) => {
    const rows = Array.from(tbl.querySelectorAll("tr"))
      .slice(0, 12)
      .map((tr) =>
        Array.from(tr.querySelectorAll("th, td"))
          .map((cell) => (cell.textContent || "").replace(/\s+/g, " ").trim())
          .filter(Boolean)
          .join(" | ")
      )
      .filter(Boolean);
    if (rows.length > 0) {
      tables.push(rows.join("\n"));
    }
  });

  return { headings, paragraphs, lists, tables };
}

export function finalizeNormalizedContext(params: {
  title: string;
  url: string;
  text: string;
  maxChars: number;
  sourceType: ConnectSourceType;
  adapterId: string;
  headings?: string[];
  paragraphs?: string[];
  lists?: string[];
  tables?: string[];
  transcriptSegments?: Array<{ timestamp?: string; text: string }>;
  warnings?: string[];
}): ExtractionResult {
  const warnings = [...(params.warnings || [])];
  let cleaned = params.text.replace(/\n{3,}/g, "\n\n").trim();
  if (!cleaned || cleaned.length < 15) {
    return {
      error:
        "Could not extract readable educational text from this webpage. Try selecting a passage directly instead.",
      errorCode: "EXTRACTION_EMPTY",
    };
  }

  let truncated = false;
  if (cleaned.length > params.maxChars) {
    cleaned = cleaned.slice(0, params.maxChars).trim();
    truncated = true;
    warnings.push(
      `Page text exceeded ${params.maxChars} characters and was truncated at ${params.maxChars} characters. Open sections individually for full coverage.`
    );
  }

  const domain = extractDomain(params.url);
  return {
    context: {
      title: (params.title || domain || "Extracted Webpage").trim(),
      url: params.url,
      domain,
      text: cleaned,
      mode: "full_page",
      sourceType: params.sourceType,
      adapterId: params.adapterId,
      headings: params.headings?.slice(0, 20),
      paragraphs: params.paragraphs?.slice(0, 40),
      lists: params.lists?.slice(0, 15),
      tables: params.tables?.slice(0, 8),
      transcriptSegments: params.transcriptSegments,
      attribution: domain ? `${params.title} (${domain})` : params.title,
      capturedAt: new Date().toISOString(),
      truncated,
      warnings,
    },
  };
}
