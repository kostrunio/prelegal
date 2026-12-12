import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildNda,
  countBlanks,
  DEFAULT_PURPOSE,
  defaultFormValues,
  formatDate,
  pdfFileName,
  todayIso,
} from "./build";
import { parseNdaTemplate } from "./parse";
import type { NdaDocument, NdaFormValues } from "./types";

const templatesDir = path.resolve(__dirname, "../../../../templates");
const template = parseNdaTemplate(
  readFileSync(path.join(templatesDir, "Mutual-NDA-coverpage.md"), "utf8"),
  readFileSync(path.join(templatesDir, "Mutual-NDA.md"), "utf8"),
);

function completeValues(overrides: Partial<NdaFormValues> = {}): NdaFormValues {
  return {
    ...defaultFormValues(),
    effectiveDate: "2026-12-11",
    mndaTermYears: "1",
    confidentialityYears: "1",
    governingLaw: "Delaware",
    jurisdiction: "courts located in New Castle, DE",
    parties: [
      { name: "Ada Lovelace", title: "CEO", company: "Acme Inc.", noticeAddress: "ada@acme.test" },
      { name: "Alan Turing", title: "CTO", company: "Globex", noticeAddress: "alan@globex.test" },
    ],
    ...overrides,
  };
}

function section(doc: NdaDocument, heading: string) {
  const found = doc.coverSections.find((s) => s.heading === heading);
  if (!found) throw new Error(`no section ${heading}`);
  return found.lines;
}

describe("buildNda", () => {
  it("fills every cover page value from the form", () => {
    const doc = buildNda(template, completeValues());

    expect(section(doc, "Purpose")).toEqual([{ value: DEFAULT_PURPOSE }]);
    expect(section(doc, "Effective Date")).toEqual([{ value: "December 11, 2026" }]);
    expect(section(doc, "MNDA Term")).toEqual([{ value: "Expires 1 year from Effective Date." }]);
    expect(section(doc, "Term of Confidentiality")[0].value).toMatch(
      /^1 year from Effective Date, but in the case of trade secrets/,
    );
    expect(section(doc, "Governing Law & Jurisdiction")).toEqual([
      { label: "Governing Law", value: "Delaware" },
      { label: "Jurisdiction", value: "courts located in New Castle, DE" },
    ]);
    expect(section(doc, "MNDA Modifications")).toEqual([{ value: "None." }]);
    expect(countBlanks(doc)).toBe(0);
  });

  it("fills in both parties, leaves the signature empty and shows the signing date as a blank", () => {
    const rows = Object.fromEntries(
      buildNda(template, completeValues()).signatureRows.map((r) => [r.label, r.values]),
    );
    expect(rows).toEqual({
      Signature: ["", ""],
      "Print Name": ["Ada Lovelace", "Alan Turing"],
      Title: ["CEO", "CTO"],
      Company: ["Acme Inc.", "Globex"],
      "Notice Address": ["ada@acme.test", "alan@globex.test"],
      Date: [null, null],
    });
  });

  it("uses plural years and the open-ended options", () => {
    const fixed = buildNda(
      template,
      completeValues({ mndaTermYears: "3", confidentialityYears: " 5 " }),
    );
    expect(section(fixed, "MNDA Term")[0].value).toBe("Expires 3 years from Effective Date.");
    expect(section(fixed, "Term of Confidentiality")[0].value).toMatch(/^5 years from/);

    const open = buildNda(
      template,
      completeValues({ mndaTermType: "untilTerminated", confidentialityType: "perpetual" }),
    );
    expect(section(open, "MNDA Term")[0].value).toBe(
      "Continues until terminated in accordance with the terms of the MNDA.",
    );
    expect(section(open, "Term of Confidentiality")[0].value).toBe("In perpetuity.");
  });

  it("marks missing or invalid values as blank and counts them", () => {
    const doc = buildNda(
      template,
      completeValues({
        purpose: "   ",
        effectiveDate: "",
        mndaTermYears: "0",
        confidentialityYears: "1.5",
        governingLaw: "",
        parties: [
          { name: "", title: "", company: "Acme", noticeAddress: "" },
          { name: "Alan", title: "CTO", company: "Globex", noticeAddress: "alan@globex.test" },
        ],
      }),
    );
    expect(section(doc, "Purpose")[0].value).toBeNull();
    expect(section(doc, "Effective Date")[0].value).toBeNull();
    expect(section(doc, "MNDA Term")[0].value).toBeNull();
    expect(section(doc, "Term of Confidentiality")[0].value).toBeNull();
    // purpose, date, 2 terms, governing law + party 1 name, title, address
    expect(countBlanks(doc)).toBe(8);
  });

  it("starts with Common Paper's purpose and a blank date and term lengths", () => {
    const values = defaultFormValues();
    expect(values.purpose).toBe(DEFAULT_PURPOSE);
    expect(values.effectiveDate).toBe("");
    expect(values.mndaTermYears).toBe("");
    expect(values.confidentialityYears).toBe("");
    expect(values.parties[0]).not.toBe(values.parties[1]);
  });
});

describe("formatDate", () => {
  it("formats valid ISO dates without time zone drift", () => {
    expect(formatDate("2026-01-01")).toBe("January 1, 2026");
    expect(formatDate("2024-02-29")).toBe("February 29, 2024");
  });

  it("rejects missing and impossible dates", () => {
    expect(formatDate("")).toBeNull();
    expect(formatDate("2026-02-30")).toBeNull();
    expect(formatDate("11/12/2026")).toBeNull();
  });
});

describe("todayIso", () => {
  it("uses the local calendar date", () => {
    expect(todayIso(new Date(2026, 11, 1, 23, 59))).toBe("2026-12-01");
  });
});

describe("pdfFileName", () => {
  it("names the file after both companies", () => {
    expect(pdfFileName(completeValues())).toBe("Mutual-NDA-Acme-Inc-Globex.pdf");
  });

  it("falls back to a generic name when companies are blank", () => {
    expect(pdfFileName(defaultFormValues())).toBe("Mutual-NDA.pdf");
  });
});
