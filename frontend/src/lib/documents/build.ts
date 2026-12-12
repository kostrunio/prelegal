import type { DocumentTemplate, FieldValue, FieldValues, FilledDocument } from "./types";

/**
 * The field names for one party, matching the backend's `party_fields`:
 * e.g. "Customer" (its company name) and "Customer Signatory Name".
 */
export function partyFieldNames(role: string) {
  return {
    company: role,
    name: `${role} Signatory Name`,
    title: `${role} Signatory Title`,
    noticeAddress: `${role} Notice Address`,
  };
}

/** Fills a document's generated cover page in with the AI's values; the standard terms follow. */
export function buildDocument(template: DocumentTemplate, values: FieldValues): FilledDocument {
  const { spec } = template;
  const value = (name: string) => filled(values[name] ?? "");
  const [first, second] = spec.parties.map((party) => partyFieldNames(party.role));
  const pair = (pick: (names: typeof first) => string): [FieldValue, FieldValue] => [
    value(pick(first)),
    value(pick(second)),
  ];

  return {
    title: spec.name,
    intro: `This ${spec.name} consists of this Cover Page and the Common Paper Standard Terms below. Capitalized terms highlighted in the Standard Terms have the meanings given on this Cover Page.`,
    keyTerms: spec.fields.map((field) => ({
      name: field.name,
      value: field.date ? formatDate(values[field.name] ?? "") : value(field.name),
    })),
    parties: [spec.parties[0].role, spec.parties[1].role],
    signatureRows: [
      { label: "Signature", values: ["", ""] },
      { label: "Print Name", values: pair((p) => p.name) },
      { label: "Title", values: pair((p) => p.title) },
      { label: "Company", values: pair((p) => p.company) },
      { label: "Notice Address", values: pair((p) => p.noticeAddress) },
      // The parties complete Signature and Date when they sign; Date is shown as a blank.
      { label: "Date", values: [null, null], signing: true },
    ],
    coverFooter: `Based on the Common Paper ${spec.name}, free to use under CC BY 4.0.`,
    termsTitle: template.termsTitle,
    clauses: template.clauses,
    termsFooter: template.footer,
  };
}

/** Number of values the user still has to fill in. Signing rows are completed by hand, so they don't count. */
export function countBlanks(doc: FilledDocument): number {
  const termBlanks = doc.keyTerms.filter((term) => term.value === null).length;
  const partyBlanks = doc.signatureRows
    .filter((row) => !row.signing)
    .flatMap((row) => row.values)
    .filter((value) => value === null).length;
  return termBlanks + partyBlanks;
}

/** Formats an ISO date (YYYY-MM-DD) as e.g. "December 11, 2026"; null if missing or invalid. */
export function formatDate(iso: string): FieldValue {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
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

/** A file name for the downloaded PDF, e.g. "Cloud-Service-Agreement-Acme-Globex.pdf". */
export function pdfFileName(doc: FilledDocument): string {
  const company = doc.signatureRows.find((row) => row.label === "Company")!;
  const parts = [doc.title, ...company.values.map((value) => value ?? "")]
    .map((part) => part.trim().replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, ""))
    .filter(Boolean);
  return parts.join("-") + ".pdf";
}

function filled(value: string): FieldValue {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}
