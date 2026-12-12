import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseInline, parseTerms } from "./parse";
import type { Clause, DocumentSpec, Inline } from "./types";

const templatesDir = path.resolve(__dirname, "../../../../templates");
const specs: DocumentSpec[] = JSON.parse(
  readFileSync(path.join(templatesDir, "documents.json"), "utf8"),
);
const terms = (file: string) => parseTerms(readFileSync(path.join(templatesDir, file), "utf8"));

function flatten(clauses: Clause[]): Clause[] {
  return clauses.flatMap((clause) => [clause, ...flatten(clause.children)]);
}

describe("parseInline", () => {
  it("splits bold, defined terms and links out of plain text", () => {
    expect(
      parseInline(
        'Use for the <span class="coverpage_link">Purpose</span> (“**MNDA**”), see [the site](https://example.com).',
      ),
    ).toEqual([
      { kind: "text", text: "Use for the " },
      { kind: "term", text: "Purpose" },
      { kind: "text", text: " (“" },
      { kind: "strong", text: "MNDA" },
      { kind: "text", text: "”), see " },
      { kind: "link", text: "the site", href: "https://example.com" },
      { kind: "text", text: "." },
    ]);
  });

  it("turns headers into bold, drops anchors and reads every term tag", () => {
    expect(
      parseInline(
        '<span class="header_3" id="1.1">Access.</span> <span id="5.3.a">if</span> <span class="keyterms_link">Fees</span> and <span class="orderform_link" id="2">Order Date</span>',
      ),
    ).toEqual([
      { kind: "strong", text: "Access." },
      { kind: "text", text: " if " },
      { kind: "term", text: "Fees" },
      { kind: "text", text: " and " },
      { kind: "term", text: "Order Date" },
    ]);
  });

  it("reads autolinks", () => {
    expect(parseInline("at <https://commonpaper.com/x>.")).toEqual([
      { kind: "text", text: "at " },
      { kind: "link", text: "https://commonpaper.com/x", href: "https://commonpaper.com/x" },
      { kind: "text", text: "." },
    ]);
  });
});

describe("parseTerms", () => {
  it("nests numbered clauses and labels them 1., 1.1 and a.", () => {
    const csa = terms("CSA.md");
    expect(csa.title).toBe("Cloud Service Agreement");
    expect(csa.clauses[0].label).toBe("1.");
    expect(csa.clauses[0].body).toEqual([{ kind: "strong", text: "Service" }]);
    expect(csa.clauses[0].children[0].label).toBe("1.1");
    expect(csa.clauses[1].children[0].children.map((c) => c.label)).toEqual(["a.", "b."]);
    expect(csa.footer).toBeNull();
  });

  it("reads the Mutual NDA's flat clauses and footer", () => {
    const nda = terms("Mutual-NDA.md");
    expect(nda.title).toBe("Standard Terms");
    expect(nda.clauses).toHaveLength(11);
    expect(nda.clauses[0].body[0]).toEqual({ kind: "strong", text: "Introduction" });
    expect(nda.footer?.[0]).toMatchObject({ kind: "text" });
  });

  it("keeps clauses nested four levels deep", () => {
    const deepest = flatten(terms("DPA.md").clauses).find((c) => c.label === "iii.");
    expect(deepest?.body[0]).toMatchObject({ kind: "text" });
  });

  it("rejects text that is not a clause before the end", () => {
    expect(() => parseTerms("# T\n\nStray line\n\n1. Clause")).toThrow(/unexpected line/);
  });

  it.each(specs.map((spec) => [spec.terms]))("parses %s with no markup left over", (file) => {
    const parsed = terms(file);
    const runs: Inline[] = flatten(parsed.clauses).flatMap((c) => c.body);
    expect(runs.length).toBeGreaterThan(0);
    for (const run of runs) expect(run.text).not.toMatch(/<span|<\/span>|\*\*/);
    expect(runs.some((run) => run.kind === "term")).toBe(true);
  });
});
