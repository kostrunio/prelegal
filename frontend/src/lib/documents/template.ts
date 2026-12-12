import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseTerms } from "./parse";
import type { DocumentSpec, DocumentTemplate } from "./types";

/** The repository's shared templates/ directory, next to frontend/. */
const TEMPLATES_DIR = path.join(process.cwd(), "..", "templates");

/** Reads every supported document and parses its standard terms. Runs at build time. */
export async function loadTemplates(): Promise<DocumentTemplate[]> {
  const specs: DocumentSpec[] = JSON.parse(
    await readFile(path.join(TEMPLATES_DIR, "documents.json"), "utf8"),
  );
  return Promise.all(
    specs.map(async (spec) => {
      const { title, clauses, footer } = parseTerms(
        await readFile(path.join(TEMPLATES_DIR, spec.terms), "utf8"),
      );
      return { spec, termsTitle: title, clauses, footer };
    }),
  );
}
