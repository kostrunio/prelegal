import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { getDocumentProxy } from "unpdf";
import { todayIso } from "../src/lib/documents/build";
import type { FieldValues } from "../src/lib/documents/types";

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
  return { pages, text, filename: download.suggestedFilename() };
}

function preview(page: Page) {
  return page.getByRole("article", { name: "Document preview" });
}

/**
 * Sends a chat message while /api/chat is mocked: the "AI" chooses `documentId`, merges
 * `changes` into the fields the page sent and replies with `reply`. Resolves once shown.
 */
async function chat(page: Page, documentId: string, changes: FieldValues = {}, reply = "Updated.") {
  await page.route("/api/chat", async (route) => {
    const { fields } = route.request().postDataJSON();
    await route.fulfill({ json: { reply, documentId, fields: { ...fields, ...changes } } });
  });
  await page.getByLabel("Your message").fill("Here are the details.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("list", { name: "Chat messages" })).toContainText(reply);
  await page.unroute("/api/chat");
}

test("lists the supported documents until one is chosen", async ({ page }) => {
  await page.goto("/create/");

  const documents = page.getByRole("list", { name: "Supported documents" }).getByRole("listitem");
  await expect(documents).toHaveCount(11);
  await expect(documents.first()).toContainText("Mutual Non-Disclosure Agreement");
  await expect(preview(page)).toHaveCount(0);
});

test("greets the user and sends the conversation, document and date", async ({ page }) => {
  await page.goto("/create/");
  const messages = page.getByRole("list", { name: "Chat messages" });
  await expect(messages).toContainText("What do you need?");

  let sent: { messages: { role: string; content: string }[]; documentId: string | null; today: string } | undefined;
  await page.route("/api/chat", async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { reply: "We can't do leases. A Pilot Agreement?", documentId: null, fields: {} } });
  });
  await page.getByLabel("Your message").fill("I need a lease");
  await page.keyboard.press("Enter");

  await expect(messages).toContainText("We can't do leases. A Pilot Agreement?");
  expect(sent!.messages.at(-1)).toEqual({ role: "user", content: "I need a lease" });
  expect(sent!.documentId).toBeNull();
  expect(sent!.today).toBe(todayIso());
  await expect(page.getByLabel("Your message")).toHaveValue("");
});

test("keeps the message and shows an error when the assistant fails", async ({ page }) => {
  await page.goto("/create/");
  await page.route("/api/chat", (route) => route.fulfill({ status: 500 }));
  await page.getByLabel("Your message").fill("Acme and Globex");
  await page.getByRole("button", { name: "Send" }).click();

  await expect(page.getByText("The assistant could not answer. Please try again.")).toBeVisible();
  await expect(page.getByLabel("Your message")).toHaveValue("Acme and Globex");
  await expect(page.getByRole("list", { name: "Chat messages" })).not.toContainText(
    "Acme and Globex",
  );
});

test("keeps what the user typed while waiting if the assistant fails", async ({ page }) => {
  await page.goto("/create/");
  let fail!: () => void;
  await page.route("/api/chat", async (route) => {
    await new Promise<void>((resolve) => (fail = resolve));
    await route.fulfill({ status: 500 });
  });
  await page.getByLabel("Your message").fill("First message");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Thinking…")).toBeVisible();
  await page.getByLabel("Your message").fill("Second thought");
  fail();

  await expect(page.getByText("The assistant could not answer. Please try again.")).toBeVisible();
  await expect(page.getByLabel("Your message")).toHaveValue("Second thought");
});

test("shows the chosen document and fills it in as the assistant answers", async ({ page }) => {
  await page.goto("/create/");

  await chat(page, "pilot", {}, "Let's draft a Pilot Agreement.");
  await expect(preview(page).getByRole("heading", { name: "Pilot Agreement", level: 1 })).toBeVisible();
  await expect(preview(page).getByRole("columnheader", { name: "Customer" })).toBeVisible();
  await expect(preview(page)).toContainText("1.1 Access and Use.");
  // 5 key terms and 8 party details; the signing dates are blank but not counted.
  await expect(page.getByText("13 fields are still blank.")).toBeVisible();
  await expect(preview(page).getByRole("row", { name: /^Date/ }).getByText("[blank]")).toHaveCount(2);

  await chat(page, "pilot", { "Effective Date": "2027-01-15", "Pilot Period": "90 days" });
  const keyTerms = preview(page).getByLabel("Key terms");
  await expect(keyTerms).toContainText("Effective Date: January 15, 2027");
  await expect(keyTerms).toContainText("Pilot Period: 90 days");
  await expect(page.getByText("11 fields are still blank.")).toBeVisible();

  await chat(page, "pilot", {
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
  });
  const company = preview(page).getByRole("row", { name: /Company/ });
  await expect(company).toContainText("Acme Inc.");
  await expect(company).toContainText("Globex");
  await expect(page.getByText("All fields are filled in.")).toBeVisible();
});

test("switches to another document when the assistant chooses one", async ({ page }) => {
  await page.goto("/create/");
  await chat(page, "csa", { Customer: "Acme Inc." });
  await expect(preview(page).getByRole("heading", { level: 1 })).toHaveText("Cloud Service Agreement");

  await chat(page, "mutual-nda");
  await expect(preview(page).getByRole("heading", { level: 1 })).toHaveText("Mutual Non-Disclosure Agreement");
  await expect(preview(page).getByRole("columnheader", { name: "Party 1" })).toBeVisible();
  await expect(preview(page)).toContainText("Standard Terms");
});

test("downloads the document as a PDF named after it and the companies", async ({ page }) => {
  await page.goto("/create/");
  await chat(page, "csa", { Customer: "Acme Inc.", Provider: "Globex", "Subscription Period": "12 months" });

  const { text, filename } = await downloadPdf(page);

  expect(filename).toBe("Cloud-Service-Agreement-Acme-Inc-Globex.pdf");
  expect(text).toContain("Subscription Period: 12 months");
  expect(text).toContain("Restrictions on Customer");
  await expect(page.getByRole("button", { name: "Download PDF" })).toBeEnabled();
});

test("prints Polish and other non-English letters correctly in the PDF", async ({ page }) => {
  await page.goto("/create/");
  await chat(page, "mutual-nda", {
    "Governing Law": "Zażółć gęślą jaźń",
    "Party 1 Signatory Name": "Michał Żółkiewski",
    "Party 1": "Łódź Śródmieście Sp. z o.o.",
    "Party 2 Signatory Name": "Ελένη Παπαδοπούλου",
    "Party 2": "ООО Ромашка",
  });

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
  await page.goto("/create/");
  const modifications = Array.from({ length: 70 }, (_, i) => `Modification ${i + 1}.`).join("\n");
  const address = Array.from({ length: 30 }, (_, i) => `Address line ${i + 1}`).join("\n");
  await chat(page, "mutual-nda", { "MNDA Modifications": modifications, "Party 1 Notice Address": address });

  const { pages, text } = await downloadPdf(page);

  expect(text).toContain("Modification 70.");
  expect(text).toContain("Address line 30");
  // Every piece of text must sit inside the printable page, not past its bottom edge.
  for (const line of pages.flat()) {
    expect(line.y, `"${line.text}" is off the page`).toBeGreaterThan(20);
    expect(line.y, `"${line.text}" is off the page`).toBeLessThan(line.pageHeight);
  }
});
