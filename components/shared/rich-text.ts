import type { JSONContent } from "@tiptap/react";

/**
 * The formatted text of a writing zone as it is saved: a ProseMirror (Tiptap)
 * document limited to paragraphs, lists, bold, italic and underline. Text
 * saved before the editor existed is plain text, read as one paragraph per
 * line. The API reads the same shape to print the Word documents.
 */
export function parseRichText(value: string | null | undefined): JSONContent | null {
  if (!value?.trim()) return null;
  const trimmed = value.trimStart();
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as JSONContent;
      if (parsed.type === "doc") return parsed;
    } catch {
      // Not a document: plain text below.
    }
  }
  return {
    type: "doc",
    content: value.split("\n").map((line) => (line ? { type: "paragraph", content: [{ type: "text", text: line }] } : { type: "paragraph" })),
  };
}

/** Whether a document holds any text at all (an editor left empty saves nothing). */
export function hasRichText(doc: JSONContent | null): boolean {
  if (!doc) return false;
  if (doc.type === "text") return Boolean(doc.text?.trim());
  return (doc.content ?? []).some(hasRichText);
}
