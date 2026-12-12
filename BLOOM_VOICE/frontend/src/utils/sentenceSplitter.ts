/**
 * Splits educational text into clean sentence chunks for reliable
 * sentence-by-sentence playback, repeat controls, and highlighting.
 */
export function splitIntoSentences(text: string): string[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const sentences: string[] = [];
  for (const para of paragraphs) {
    const rawParts = para.match(/[^.!?]+(?:[.!?]+["')\]]*|$)/g);
    if (!rawParts) {
      sentences.push(para);
      continue;
    }
    for (const part of rawParts) {
      const cleaned = part.replace(/\s+/g, " ").trim();
      if (cleaned) sentences.push(cleaned);
    }
  }
  return sentences;
}
