/** A run of inline text inside a paragraph of an agreement. */
export type Inline =
  | { kind: "text"; text: string }
  | { kind: "strong"; text: string }
  /** A capitalized term defined on the Cover Page, e.g. "Customer". */
  | { kind: "term"; text: string }
  | { kind: "link"; text: string; href: string };

/** A numbered clause of the standard terms, e.g. "1.1", with its sub-clauses. */
export interface Clause {
  label: string;
  body: Inline[];
  children: Clause[];
}

export interface DocumentField {
  name: string;
  description: string;
  date?: boolean;
}

/** A supported document, as listed in templates/documents.json. */
export interface DocumentSpec {
  id: string;
  name: string;
  description: string;
  /** The standard terms file in templates/. */
  terms: string;
  /** The two parties, e.g. the "Customer" and the "Provider", and who each one is. */
  parties: [{ role: string; description: string }, { role: string; description: string }];
  /** The key terms shown on the cover page; party fields are added for each role. */
  fields: DocumentField[];
}

/** A supported document with its parsed standard terms. */
export interface DocumentTemplate {
  spec: DocumentSpec;
  termsTitle: string;
  clauses: Clause[];
  footer: Inline[] | null;
}

/** The values the AI has filled in, by field name. Missing means not answered yet. */
export type FieldValues = Record<string, string>;

/** A cover page value; `null` means it is still blank. */
export type FieldValue = string | null;

/** The filled-in agreement, rendered by both the HTML preview and the PDF. */
export interface FilledDocument {
  title: string;
  intro: string;
  keyTerms: { name: string; value: FieldValue }[];
  parties: [string, string];
  /**
   * Rows of the signature table; each row has one value per party. `signing` rows are
   * completed by hand when the parties sign, so their blanks are not counted.
   */
  signatureRows: { label: string; values: [FieldValue, FieldValue]; signing?: boolean }[];
  coverFooter: string;
  termsTitle: string;
  clauses: Clause[];
  termsFooter: Inline[] | null;
}
