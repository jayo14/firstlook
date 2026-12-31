import { expect, test } from "@playwright/test";

import { addLead, PHOTO, signIn, watchErrors } from "./helpers";

test("a lead goes from added to a live site", async ({ page, context, browser }) => {
  const noErrors = watchErrors(page);
  await signIn(page);

  await addLead(page, { name: "Tola's Kitchen", area: "Yaba", phone: "0803 000 0100" });
  await expect(page.getByRole("heading", { name: "Tola's Kitchen" })).toBeVisible();

  await test.step("check the facts and add a photo", async () => {
    for (const name of ["No working website", "Phone is on WhatsApp", "Photos collected", "Public info only"]) {
      await page.getByRole("checkbox", { name }).click();
      await expect(page.getByRole("checkbox", { name })).toBeChecked();
    }
    await expect(page.getByText("All four are confirmed.")).toBeVisible();
    await page.getByLabel("Add photos").setInputFiles(PHOTO);
    await expect(page.getByRole("img", { name: "Photo 1" })).toBeVisible({ timeout: 15_000 });
    await page.getByLabel("Notes").fill("Ask for Tola");
    await page.getByLabel("Notes").blur();
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  });

  let url = "";
  await test.step("edit and publish the preview", async () => {
    await page.getByRole("link", { name: "2. Preview" }).click();
    await page.getByLabel("Headline", { exact: true }).fill("Lunch in Yaba today");
    await expect(page.getByLabel("Live preview").getByText("Lunch in Yaba today")).toBeVisible();
    await expect(page.getByText("You have unsaved changes")).toBeVisible();
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(page.getByText("Published", { exact: true })).toBeVisible();
    url = (await page.getByRole("link", { name: /\/p\/tola-s-kitchen-yaba/ }).getAttribute("href")) ?? "";
  });

  const visitor = await (await browser.newContext()).newPage();
  await test.step("a visitor sees a concept that search engines skip", async () => {
    await visitor.goto(url);
    await expect(visitor.getByRole("heading", { name: "Lunch in Yaba today" })).toBeVisible();
    await expect(visitor.getByText("Concept preview by FirstLook")).toBeVisible();
    await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
    await expect(visitor.getByRole("img", { name: "Tola's Kitchen in Yaba" })).toHaveJSProperty("complete", true);
  });

  await test.step("pitch, undo, and pitch again", async () => {
    await context.route("https://wa.me/**", (route) => route.fulfill({ body: "WhatsApp" }));
    await page.getByRole("link", { name: "3. Pitch" }).click();
    await expect(page.getByLabel(/Message to/)).toHaveValue(new RegExp(url));
    const open = async () => {
      const popup = page.waitForEvent("popup");
      await page.getByRole("link", { name: "Open WhatsApp" }).click();
      const chat = new URL((await popup).url());
      expect(chat.pathname).toBe("/2348030000100");
      expect(chat.searchParams.get("text")).toContain(url);
      await (await popup).close();
    };
    const status = page.getByLabel("Status of Tola's Kitchen");
    await open();
    await expect(status).toHaveValue("PITCHED");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(status).toHaveValue("DEMO_READY");
    await open();
    await expect(status).toHaveValue("PITCHED");
    await status.selectOption("Deposit paid");
    await expect(status).toBeEnabled();
  });

  await test.step("mark the site as live", async () => {
    await page.getByRole("link", { name: "2. Preview" }).click();
    await page.getByRole("button", { name: "Mark as live" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Mark as live" }).click();
    await expect(page.getByLabel("Status of Tola's Kitchen")).toHaveValue("LIVE");
    await visitor.reload();
    await expect(visitor.getByText("Concept preview by FirstLook")).toBeHidden();
    await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute("content", "index, follow");
  });

  noErrors();
});

test("a csv file is checked, fixed and imported", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/leads/import");
  const csv =
    "business_name,niche,area,phone\nAdeola Hall,Event Centre,Ikorodu,08030000201\nShort Number,salon,Yaba,0803 000\n";
  await page
    .getByLabel("Choose a CSV file")
    .setInputFiles({ name: "leads.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.getByRole("heading", { name: "1 ready, 1 to fix" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Import 1 lead" })).toBeDisabled();
  await page.getByLabel("Phone for row 2").fill("0803 000 0202");
  await page.getByRole("button", { name: "Check again" }).click();
  await expect(page.getByRole("heading", { name: "All 2 are ready" })).toBeVisible();
  await page.getByRole("button", { name: "Import 2 leads" }).click();
  await expect(page.getByRole("link", { name: "Adeola Hall" })).toBeVisible();
  await page.getByLabel("Search leads by name").fill("short");
  await expect(page.getByRole("link", { name: "Adeola Hall" })).toBeHidden();
  await expect(page.getByRole("link", { name: "Short Number" })).toBeVisible();
});

