import { readFile } from "node:fs/promises";

import { expect, type Page } from "@playwright/test";

export const PHOTO = "src/assets/photos/jollof.webp";

/** Sign in with a new address, using the link the worker really sent. */
export async function signIn(page: Page, name = "Tobi"): Promise<void> {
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
  await page.getByLabel("Your name").fill(name);
  await page.getByRole("button", { name: "Open my workspace" }).click();
  await expect(page.getByRole("heading", { name: "Start with one business" })).toBeVisible();
}

export async function addLead(page: Page, lead: { name: string; area: string; phone: string }): Promise<void> {
  await page.goto("/app/leads?add=1");
  await page.getByLabel("Business name").fill(lead.name);
  await page.getByRole("dialog").getByLabel("Area").fill(lead.area);
  await page.getByLabel("Phone", { exact: true }).fill(lead.phone);
  await page.getByRole("button", { name: "Save lead" }).click();
}

/** Collect browser errors. Call the returned function at the end to check there were none. */
export function watchErrors(page: Page): () => void {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return () => expect(errors).toEqual([]);
}
