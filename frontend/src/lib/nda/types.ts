/** A run of inline text inside a paragraph of the agreement. */
export type Inline =
  | { kind: "text"; text: string }
  | { kind: "strong"; text: string }
  /** A capitalized term defined on the Cover Page, e.g. "Purpose". */
  | { kind: "term"; text: string }
  | { kind: "link"; text: string; href: string };

/** The parts of the Common Paper Mutual NDA templates the app uses. */
export interface NdaTemplate {
  title: string;
  intro: Inline[];
  /** Option texts for the MNDA Term; `fixed` contains the `[1 year(s)]` placeholder. */
  mndaTerm: { fixed: string; untilTerminated: string };
  /** Option texts for the Term of Confidentiality; `fixed` contains the placeholder. */
  confidentialityTerm: { fixed: string; perpetual: string };
  signingStatement: string;
  coverFooter: Inline[];
  termsTitle: string;
  clauses: Clause[];
  termsFooter: Inline[];
}

export interface Clause {
  number: number;
  title: string;
  body: Inline[];
}

export interface PartyDetails {
  name: string;
  title: string;
  company: string;
  noticeAddress: string;
}

/** What the user enters in the form. Year counts are strings so inputs can be edited freely. */
export interface NdaFormValues {
  purpose: string;
  /** ISO date, YYYY-MM-DD. */
  effectiveDate: string;
  mndaTermType: "fixed" | "untilTerminated";
  mndaTermYears: string;
  confidentialityType: "fixed" | "perpetual";
  confidentialityYears: string;
  governingLaw: string;
  jurisdiction: string;
  modifications: string;
  parties: [PartyDetails, PartyDetails];
}

/** A cover page value; `null` means the user left it blank. */
export type FieldValue = string | null;

export interface CoverSection {
  heading: string;
  lines: { label?: string; value: FieldValue }[];
}

/** The filled-in agreement, rendered by both the HTML preview and the PDF. */
export interface NdaDocument {
  title: string;
  intro: Inline[];
  coverSections: CoverSection[];
  signingStatement: string;
  /**
   * Rows of the signature table; each row has one value per party. `signing` rows are
   * completed by hand when the parties sign, so their blanks are not counted.
   */
  signatureRows: { label: string; values: [FieldValue, FieldValue]; signing?: boolean }[];
  coverFooter: Inline[];
  termsTitle: string;
  clauses: Clause[];
  termsFooter: Inline[];
}
