import { expect, type Page } from "@playwright/test";
import type { FieldValues } from "../src/lib/documents/types";

export const PASSWORD = "correct horse";

/** An email no other test uses, as all tests share one database. */
export function uniqueEmail(): string {
  return `user-${crypto.randomUUID()}@example.com`;
}

/** Registers a new user through the API; the page shares its session cookie. */
export async function signUp(page: Page, email = uniqueEmail()): Promise<string> {
  await page.request.post("/api/auth/signup", { data: { email, password: PASSWORD } });
  return email;
}

export function preview(page: Page) {
  return page.getByRole("article", { name: "Document preview" });
}

/**
 * Sends a chat message while /api/chat is mocked: the "AI" chooses `documentId`, merges
 * `changes` into the fields the page sent and replies with `reply`. Resolves once shown.
 */
export async function chat(page: Page, documentId: string, changes: FieldValues = {}, reply = "Updated.") {
  await page.route("/api/chat", async (route) => {
    const { fields } = route.request().postDataJSON();
    await route.fulfill({ json: { reply, documentId, fields: { ...fields, ...changes } } });
  });
  await page.getByLabel("Your message").fill("Here are the details.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("list", { name: "Chat messages" })).toContainText(reply);
  await page.unroute("/api/chat");
}
