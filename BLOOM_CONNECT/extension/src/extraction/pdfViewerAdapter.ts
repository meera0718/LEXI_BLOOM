import {
  finalizeNormalizedContext,
  type ExtractionResult,
  type WebpageExtractionAdapter,
} from "./types";

/**
 * Handles browser-accessible PDF views:
 * - Reads PDF.js DOM text layer when exposed (.pdfViewer / #viewer .page .textLayer).
 * - When Chrome's isolated native PDF embed prevents DOM inspection, returns a clear
 *   compatibility guidance message pointing to BLOOM READER upload + OCR.
 */
export const pdfViewerAdapter: WebpageExtractionAdapter = {
  id: "pdf_viewer_adapter",
  sourceType: "pdf",

  canHandle(doc: Document, url: string): boolean {
    const cleanUrl = url.split(/[?#]/)[0].toLowerCase();
    const hasPdfUrl = cleanUrl.endsWith(".pdf");
    const hasEmbed = Boolean(
      doc.querySelector("embed[type='application/pdf'], object[type='application/pdf']")
    );
    const hasPdfJsViewer = Boolean(doc.querySelector("#viewer.pdfViewer, .pdfViewer .page"));
    return hasPdfUrl || hasEmbed || hasPdfJsViewer;
  },

  extract(doc: Document, url: string, maxChars: number): ExtractionResult {
    const pageEls = Array.from(doc.querySelectorAll(".pdfViewer .page, #viewer .page"));
    if (pageEls.length > 0) {
      const pageBlocks = pageEls
        .map((page, idx) => {
          const textLayer = page.querySelector(".textLayer") || page;
          const raw = (textLayer.textContent || "").replace(/\s+/g, " ").trim();
          return raw ? `[Page ${idx + 1}]\n${raw}` : "";
        })
        .filter(Boolean);

      if (pageBlocks.length > 0) {
        return finalizeNormalizedContext({
          title: doc.title || url.split("/").pop()?.split("?")[0] || "PDF Document",
          url,
          text: pageBlocks.join("\n\n"),
          maxChars,
          sourceType: "pdf",
          adapterId: "pdf_viewer_adapter",
          paragraphs: pageBlocks,
          warnings: [
            "Extracted from rendered PDF text layer. For scanned pages or full OCR, upload the PDF to BLOOM READER.",
          ],
        });
      }
    }

    return {
      error:
        "Chrome renders this PDF inside an isolated plugin viewer that blocks direct DOM extraction. Download or open the PDF in BLOOM READER for full text and Tesseract OCR extraction, or highlight and copy a short passage.",
      errorCode: "PDF_DOM_RESTRICTED",
    };
  },
};
