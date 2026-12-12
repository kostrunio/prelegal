import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { getDocumentProxy } from "unpdf";
import { formatDate, todayIso } from "../src/lib/nda/build";
import type { NdaFormValues } from "../src/lib/nda/types";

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

type Party = NdaFormValues["parties"][number];
const NO_PARTY: Party = { name: "", title: "", company: "", noticeAddress: "" };

/**
 * Sends a chat message while /api/chat is mocked: the "AI" applies `changes` to the fields
 * the page sent and replies with `reply`. Resolves once the reply is shown.
 */
async function chat(page: Page, changes: Partial<NdaFormValues>, reply = "Updated.") {
  await page.route("/api/chat", async (route) => {
    const { fields } = route.request().postDataJSON();
    await route.fulfill({ json: { reply, fields: { ...fields, ...changes } } });
  });
  await page.getByLabel("Your message").fill("Here are the details.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("list", { name: "Chat messages" })).toContainText(reply);
  await page.unroute("/api/chat");
}

function parties(first: Partial<Party>, second: Partial<Party> = {}): NdaFormValues["parties"] {
  return [
    { ...NO_PARTY, ...first },
    { ...NO_PARTY, ...second },
  ];
}

test("shows the Mutual NDA with Common Paper's purpose and a blank date and terms", async ({ page }) => {
  await page.goto("/nda/");

  await expect(preview(page).getByRole("heading", { name: "Mutual Non-Disclosure Agreement" })).toBeVisible();
  await expect(preview(page)).toContainText(
    "Evaluating whether to enter into a business relationship with the other party.",
  );
  await expect(preview(page)).not.toContainText(formatDate(todayIso())!);
  await expect(preview(page)).not.toContainText("Expires 1 year from Effective Date.");
  await expect(preview(page).getByRole("heading", { name: "Standard Terms" })).toBeVisible();
  await expect(preview(page)).toContainText("Equitable Relief");
  // The signing dates show as blanks but are completed by hand, so they are not counted.
  await expect(preview(page).getByRole("row", { name: /^Date/ }).getByText("[blank]")).toHaveCount(2);
  await expect(page.getByText("13 fields are still blank.")).toBeVisible();
});

test("greets the user and shows the reply from the chat", async ({ page }) => {
  await page.goto("/nda/");
  const messages = page.getByRole("list", { name: "Chat messages" });
  await expect(messages).toContainText("who are the two parties");

  let sent: { messages: { role: string; content: string }[]; today: string } | undefined;
  await page.route("/api/chat", async (route) => {
    sent = route.request().postDataJSON();
    const { fields } = sent as unknown as { fields: NdaFormValues };
    await route.fulfill({ json: { reply: "Which state's law applies?", fields } });
  });
  await page.getByLabel("Your message").fill("Acme and Globex");
  await page.keyboard.press("Enter");

  await expect(messages).toContainText("Acme and Globex");
  await expect(messages).toContainText("Which state's law applies?");
  expect(sent!.messages.at(-1)).toEqual({ role: "user", content: "Acme and Globex" });
  expect(sent!.today).toBe(todayIso());
  await expect(page.getByLabel("Your message")).toHaveValue("");
});

test("keeps the message and shows an error when the assistant fails", async ({ page }) => {
  await page.goto("/nda/");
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
  await page.goto("/nda/");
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

test("updates the preview live as the assistant fills in the fields", async ({ page }) => {
  await page.goto("/nda/");

  await chat(page, { governingLaw: "Delaware", jurisdiction: "courts located in New Castle, DE" });
  await expect(preview(page)).toContainText("Governing Law: Delaware");
  await expect(preview(page)).toContainText("Jurisdiction: courts located in New Castle, DE");

  await chat(page, { mndaTermYears: "3" }, "Three years it is.");
  await expect(preview(page)).toContainText("Expires 3 years from Effective Date.");
  await chat(
    page,
    { mndaTermType: "untilTerminated", confidentialityType: "perpetual" },
    "Switched both terms.",
  );
  await expect(preview(page)).toContainText(
    "Continues until terminated in accordance with the terms of the MNDA.",
  );
  await expect(preview(page)).toContainText("In perpetuity.");

  await chat(page, { effectiveDate: "2027-01-15" }, "Date set.");
  await expect(preview(page)).toContainText("January 15, 2027");

  await chat(
    page,
    {
      parties: parties(
        { name: "Ada Lovelace", title: "CEO", company: "Acme Inc.", noticeAddress: "ada@acme.test" },
        { name: "Alan Turing", title: "CTO", company: "Globex", noticeAddress: "alan@globex.test" },
      ),
    },
    "Parties added.",
  );
  const company = preview(page).getByRole("row", { name: /Company/ });
  await expect(company).toContainText("Acme Inc.");
  await expect(company).toContainText("Globex");
  await expect(page.getByText("All fields are filled in.")).toBeVisible();
});

test("downloads the completed NDA as a PDF", async ({ page }) => {
  await page.goto("/nda/");
  await chat(page, { parties: parties({ company: "Acme Inc." }, { company: "Globex" }) });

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
  await chat(page, {
    governingLaw: "Zażółć gęślą jaźń",
    parties: parties(
      { name: "Michał Żółkiewski", company: "Łódź Śródmieście Sp. z o.o." },
      { name: "Ελένη Παπαδοπούλου", company: "ООО Ромашка" },
    ),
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
  await page.goto("/nda/");
  const modifications = Array.from({ length: 70 }, (_, i) => `Modification ${i + 1}.`).join("\n");
  const address = Array.from({ length: 30 }, (_, i) => `Address line ${i + 1}`).join("\n");
  await chat(page, { modifications, parties: parties({ noticeAddress: address }) });

  const { pages, text } = await downloadPdf(page);

  expect(text).toContain("Modification 70.");
  expect(text).toContain("Address line 30");
  // Every piece of text must sit inside the printable page, not past its bottom edge.
  for (const line of pages.flat()) {
    expect(line.y, `"${line.text}" is off the page`).toBeGreaterThan(20);
    expect(line.y, `"${line.text}" is off the page`).toBeLessThan(line.pageHeight);
  }
});
