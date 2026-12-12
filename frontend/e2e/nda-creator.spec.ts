import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { getDocumentProxy } from "unpdf";
import { formatDate, todayIso } from "../src/lib/nda/build";

type PdfLine = { text: string; y: number; pageHeight: number };

/** Downloads the PDF and returns its text, one entry per text item with its position. */
async function downloadPdf(page: Page) {
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  const download = await downloadPromise;
  const pdf = await getDocumentProxy(new Uint8Array(await readFile(await download.path())));
  const pages: PdfLine[][] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const pdfPage = await pdf.getPage(n);
    const [, , , pageHeight] = pdfPage.view;
    const content = await pdfPage.getTextContent();
    pages.push(
      content.items
        .filter((item) => "str" in item && item.str.trim() !== "")
        .map((item) => {
          const { str, transform } = item as { str: string; transform: number[] };
          return { text: str, y: transform[5], pageHeight };
        }),
    );
  }
  const text = pages.flat().map((line) => line.text).join(" ").replace(/\s+/g, " ");
  return { pages, text };
}

function preview(page: Page) {
  return page.getByRole("article", { name: "NDA preview" });
}

async function fillParty(page: Page, party: 1 | 2, details: Record<string, string>) {
  const group = page.getByRole("group", { name: `Party ${party}` });
  for (const [label, value] of Object.entries(details)) {
    await group.getByLabel(label).fill(value);
  }
}

test("shows the Mutual NDA with Common Paper's defaults and today's date", async ({ page }) => {
  await page.goto("/nda/");

  await expect(preview(page).getByRole("heading", { name: "Mutual Non-Disclosure Agreement" })).toBeVisible();
  await expect(preview(page)).toContainText(
    "Evaluating whether to enter into a business relationship with the other party.",
  );
  await expect(preview(page)).toContainText(formatDate(todayIso())!);
  await expect(preview(page)).toContainText("Expires 1 year from Effective Date.");
  await expect(preview(page).getByRole("heading", { name: "Standard Terms" })).toBeVisible();
  await expect(preview(page)).toContainText("Equitable Relief");
  await expect(page.getByText("10 fields are still blank.")).toBeVisible();
});

test("updates the preview live as the form is filled in", async ({ page }) => {
  await page.goto("/nda/");

  await page.getByLabel("Governing Law").fill("Delaware");
  await page.getByLabel("Jurisdiction").fill("courts located in New Castle, DE");
  await expect(preview(page)).toContainText("Governing Law: Delaware");
  await expect(preview(page)).toContainText("Jurisdiction: courts located in New Castle, DE");

  await page.getByLabel("MNDA Term in years").fill("3");
  await expect(preview(page)).toContainText("Expires 3 years from Effective Date.");
  await page.getByRole("radio", { name: "Continues until terminated" }).check();
  await expect(preview(page)).toContainText(
    "Continues until terminated in accordance with the terms of the MNDA.",
  );
  await page.getByRole("radio", { name: "In perpetuity" }).check();
  await expect(preview(page)).toContainText("In perpetuity.");

  await page.getByLabel("Effective Date").fill("2027-01-15");
  await expect(preview(page)).toContainText("January 15, 2027");

  await fillParty(page, 1, {
    "Print Name": "Ada Lovelace",
    Title: "CEO",
    Company: "Acme Inc.",
    "Notice Address": "ada@acme.test",
  });
  await fillParty(page, 2, {
    "Print Name": "Alan Turing",
    Title: "CTO",
    Company: "Globex",
    "Notice Address": "alan@globex.test",
  });
  const company = preview(page).getByRole("row", { name: /Company/ });
  await expect(company).toContainText("Acme Inc.");
  await expect(company).toContainText("Globex");
  await expect(page.getByText("All fields are filled in.")).toBeVisible();
});

test("downloads the completed NDA as a PDF", async ({ page }) => {
  await page.goto("/nda/");
  await fillParty(page, 1, { Company: "Acme Inc." });
  await fillParty(page, 2, { Company: "Globex" });

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toBe("Mutual-NDA-Acme-Inc-Globex.pdf");
  const file = await readFile(await download.path());
  expect(file.subarray(0, 5).toString()).toBe("%PDF-");
  expect(file.length).toBeGreaterThan(5_000);
  await expect(page.getByRole("button", { name: "Download PDF" })).toBeEnabled();
});

test("prints Polish and other non-English letters correctly in the PDF", async ({ page }) => {
  await page.goto("/nda/");
  await fillParty(page, 1, {
    "Print Name": "Michał Żółkiewski",
    Company: "Łódź Śródmieście Sp. z o.o.",
  });
  await fillParty(page, 2, { "Print Name": "Ελένη Παπαδοπούλου", Company: "ООО Ромашка" });
  await page.getByLabel("Governing Law").fill("Zażółć gęślą jaźń");

  const { text } = await downloadPdf(page);

  for (const expected of [
    "Michał Żółkiewski",
    "Łódź Śródmieście Sp. z o.o.",
    "Ελένη Παπαδοπούλου",
    "ООО Ромашка",
    "Zażółć gęślą jaźń",
  ]) {
    expect(text).toContain(expected);
  }
});

test("keeps long text on the PDF pages instead of cutting it off", async ({ page }) => {
  await page.goto("/nda/");
  const modifications = Array.from({ length: 70 }, (_, i) => `Modification ${i + 1}.`).join("\n");
  await page.getByLabel("MNDA Modifications").fill(modifications);
  const address = Array.from({ length: 30 }, (_, i) => `Address line ${i + 1}`).join("\n");
  await fillParty(page, 1, { "Notice Address": address });

  const { pages, text } = await downloadPdf(page);

  expect(text).toContain("Modification 70.");
  expect(text).toContain("Address line 30");
  // Every piece of text must sit inside the printable page, not past its bottom edge.
  for (const line of pages.flat()) {
    expect(line.y, `"${line.text}" is off the page`).toBeGreaterThan(20);
    expect(line.y, `"${line.text}" is off the page`).toBeLessThan(line.pageHeight);
  }
});
