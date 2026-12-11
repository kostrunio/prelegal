import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseInline, parseNdaTemplate } from "./parse";

const templatesDir = path.resolve(__dirname, "../../../../templates");
const cover = readFileSync(path.join(templatesDir, "Mutual-NDA-coverpage.md"), "utf8");
const terms = readFileSync(path.join(templatesDir, "Mutual-NDA.md"), "utf8");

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

  it("returns plain text unchanged", () => {
    expect(parseInline("No markup here.")).toEqual([{ kind: "text", text: "No markup here." }]);
  });
});

describe("parseNdaTemplate with the real Common Paper templates", () => {
  const template = parseNdaTemplate(cover, terms);

  it("reads the titles and introduction", () => {
    expect(template.title).toBe("Mutual Non-Disclosure Agreement");
    expect(template.termsTitle).toBe("Standard Terms");
    expect(template.intro[0]).toEqual({
      kind: "text",
      text: "This Mutual Non-Disclosure Agreement (the “MNDA”) consists of: (1) this Cover Page (“",
    });
  });

  it("reads both options for each term", () => {
    expect(template.mndaTerm.fixed).toBe("Expires [1 year(s)] from Effective Date.");
    expect(template.mndaTerm.untilTerminated).toBe(
      "Continues until terminated in accordance with the terms of the MNDA.",
    );
    expect(template.confidentialityTerm.fixed).toMatch(/^\[1 year\(s\)\] from Effective Date, but/);
    expect(template.confidentialityTerm.perpetual).toBe("In perpetuity.");
  });

  it("reads all 11 standard terms clauses in order", () => {
    expect(template.clauses.map((c) => c.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(template.clauses[0].title).toBe("Introduction");
    expect(template.clauses[10].title).toBe("General");
    expect(template.clauses[1].body).toContainEqual({ kind: "term", text: "Purpose" });
  });

  it("reads the signing statement and the CC BY 4.0 footers", () => {
    expect(template.signingStatement).toMatch(/^By signing this Cover Page/);
    for (const footer of [template.coverFooter, template.termsFooter]) {
      expect(footer).toContainEqual({
        kind: "link",
        text: "CC BY 4.0",
        href: "https://creativecommons.org/licenses/by/4.0/",
      });
    }
  });

  it("fails loudly when the template structure changes", () => {
    expect(() => parseNdaTemplate(cover.replace("### MNDA Term", "### Term"), terms)).toThrow(
      /MNDA Term/,
    );
    expect(() => parseNdaTemplate(cover, "# Standard Terms\n\nNo clauses.")).toThrow(/clauses/);
    expect(() => parseNdaTemplate(cover.replaceAll("[1 year(s)]", "one year"), terms)).toThrow(
      /placeholder/,
    );
  });
});
