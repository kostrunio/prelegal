import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildDocument, countBlanks, formatDate, pdfFileName, todayIso } from "./build";
import { parseTerms } from "./parse";
import type { DocumentSpec, DocumentTemplate, FieldValues } from "./types";

const templatesDir = path.resolve(__dirname, "../../../../templates");
const specs: DocumentSpec[] = JSON.parse(
  readFileSync(path.join(templatesDir, "documents.json"), "utf8"),
);

function template(id: string): DocumentTemplate {
  const spec = specs.find((s) => s.id === id)!;
  const { title, clauses, footer } = parseTerms(
    readFileSync(path.join(templatesDir, spec.terms), "utf8"),
  );
  return { spec, termsTitle: title, clauses, footer };
}

const PILOT_PARTIES: FieldValues = {
  Customer: "Acme Inc.",
  "Customer Signatory Name": "Ada Lovelace",
  "Customer Signatory Title": "CEO",
  "Customer Notice Address": "ada@acme.test",
  Provider: "Globex",
  "Provider Signatory Name": "Alan Turing",
  "Provider Signatory Title": "CTO",
  "Provider Notice Address": "alan@globex.test",
};

const PILOT_TERMS: FieldValues = {
  "Effective Date": "2027-01-15",
  "Pilot Period": "90 days",
  "General Cap Amount": "$10,000",
  "Governing Law": "Delaware",
  "Chosen Courts": "courts located in New Castle, DE",
};

describe("buildDocument", () => {
  it("lists the key terms, formatting dates and leaving missing ones blank", () => {
    const doc = buildDocument(template("pilot"), { "Effective Date": "2027-01-15", "Pilot Period": " 90 days " });
    expect(doc.title).toBe("Pilot Agreement");
    expect(doc.keyTerms).toEqual([
      { name: "Effective Date", value: "January 15, 2027" },
      { name: "Pilot Period", value: "90 days" },
      { name: "General Cap Amount", value: null },
      { name: "Governing Law", value: null },
      { name: "Chosen Courts", value: null },
    ]);
  });

  it("fills the signature table by party role, with the signing date as a blank", () => {
    const doc = buildDocument(template("pilot"), PILOT_PARTIES);
    expect(doc.parties).toEqual(["Customer", "Provider"]);
    expect(Object.fromEntries(doc.signatureRows.map((r) => [r.label, r.values]))).toEqual({
      Signature: ["", ""],
      "Print Name": ["Ada Lovelace", "Alan Turing"],
      Title: ["CEO", "CTO"],
      Company: ["Acme Inc.", "Globex"],
      "Notice Address": ["ada@acme.test", "alan@globex.test"],
      Date: [null, null],
    });
  });

  it("includes the parsed standard terms", () => {
    const doc = buildDocument(template("mutual-nda"), {});
    expect(doc.termsTitle).toBe("Standard Terms");
    expect(doc.clauses).toHaveLength(11);
    expect(doc.termsFooter).not.toBeNull();
  });
});

describe("countBlanks", () => {
  it("counts key terms and party details but not the signing dates", () => {
    expect(countBlanks(buildDocument(template("pilot"), {}))).toBe(5 + 8);
    expect(countBlanks(buildDocument(template("pilot"), PILOT_PARTIES))).toBe(5);
    expect(countBlanks(buildDocument(template("pilot"), { ...PILOT_PARTIES, ...PILOT_TERMS }))).toBe(0);
  });

  it("counts an invalid date as blank", () => {
    const doc = buildDocument(template("pilot"), { ...PILOT_PARTIES, ...PILOT_TERMS, "Effective Date": "soon" });
    expect(countBlanks(doc)).toBe(1);
  });
});

describe("formatDate", () => {
  it("formats valid ISO dates without time zone drift", () => {
    expect(formatDate("2026-01-01")).toBe("January 1, 2026");
    expect(formatDate("2024-02-29")).toBe("February 29, 2024");
  });

  it("returns null for missing or impossible dates", () => {
    expect(formatDate("")).toBeNull();
    expect(formatDate("2026-02-30")).toBeNull();
    expect(formatDate("12/11/2026")).toBeNull();
  });
});

describe("todayIso", () => {
  it("uses the local date", () => {
    expect(todayIso(new Date(2026, 11, 1, 23, 59))).toBe("2026-12-01");
  });
});

describe("pdfFileName", () => {
  it("names the file after the document and the companies", () => {
    expect(pdfFileName(buildDocument(template("pilot"), PILOT_PARTIES))).toBe(
      "Pilot-Agreement-Acme-Inc-Globex.pdf",
    );
    expect(pdfFileName(buildDocument(template("csa"), {}))).toBe("Cloud-Service-Agreement.pdf");
  });
});
