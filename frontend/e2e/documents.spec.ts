import { expect, test, type Page } from "@playwright/test";
import { chat, preview, signUp } from "./helpers";

/** Every field of the Pilot Agreement. */
const PILOT = {
  "Effective Date": "2027-01-15",
  "Pilot Period": "90 days",
  Customer: "Acme Inc.",
  "Customer Signatory Name": "Ada Lovelace",
  "Customer Signatory Title": "CEO",
  "Customer Notice Address": "ada@acme.test",
  Provider: "Globex",
  "Provider Signatory Name": "Alan Turing",
  "Provider Signatory Title": "CTO",
  "Provider Notice Address": "alan@globex.test",
  "General Cap Amount": "$10,000",
  "Governing Law": "Delaware",
  "Chosen Courts": "courts located in New Castle, DE",
};

test.beforeEach(async ({ page }) => {
  await signUp(page);
});

function nav(page: Page, name: string) {
  return page.getByRole("navigation", { name: "Main" }).getByRole("link", { name });
}

function savedDocuments(page: Page) {
  return page.getByRole("list", { name: "Saved documents" }).getByRole("listitem");
}

test("saves a document only once every field is filled in", async ({ page }) => {
  await page.goto("/create/");
  await chat(page, "pilot", { Customer: "Acme Inc." });
  await expect(page.getByText("It is saved to My documents once every field is filled in.")).toBeVisible();

  await nav(page, "My documents").click();
  await expect(page.getByText("No documents yet")).toBeVisible();

  await nav(page, "New document").click();
  await chat(page, "pilot", PILOT, "The agreement is complete.");
  await expect(page.getByText("Saved to My documents.")).toBeVisible();

  await nav(page, "My documents").click();
  await expect(savedDocuments(page)).toHaveCount(1);
  await expect(savedDocuments(page)).toContainText("Pilot Agreement");
  await expect(savedDocuments(page)).toContainText("Acme Inc. and Globex");
});

test("reopens a saved document to continue the chat, updating the same document", async ({ page }) => {
  await page.goto("/create/");
  await chat(page, "pilot", PILOT, "The agreement is complete.");
  await expect(page.getByText("Saved to My documents.")).toBeVisible();

  await page.goto("/documents/");
  await savedDocuments(page).getByRole("link").click();
  await expect(page).toHaveURL(/\/create\/\?id=\d+$/);
  await expect(page.getByRole("list", { name: "Chat messages" })).toContainText("The agreement is complete.");
  await expect(preview(page).getByLabel("Key terms")).toContainText("Pilot Period: 90 days");

  await chat(page, "pilot", { "Pilot Period": "60 days" }, "Changed to 60 days.");
  await expect(page.getByText("Saved to My documents.")).toBeVisible();

  await page.goto("/documents/");
  await expect(savedDocuments(page)).toHaveCount(1);
  await savedDocuments(page).getByRole("link").click();
  await expect(preview(page).getByLabel("Key terms")).toContainText("Pilot Period: 60 days");
  await expect(page.getByRole("list", { name: "Chat messages" })).toContainText("Changed to 60 days.");
});

test("shows the draft disclaimer with the document", async ({ page }) => {
  await page.goto("/create/");
  await chat(page, "csa");
  await expect(page.getByRole("note", { name: "Disclaimer" })).toContainText("reviewed by a qualified lawyer");
});

test("gives a saved document its own address, and New document starts afresh", async ({ page }) => {
  await page.goto("/create/");
  await chat(page, "pilot", PILOT, "The agreement is complete.");
  await expect(page).toHaveURL(/\/create\/\?id=\d+$/);
  await expect(nav(page, "My documents")).toHaveAttribute("aria-current", "page");

  await nav(page, "New document").click();
  await expect(page).toHaveURL("/create/");
  await expect(page.getByRole("list", { name: "Chat messages" })).not.toContainText("The agreement is complete.");
  await expect(page.getByRole("list", { name: "Supported documents" })).toBeVisible();
});

test("never saves another document type over a saved document", async ({ page }) => {
  await page.goto("/create/");
  await chat(page, "pilot", PILOT, "The agreement is complete.");
  await expect(page).toHaveURL(/\/create\/\?id=\d+$/);

  await chat(page, "mutual-nda", {}, "Let's draft an NDA instead.");
  await expect(page.getByText("It is saved to My documents once every field is filled in.")).toBeVisible();

  await page.goto("/documents/");
  await expect(savedDocuments(page)).toHaveCount(1);
  await expect(savedDocuments(page)).toContainText("Pilot Agreement");
});
