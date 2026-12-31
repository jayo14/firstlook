import { readFile } from "node:fs/promises";

import { expect, type Page } from "@playwright/test";

export const PHOTO = "src/assets/photos/jollof.webp";

/** Open the sign-in link the worker really sent to a new address. It leads to the setup steps. */
export async function openNewAccount(page: Page): Promise<void> {
  const log = process.env.E2E_MAIL_LOG;
  if (!log) throw new Error("Set E2E_MAIL_LOG to the worker's log file");
  const email = `e2e-${crypto.randomUUID()}@example.com`;
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByRole("status").filter({ hasText: email })).toBeVisible();

  let link = "";
  await expect(async () => {
    const mail = (await readFile(log, "utf8")).split(`Email to ${email}`)[1] ?? "";
    link = /https?:\/\/\S+\/auth\/verify#\S+/.exec(mail)?.[0] ?? "";
    expect(link).not.toBe("");
  }).toPass();
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "How do you work?" })).toBeVisible();
}

/** Sign in with a new address and skip the setup steps, which have a test of their own. */
export async function signIn(page: Page, name = "Tobi"): Promise<void> {
  await openNewAccount(page);
  const headers = { Origin: new URL(page.url()).origin };
  expect((await page.request.patch("/api/me", { headers, data: { display_name: name } })).ok()).toBe(true);
  expect((await page.request.post("/api/me/onboarded", { headers })).ok()).toBe(true);
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "Find your first business" })).toBeVisible();
}

export async function addLead(page: Page, lead: { name: string; area: string; phone: string }): Promise<void> {
  await page.goto("/app/leads?add=1");
  await page.getByLabel("Business name").fill(lead.name);
  await page.getByRole("dialog").getByLabel("Area").fill(lead.area);
  await page.getByLabel("Phone", { exact: true }).fill(lead.phone);
  await page.getByRole("button", { name: "Save lead" }).click();
}

/** Collect browser errors, except the ones a test causes on purpose. Call the returned function at the end to check there were none. */
export function watchErrors(page: Page, expected?: RegExp): () => void {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error" && !expected?.test(message.text())) errors.push(message.text());
  });
  return () => expect(errors).toEqual([]);
}
