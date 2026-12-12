import { YEARS_PLACEHOLDER } from "./parse";
import type { FieldValue, NdaDocument, NdaFormValues, NdaTemplate, PartyDetails } from "./types";

/** Common Paper's suggested purpose, from the cover page template. */
export const DEFAULT_PURPOSE =
  "Evaluating whether to enter into a business relationship with the other party.";

const EMPTY_PARTY: PartyDetails = { name: "", title: "", company: "", noticeAddress: "" };

/** Starting form values: the Effective Date and both term lengths start blank so the AI asks about them. */
export function defaultFormValues(): NdaFormValues {
  return {
    purpose: DEFAULT_PURPOSE,
    effectiveDate: "",
    mndaTermType: "fixed",
    mndaTermYears: "",
    confidentialityType: "fixed",
    confidentialityYears: "",
    governingLaw: "",
    jurisdiction: "",
    modifications: "",
    parties: [{ ...EMPTY_PARTY }, { ...EMPTY_PARTY }],
  };
}

/** Fills the Mutual NDA template in with the user's form values. */
export function buildNda(template: NdaTemplate, values: NdaFormValues): NdaDocument {
  const [party1, party2] = values.parties;
  const pair = (pick: (party: PartyDetails) => string): [FieldValue, FieldValue] => [
    filled(pick(party1)),
    filled(pick(party2)),
  ];

  return {
    title: template.title,
    intro: template.intro,
    coverSections: [
      { heading: "Purpose", lines: [{ value: filled(values.purpose) }] },
      { heading: "Effective Date", lines: [{ value: formatDate(values.effectiveDate) }] },
      {
        heading: "MNDA Term",
        lines: [
          {
            value:
              values.mndaTermType === "fixed"
                ? withYears(template.mndaTerm.fixed, values.mndaTermYears)
                : template.mndaTerm.untilTerminated,
          },
        ],
      },
      {
        heading: "Term of Confidentiality",
        lines: [
          {
            value:
              values.confidentialityType === "fixed"
                ? withYears(template.confidentialityTerm.fixed, values.confidentialityYears)
                : template.confidentialityTerm.perpetual,
          },
        ],
      },
      {
        heading: "Governing Law & Jurisdiction",
        lines: [
          { label: "Governing Law", value: filled(values.governingLaw) },
          { label: "Jurisdiction", value: filled(values.jurisdiction) },
        ],
      },
      {
        heading: "MNDA Modifications",
        lines: [{ value: filled(values.modifications) ?? "None." }],
      },
    ],
    signingStatement: template.signingStatement,
    // The parties complete Signature and Date when they sign; Date is shown as a blank.
    signatureRows: [
      { label: "Signature", values: ["", ""] },
      { label: "Print Name", values: pair((p) => p.name) },
      { label: "Title", values: pair((p) => p.title) },
      { label: "Company", values: pair((p) => p.company) },
      { label: "Notice Address", values: pair((p) => p.noticeAddress) },
      { label: "Date", values: [null, null], signing: true },
    ],
    coverFooter: template.coverFooter,
    termsTitle: template.termsTitle,
    clauses: template.clauses,
    termsFooter: template.termsFooter,
  };
}

/** Number of values the user still has to fill in. Signing rows are completed by hand, so they don't count. */
export function countBlanks(doc: NdaDocument): number {
  const coverBlanks = doc.coverSections
    .flatMap((section) => section.lines)
    .filter((line) => line.value === null).length;
  const partyBlanks = doc.signatureRows
    .filter((row) => !row.signing)
    .flatMap((row) => row.values)
    .filter((value) => value === null).length;
  return coverBlanks + partyBlanks;
}

/** Formats an ISO date (YYYY-MM-DD) as e.g. "December 11, 2026"; null if missing or invalid. */
export function formatDate(iso: string): FieldValue {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Today's date in the user's local time zone, as YYYY-MM-DD. */
export function todayIso(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** A file name for the downloaded PDF, e.g. "Mutual-NDA-Acme-Globex.pdf". */
export function pdfFileName(values: NdaFormValues): string {
  const companies = values.parties
    .map((party) => party.company.trim().replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, ""))
    .filter(Boolean);
  return ["Mutual-NDA", ...companies].join("-") + ".pdf";
}

function filled(value: string): FieldValue {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

/** Replaces the `[1 year(s)]` placeholder; null when the count isn't a positive whole number. */
function withYears(option: string, years: string): FieldValue {
  const trimmed = years.trim();
  if (!/^\d+$/.test(trimmed) || Number(trimmed) < 1) return null;
  const count = Number(trimmed);
  return option.replace(YEARS_PLACEHOLDER, `${count} ${count === 1 ? "year" : "years"}`);
}
