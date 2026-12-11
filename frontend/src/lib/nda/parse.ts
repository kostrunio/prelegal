import type { Clause, Inline, NdaTemplate } from "./types";

/** The `[1 year(s)]` placeholder in the term options of the cover page. */
export const YEARS_PLACEHOLDER = /\[\d+ year\(s\)\]/;

const INLINE_TOKEN =
  /\*\*(.+?)\*\*|<span class="coverpage_link">(.+?)<\/span>|\[([^\]]+)\]\(([^)]+)\)/g;

/** Splits a line of template markdown into text, bold, defined-term and link runs. */
export function parseInline(source: string): Inline[] {
  const result: Inline[] = [];
  let last = 0;
  for (const match of source.matchAll(INLINE_TOKEN)) {
    if (match.index > last) {
      result.push({ kind: "text", text: source.slice(last, match.index) });
    }
    const [, strong, term, linkText, href] = match;
    if (strong !== undefined) result.push({ kind: "strong", text: strong });
    else if (term !== undefined) result.push({ kind: "term", text: term });
    else result.push({ kind: "link", text: linkText, href });
    last = match.index + match[0].length;
  }
  if (last < source.length) {
    result.push({ kind: "text", text: source.slice(last) });
  }
  return result;
}

/**
 * Parses the Common Paper Mutual NDA cover page and standard terms.
 * Throws if the markdown no longer has the expected structure, so a changed
 * template fails the build instead of producing a wrong agreement.
 */
export function parseNdaTemplate(coverMd: string, termsMd: string): NdaTemplate {
  const cover = nonEmptyLines(coverMd);
  const terms = nonEmptyLines(termsMd);
  const sections = splitSections(cover);

  const mndaTerm = options(sections, "MNDA Term");
  const confidentiality = options(sections, "Term of Confidentiality");
  requirePlaceholder(mndaTerm[0], "MNDA Term");
  requirePlaceholder(confidentiality[0], "Term of Confidentiality");

  const introIndex = cover.findIndex((line) => line.startsWith("## "));
  const intro = cover[introIndex + 1];
  if (introIndex === -1 || intro === undefined || intro.startsWith("#")) {
    throw new Error("Mutual NDA cover page: introduction paragraph not found");
  }

  return {
    title: heading(cover[0], "# ", "cover page title"),
    intro: parseInline(intro),
    mndaTerm: { fixed: mndaTerm[0], untilTerminated: mndaTerm[1] },
    confidentialityTerm: { fixed: confidentiality[0], perpetual: confidentiality[1] },
    signingStatement: find(cover, (line) => line.startsWith("By signing"), "signing statement"),
    coverFooter: parseInline(cover[cover.length - 1]),
    termsTitle: heading(terms[0], "# ", "standard terms title"),
    clauses: parseClauses(terms),
    termsFooter: parseInline(terms[terms.length - 1]),
  };
}

function nonEmptyLines(markdown: string): string[] {
  return markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function heading(line: string | undefined, prefix: string, what: string): string {
  if (!line?.startsWith(prefix)) {
    throw new Error(`Mutual NDA template: ${what} not found`);
  }
  return line.slice(prefix.length).trim();
}

function find(lines: string[], test: (line: string) => boolean, what: string): string {
  const line = lines.find(test);
  if (line === undefined) throw new Error(`Mutual NDA cover page: ${what} not found`);
  return line;
}

/** Groups cover page lines under their `### ` headings. */
function splitSections(lines: string[]): Map<string, string[]> {
  const sections = new Map<string, string[]>();
  let current: string[] | undefined;
  for (const line of lines) {
    if (line.startsWith("### ")) {
      current = [];
      sections.set(line.slice(4).trim(), current);
    } else {
      current?.push(line);
    }
  }
  return sections;
}

/** Returns the two checkbox options (`- [x] ...` / `- [ ] ...`) of a cover page section. */
function options(sections: Map<string, string[]>, name: string): [string, string] {
  const found = (sections.get(name) ?? [])
    .map((line) => /^- \[[ x]\]\s+(.+)$/.exec(line)?.[1])
    .filter((text): text is string => text !== undefined);
  if (found.length !== 2) {
    throw new Error(`Mutual NDA cover page: expected 2 options under "${name}", found ${found.length}`);
  }
  return [found[0], found[1]];
}

function requirePlaceholder(option: string, name: string) {
  if (!YEARS_PLACEHOLDER.test(option)) {
    throw new Error(`Mutual NDA cover page: "${name}" option has no year placeholder`);
  }
}

function parseClauses(lines: string[]): Clause[] {
  const clauses = lines.flatMap((line) => {
    const match = /^(\d+)\.\s+\*\*(.+?)\*\*\.\s+(.+)$/.exec(line);
    return match
      ? [{ number: Number(match[1]), title: match[2], body: parseInline(match[3]) }]
      : [];
  });
  if (clauses.length === 0) {
    throw new Error("Mutual NDA standard terms: no numbered clauses found");
  }
  return clauses;
}
