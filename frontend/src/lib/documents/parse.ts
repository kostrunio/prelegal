import type { Clause, Inline } from "./types";

const INLINE_TOKEN =
  /<span class="[a-z]+_link"[^>]*>(.+?)<\/span>|\[([^\]]+)\]\(([^)]+)\)|<(https?:[^>]+)>/g;

/** A numbered list item: its indent, its marker ("1", "a" or "iv") and its text. */
const LIST_ITEM = /^( *)(\d+|[a-z]+)\.\s+(.+)$/;

/** Each nesting level of the standard terms is indented by this many spaces. */
const INDENT = 4;

/**
 * Splits a line of template markdown into text, bold, defined-term and link runs.
 * `**` toggles bold, so a bold sentence may contain defined terms.
 */
export function parseInline(source: string): Inline[] {
  const markdown = source
    .replace(/<span id="[^"]*">(.*?)<\/span>/g, "$1")
    .replace(/<span class="header_\d"[^>]*>(.*?)<\/span>/g, "**$1**");
  return markdown.split("**").flatMap((segment, i) => parseSegment(segment, i % 2 === 1));
}

function parseSegment(segment: string, bold: boolean): Inline[] {
  const result: Inline[] = [];
  const pushText = (text: string) => {
    if (text) result.push({ kind: bold ? "strong" : "text", text });
  };
  let last = 0;
  for (const match of segment.matchAll(INLINE_TOKEN)) {
    pushText(segment.slice(last, match.index));
    const [, term, linkText, href, url] = match;
    if (term !== undefined) result.push({ kind: "term", text: term });
    else if (url !== undefined) result.push({ kind: "link", text: url, href: url });
    else result.push({ kind: "link", text: linkText, href });
    last = match.index + match[0].length;
  }
  pushText(segment.slice(last));
  return result;
}

/**
 * Parses Common Paper standard terms: a `# Title`, nested numbered clauses and an optional
 * footer line. Throws if the markdown has another shape, so a changed template fails the
 * build instead of producing a wrong agreement.
 */
export function parseTerms(markdown: string): {
  title: string;
  clauses: Clause[];
  footer: Inline[] | null;
} {
  const lines = markdown.split(/\r?\n/).filter((line) => line.trim() !== "");
  if (!lines[0]?.startsWith("# ")) throw new Error("Standard terms: title not found");

  const clauses: Clause[] = [];
  const open: Clause[] = []; // The latest clause at each depth.
  let footer: Inline[] | null = null;
  lines.slice(1).forEach((line, i) => {
    const match = LIST_ITEM.exec(line);
    if (!match) {
      if (i !== lines.length - 2) throw new Error(`Standard terms: unexpected line "${line}"`);
      footer = parseInline(line.trim());
      return;
    }
    const [, indent, marker, text] = match;
    const depth = Math.floor(indent.length / INDENT);
    const parent = open[depth - 1];
    if (depth > 0 && parent === undefined) {
      throw new Error(`Standard terms: clause without a parent "${line}"`);
    }
    const clause = { label: label(marker, depth, parent), body: parseInline(text), children: [] };
    (parent?.children ?? clauses).push(clause);
    open[depth] = clause;
    open.length = depth + 1;
  });
  if (clauses.length === 0) throw new Error("Standard terms: no numbered clauses found");
  return { title: lines[0].slice(2).trim(), clauses, footer };
}

/** "1." at the top level, "1.2" below it, and the marker itself ("a.", "iv.") deeper down. */
function label(marker: string, depth: number, parent: Clause | undefined): string {
  if (depth === 1 && parent) return `${parent.label.replace(/\.$/, "")}.${marker}`;
  return `${marker}.`;
}
