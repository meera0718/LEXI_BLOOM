import type { StructuredBlock } from "@bloom-reader/types/reader";

function splitCells(line: string): string[] {
  if (line.includes("|")) {
    return line
      .replace(/^\|+|\|+$/g, "")
      .split("|")
      .map((cell) => cell.trim());
  }
  if (line.includes("\t")) {
    return line.split("\t").map((cell) => cell.trim());
  }
  return line
    .trim()
    .split(/\s{3,}/)
    .map((cell) => cell.trim());
}

function isTableCandidate(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (trimmed.includes("|") && trimmed.split("|").length >= 3) return true;
  if (trimmed.includes("\t") && trimmed.split("\t").length >= 2) return true;
  return false;
}

function isMarkdownDivider(cells: string[]): boolean {
  return cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function isHeadingLine(line: string, prevBlank: boolean, nextNonBlankExists: boolean): { level: 1 | 2 | 3; text: string } | null {
  const t = line.trim();
  if (!t || t.length > 95) return null;

  const md = t.match(/^(#{1,3})\s+(.+)$/);
  if (md) {
    return { level: md[1].length as 1 | 2 | 3, text: md[2].trim() };
  }

  // Slide / section titles like "CHAPTER 1: CELL BIOLOGY" or standalone short header without ending punctuation
  if (
    prevBlank &&
    nextNonBlankExists &&
    !/[.,;?!]$/.test(t) &&
    t.split(/\s+/).length <= 10 &&
    (/^[A-Z0-9\s:&/\-()]+$/.test(t) || /^(Chapter|Unit|Section|Slide|Module|Lesson|Part)\s+\d+/i.test(t))
  ) {
    return { level: 2, text: t };
  }
  return null;
}

function parseBulletOrNumbered(line: string): { ordered: boolean; text: string } | null {
  const t = line.trim();
  const ul = t.match(/^(?:[-*•◦▪‣]|\u2022)\s+(.+)$/);
  if (ul) return { ordered: false, text: ul[1] };
  const ol = t.match(/^(?:\d+[.)]|[a-zA-Z][)])\s+(.+)$/);
  if (ol) return { ordered: true, text: t };
  return null;
}

/**
 * Converts raw extracted document page text into structured, dyslexia-friendly reading blocks
 * (headings, bullet/numbered lists, tables, and clean paragraphs) while faithfully preserving
 * 100% of extracted text content.
 */
export function parseStructuredDocumentBlocks(rawText: string): StructuredBlock[] {
  if (!rawText || !rawText.trim()) return [];

  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  const blocks: StructuredBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed) {
      i += 1;
      continue;
    }

    const prevBlank = i === 0 || !lines[i - 1].trim();
    const nextNonBlank = lines.slice(i + 1).some((l) => Boolean(l.trim()));

    // 1. Heading
    const heading = isHeadingLine(trimmed, prevBlank, nextNonBlank);
    if (heading) {
      blocks.push({ kind: "heading", level: heading.level, text: heading.text });
      i += 1;
      continue;
    }

    // 2. Table (2+ consecutive delimited lines)
    if (isTableCandidate(trimmed)) {
      const tableLines: string[] = [];
      let j = i;
      while (j < lines.length && isTableCandidate(lines[j])) {
        tableLines.push(lines[j]);
        j += 1;
      }
      if (tableLines.length >= 2) {
        const parsedRows = tableLines.map(splitCells).filter((r) => !isMarkdownDivider(r));
        if (parsedRows.length >= 2) {
          const [headers, ...rows] = parsedRows;
          blocks.push({ kind: "table", headers, rows });
          i = j;
          continue;
        }
      }
    }

    // 3. List (1+ consecutive bullet/numbered lines)
    const firstList = parseBulletOrNumbered(trimmed);
    if (firstList) {
      const items: string[] = [firstList.text];
      let j = i + 1;
      while (j < lines.length) {
        const nextItem = parseBulletOrNumbered(lines[j]);
        if (!nextItem || nextItem.ordered !== firstList.ordered) break;
        items.push(nextItem.text);
        j += 1;
      }
      blocks.push({ kind: "list", ordered: firstList.ordered, items });
      i = j;
      continue;
    }

    // 4. Paragraph (accumulate contiguous lines until blank line or structural boundary)
    const paraLines: string[] = [trimmed];
    let j = i + 1;
    while (j < lines.length) {
      const nextTrim = lines[j].trim();
      if (!nextTrim) break;
      if (parseBulletOrNumbered(nextTrim) || isTableCandidate(nextTrim)) break;
      paraLines.push(nextTrim);
      j += 1;
    }
    blocks.push({ kind: "paragraph", text: paraLines.join(" ") });
    i = j;
  }

  return blocks;
}

export function blockToPlainText(block: StructuredBlock): string {
  if (block.kind === "heading" || block.kind === "paragraph") {
    return block.text;
  }
  if (block.kind === "list") {
    return block.items.join("\n");
  }
  return [
    block.headers.join(" | "),
    ...block.rows.map((r) => r.join(" | ")),
  ].join("\n");
}
