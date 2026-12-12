import { expect, test } from "@playwright/test";

test("signs in with any email and password and opens the document creator", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  await page.getByLabel("Email").fill("someone@example.com");
  await page.getByLabel("Password").fill("anything");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL("/create/");
  await expect(page.getByRole("heading", { name: "Document creator" })).toBeVisible();
});

test("requires an email and password before signing in", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/");
});

test("signs out back to the login page", async ({ page }) => {
  await page.goto("/create/");
  await page.getByRole("link", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("the backend reports it is healthy", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(await response.json()).toEqual({ status: "ok" });
});
