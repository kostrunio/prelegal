import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { formatDate, todayIso } from "../src/lib/nda/build";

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
  await page.goto("/");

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
  await page.goto("/");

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
  await page.goto("/");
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