test("form errors are shown next to their fields", async ({ page }) => {
  await signIn(page);
  await addLead(page, { name: "Bad Number", area: "Yaba", phone: "12345" });
  await expect(page.getByText(/This number is not valid/)).toBeVisible();
  await expect(page.getByLabel("Phone", { exact: true })).toHaveAttribute("aria-invalid", "true");
});

test("ai copy uses the person's key without our server seeing it", async ({ page }) => {
  const key = "sk-e2e-secret-key-0000";
  const leaks: string[] = [];
  page.on("request", (request) => {
    const seen = `${request.url()} ${request.postData() ?? ""} ${JSON.stringify(request.headers())}`;
    if (new URL(request.url()).hostname === "localhost" && seen.includes(key)) leaks.push(request.url());
  });
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  let headline = "Only ₦500 today";
  await page.route("https://api.openai.com/**", (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (route.request().url().endsWith("/models"))
      return route.fulfill({ json: { data: [{ id: "gpt-test" }] }, headers: cors });
    const content = JSON.stringify({ headline, subheadline: "Message us to book", about: "" });
    return route.fulfill({ json: { choices: [{ message: { content } }] }, headers: cors });
  });

  await signIn(page);
  await page.goto("/app/settings");
  await page.getByLabel("Key", { exact: true }).fill(key);
  await page.getByRole("button", { name: "Check key" }).click();
  await page.getByLabel("Model").selectOption("gpt-test");
  await page.getByRole("button", { name: "Save key" }).click();
  await expect(page.getByText("Key ending in 0000")).toBeVisible();

  await addLead(page, { name: "Glow Room", area: "Gbagada", phone: "0803 000 0301" });
  await page.getByRole("link", { name: "2. Preview" }).click();
  await page.getByRole("button", { name: "Rewrite with AI" }).click();
  await expect(page.getByText(/which is not in your details/)).toBeVisible();

  headline = "Your chair is ready in Gbagada";
  await page.getByRole("button", { name: "Rewrite with AI" }).click();
  await expect(page.getByLabel("Headline", { exact: true })).toHaveValue(headline);
  await expect(page.getByRole("button", { name: "Confirm 2 AI lines" })).toBeDisabled();
  await page.getByRole("button", { name: "Yes, keep it" }).first().click();
  await page.getByRole("button", { name: "Yes, keep it" }).click();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByText("Published", { exact: true })).toBeVisible();
  expect(leaks).toEqual([]);

  await page.goto("/app/settings");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.waitForURL((url) => url.pathname === "/");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(key);
  await page.goto("/app");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("public pages load without errors and send security headers", async ({ page }) => {
  const noErrors = watchErrors(page);
  const response = await page.goto("/");
  const policy = response?.headers()["content-security-policy"] ?? "";
  expect(policy).toContain("'strict-dynamic'");
  expect(policy).toContain("frame-ancestors 'none'");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("tab", { name: "Salon and food" }).click();
  await expect(page.getByLabel("Example Salon and food preview")).toBeVisible();
  noErrors();
  expect((await page.goto("/p/no-such-page"))?.status()).toBe(404);
});
