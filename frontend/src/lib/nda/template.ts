import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseNdaTemplate } from "./parse";
import type { NdaTemplate } from "./types";

/** The repository's shared templates/ directory, next to frontend/. */
const TEMPLATES_DIR = path.join(process.cwd(), "..", "templates");

/** Reads and parses the Mutual NDA templates. Runs at build time in the static export. */
export async function loadNdaTemplate(): Promise<NdaTemplate> {
  const [cover, terms] = await Promise.all([
    readFile(path.join(TEMPLATES_DIR, "Mutual-NDA-coverpage.md"), "utf8"),
    readFile(path.join(TEMPLATES_DIR, "Mutual-NDA.md"), "utf8"),
  ]);
  return parseNdaTemplate(cover, terms);
}
