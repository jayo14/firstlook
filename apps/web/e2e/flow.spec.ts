import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import { addLead, openNewAccount, PHOTO, signIn, watchErrors } from "./helpers";

test("a lead goes from added to a live site", async ({ page, context, browser }) => {
  // Marking a request as sent is refused once, because there are no bank details yet.
  const noErrors = watchErrors(page, /409 \(Conflict\)/);
  await signIn(page);

  await addLead(page, { name: "Tola's Kitchen", area: "Yaba", phone: "0803 000 0100" });
  await expect(page.getByRole("heading", { name: "Tola's Kitchen" })).toBeVisible();

  await test.step("check the facts and add a photo", async () => {
    for (const name of ["No working website", "Phone is on WhatsApp", "Photos collected", "Public info only"]) {
      await page.getByRole("checkbox", { name }).click();
      await expect(page.getByRole("checkbox", { name })).toBeChecked();
    }
    await expect(page.getByText("Everything is confirmed.")).toBeVisible();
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
    const counted = visitor.waitForResponse((response) => response.url().endsWith("/views"));
    await visitor.goto(url);
    await expect(visitor.getByRole("heading", { name: "Lunch in Yaba today" })).toBeVisible();
    await expect(visitor.getByText("Concept preview by Tobi")).toBeVisible();
    await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
    await expect(visitor.getByRole("img", { name: "Tola's Kitchen in Yaba" })).toHaveJSProperty("complete", true);
    await visitor.getByRole("button", { name: "Today", exact: true }).click();
    await expect(visitor.getByText("People who search for you have no page to open.")).toBeVisible();
    // This visit must be counted before the message goes out, or it would count as an answer to it.
    await counted;
  });

  await test.step("send the message, undo, and send it again", async () => {
    await context.route("https://wa.me/**", (route) => route.fulfill({ body: "WhatsApp" }));
    await page.getByRole("link", { name: "4. Message" }).click();
    // The first message has no link, and the preview follows when they answer.
    await expect(page.getByLabel(/Message to/)).toHaveValue(/could not find a website for it/);
    await expect(page.getByLabel(/Message to/)).not.toHaveValue(/http/);
    await page.getByRole("tab", { name: "Send the preview" }).click();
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
    await expect(status).toHaveValue("CONTACTED");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(status).toHaveValue("PREVIEW_READY");
    await open();
    await expect(status).toHaveValue("CONTACTED");
  });

  await test.step("the maker is told when the business opens the page", async () => {
    const counted = visitor.waitForResponse((response) => response.url().endsWith("/views"));
    await visitor.reload();
    expect((await counted).status()).toBe(204);
    await page.reload();
    await expect(page.getByLabel("Status of Tola's Kitchen")).toHaveValue("PREVIEW_VIEWED");
    await page.getByRole("button", { name: /Notices, \d new/ }).click();
    await expect(page.getByText("Tola's Kitchen opened the preview.").first()).toBeVisible();
    await page.keyboard.press("Escape");
  });

  await test.step("ask for a deposit and record it", async () => {
    await page.getByRole("link", { name: "5. Deal" }).click();
    await page.getByRole("button", { name: "New request" }).click();
    await page.getByLabel("What you will do").fill("One-page website");
    await page.getByLabel("Total", { exact: true }).fill("150000");
    await expect(page.getByText(/They pay ₦75,000 to start/)).toBeVisible();
    await page.getByRole("button", { name: "Save request" }).click();
    await page.getByRole("button", { name: "Mark as sent" }).click();
    await page.getByRole("button", { name: "Open Settings" }).click();
    await page.getByLabel("Bank", { exact: true }).fill("Example Bank");
    await page.getByLabel("Account name").fill("Tobi Ade");
    await page.getByLabel("Account number").fill("0123456789");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();

    await page.goto("/app/payments");
    await page.getByRole("button", { name: "Mark as sent" }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: /Download request/ }).click();
    expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
    await page.getByRole("button", { name: "Deposit received" }).click();
    await expect(page.getByRole("button", { name: "Paid in full" })).toBeVisible();
  });

  await test.step("hand the site over", async () => {
    await page.getByRole("link", { name: "Tola's Kitchen" }).click();
    await expect(page.getByLabel("Status of Tola's Kitchen")).toHaveValue("DEPOSIT_PAID");
    await page.getByRole("button", { name: "Hand over the site" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Hand over the site" }).click();
    await expect(page.getByText("The site was handed over")).toBeVisible();
    await visitor.reload();
    await expect(visitor.getByRole("heading", { name: "Lunch in Yaba today" })).toBeVisible();
    await expect(visitor.getByText("Concept preview by Tobi")).toBeHidden();
    await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute("content", "index, follow");
  });

  noErrors();
});

test("setup ends with a real search and a first preview", async ({ page }) => {
  // The first search in an area reads the open dataset over the network.
  test.setTimeout(240_000);
  const noErrors = watchErrors(page);
  await openNewAccount(page);
  const next = page.getByRole("button", { name: "Continue" });
  await page.getByText("Freelancer", { exact: true }).click();
  await next.click();
  await expect(page.getByLabel("Currency")).toHaveValue("NGN");
  await next.click();
  await page.getByText("Event centres", { exact: true }).click();
  await next.click();
  await page.getByLabel("Your name").fill("Tobi");
  await next.click();
  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.getByLabel("Area").fill("Ikorodu");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByText(/in Ikorodu have no website/)).toBeVisible({ timeout: 180_000 });
  await page.getByRole("button", { name: "Make its preview" }).first().click();
  // Saving starts with a last look for a website, on the real web.
  await expect(page.getByLabel("Live preview")).toBeVisible({ timeout: 40_000 });

  await page.goto("/app/find");
  await page.getByLabel("Area").fill("Ikorodu");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByRole("link", { name: "Open lead" })).toHaveCount(1);
  await page.getByRole("button", { name: "Save lead" }).first().click();
  await expect(page.getByRole("link", { name: "Open lead" })).toHaveCount(2, { timeout: 40_000 });

  await page.getByRole("button", { name: /^Kind of business/ }).click();
  await expect(page.getByRole("menuitemradio", { name: "Event centres" })).toBeChecked();
  await expect(page.getByRole("menuitemradio")).toHaveCount(17);
  await page.getByRole("menuitemradio", { name: "All kinds" }).click();
  await expect(page.getByText(/^(Hotels and short-lets|Real estate|Private schools)\. /).first()).toBeVisible();

  const results = page.url();
  await page.goto("/app/settings?tab=ai");
  await page.getByRole("button", { name: "Add the Serper key" }).click();
  await page.getByLabel("Key", { exact: true }).fill("good-serper-key-1234");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/2,490 credits left/)).toBeVisible();
  await page.goto(results);
  // Ratings are kept for a month, so a run soon after another one finds them already there.
  const first = page.getByText("4.5 from 132 reviews").first();
  const check = page.getByRole("button", { name: "Check ratings" });
  await expect(first.or(check).first()).toBeVisible();
  if (await check.isVisible()) await check.click();
  await expect(page.getByText("Busy and well rated").first()).toBeVisible({ timeout: 40_000 });
  await expect(first).toBeVisible();
  noErrors();
});

test("a lead moves across the board", async ({ page }) => {
  await signIn(page);
  await addLead(page, { name: "Board Hall", area: "Yaba", phone: "0803 000 0401" });
  await expect(page.getByRole("heading", { name: "Board Hall" })).toBeVisible();
  await page.goto("/app/leads?view=board");
  const column = (name: string) => page.getByRole("region", { name, exact: true });
  const card = page.getByRole("link", { name: /Board Hall/ });

  const from = await column("Found")
    .getByRole("link", { name: /Board Hall/ })
    .boundingBox();
  const to = await column("Contacted").boundingBox();
  if (!from || !to) throw new Error("The board is not visible");
  await page.mouse.move(from.x + 20, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + 120, { steps: 12 });
  await page.mouse.up();
  await expect(column("Contacted").getByRole("link", { name: /Board Hall/ })).toBeVisible();

  await page.reload();
  await expect(column("Contacted").getByRole("link", { name: /Board Hall/ })).toBeVisible();
  await card.click();
  await expect(page.getByLabel("Status of Board Hall")).toHaveValue("CONTACTED");
});

test("a call has its script, and its result plans the next step", async ({ page }) => {
  const noErrors = watchErrors(page);
  await signIn(page);
  await addLead(page, { name: "Call Hall", area: "Yaba", phone: "0803 000 0501" });
  await expect(page.getByRole("heading", { name: "Call Hall" })).toBeVisible();
  await page.goto("/app");
  await page.getByRole("link", { name: "Call", exact: true }).click();

  const script = page.getByRole("list", { name: "Call script" });
  await expect(script.getByText(/I came across Call Hall while looking at businesses in Yaba/)).toBeVisible();
  await expect(page.getByRole("link", { name: /^Call 0803/ })).toHaveAttribute("href", "tel:+2348030000501");
  await expect(page.getByRole("link", { name: "Connect AI to use this" })).toBeVisible();

  await page.getByRole("button", { name: "No answer" }).click();
  await expect(page.getByText("You will get a reminder tomorrow.")).toBeVisible();
  await page.getByRole("button", { name: "Interested", exact: true }).click();
  await page.getByRole("link", { name: "Send the preview" }).click();
  await page.getByRole("button", { name: "Make it now" }).click();
  await expect(page.getByLabel(/Message to/)).toHaveValue(/\/p\/call-hall-yaba/);
  noErrors();
});

test("a sector lead is filtered, exported and gets its own page", async ({ page, browser }) => {
  // Publishing is refused once, because a customer has no name yet.
  const noErrors = watchErrors(page, /422 \(Unprocessable/);
  await signIn(page);
  await page.goto("/app/leads?add=1");
  await page.getByLabel("Business name").fill("Olumo Rock Quarry");
  await page.getByRole("dialog").getByLabel("Sector").selectOption({ label: "Quarry and mining" });
  await page.getByLabel("Their website").selectOption({ label: "Dead website" });
  await page.getByRole("dialog").getByLabel("Area").fill("Abeokuta");
  await page.getByLabel("Phone", { exact: true }).fill("0803 000 0601");
  await page.getByLabel("Old or broken website").fill("olumo.example");
  await page.getByRole("button", { name: "Save lead" }).click();
  await expect(page.getByText("Broken website. Quarry and mining in Abeokuta")).toBeVisible();

  await page.getByRole("link", { name: "2. Preview" }).click();
  const live = page.getByLabel("Live preview");
  await expect(live.getByText("Ask for a quote on WhatsApp")).toBeVisible();
  await expect(live.getByText("has not confirmed them")).toBeVisible();
  await page.getByRole("button", { name: "Add a customer" }).click();
  await page.getByLabel("Words of customer 1").fill("They came on time.");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByText("This cannot be empty.")).toBeVisible();
  await page.getByLabel("Name of customer 1").fill("Bola");
  await page.getByLabel("Source of customer 1").fill("Google review");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByText("Published", { exact: true })).toBeVisible();
  const url = (await page.getByRole("link", { name: /\/p\/olumo-rock-quarry/ }).getAttribute("href")) ?? "";

  const visitor = await (await browser.newContext({ viewport: { width: 375, height: 800 } })).newPage();
  await visitor.goto(url);
  await expect(visitor.getByText("Not the official website.")).toBeVisible();
  await expect(visitor.getByRole("heading", { name: "Materials" })).toBeVisible();
  await expect(visitor.getByText("They came on time.")).toBeVisible();
  await expect(visitor.getByRole("link", { name: "Ask for a quote on WhatsApp" })).toHaveAttribute(
    "href",
    /wa\.me\/2348030000601\?text=Hello%20Olumo/,
  );
  expect(await visitor.evaluate(() => document.documentElement.scrollWidth)).toBe(375);

  await page.goto("/app/leads");
  const lead = page.getByRole("link", { name: /^Olumo Rock Quarry/ });
  await page.getByLabel("Sector").selectOption({ label: "Law firm" });
  await expect(page.getByText("No leads match")).toBeVisible();
  await page.getByLabel("Sector").selectOption({ label: "Quarry and mining" });
  await page.getByLabel("Website", { exact: true }).selectOption({ label: "Dead website" });
  await page.getByLabel("Last call").selectOption({ label: "Not called" });
  await page.getByLabel("Next follow-up").selectOption({ label: "None planned" });
  await expect(lead).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export call list" }).click();
  const file = await readFile(await (await download).path(), "utf8");
  expect(file).toContain("Business,Sector,Phone,Website evidence,Opener,Sample URL");
  expect(file).toContain("Olumo Rock Quarry,Quarry and mining,0803 000 0601");
  expect(file).toContain("olumo.example does not load");
  expect(file).toContain(url);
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
  await expect(page.getByRole("link", { name: /^Adeola Hall/ })).toBeVisible();
  await page.getByLabel("Search leads by name").fill("short");
  await expect(page.getByRole("link", { name: /^Adeola Hall/ })).toBeHidden();
  await expect(page.getByRole("link", { name: /^Short Number/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Call now, Short Number" })).toHaveAttribute("href", /\/call$/);
});

test("form errors are shown next to their fields", async ({ page }) => {
  await signIn(page);
  await addLead(page, { name: "Bad Number", area: "Yaba", phone: "12345" });
  await expect(page.getByText(/This number is not valid/)).toBeVisible();
  await expect(page.getByLabel("Phone", { exact: true })).toHaveAttribute("aria-invalid", "true");
});

test("ai keys are tested, kept private, and the next provider takes over", async ({ page }) => {
  const key = "gsk_busy-e2e-secret-0000";
  const seen: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith("http")) return;
    const { hostname, pathname } = new URL(request.url());
    if (hostname !== "localhost") seen.push(`left the site: ${hostname}`);
    const sent = `${request.url()} ${request.postData() ?? ""}`;
    if (sent.includes(key) && pathname !== "/api/ai/providers") seen.push(`key sent to ${pathname}`);
  });
  page.on("response", async (response) => {
    if ((await response.text().catch(() => "")).includes(key)) seen.push(`key returned by ${response.url()}`);
  });

  await signIn(page);
  await page.goto("/app/settings?tab=ai");
  const connect = async (name: string, value: string) => {
    await page.getByRole("button", { name: "Add a provider" }).click();
    await page.getByRole("button", { name: new RegExp(`^${name}`) }).click();
    await page.getByLabel("Key", { exact: true }).fill(value);
    await page.getByRole("button", { name: "Test and save" }).click();
  };

  await connect("Groq", "gsk_bad-key-e2e-1111");
  await expect(page.getByText("Groq refused this key.")).toBeVisible();
  await page.getByLabel("Key", { exact: true }).fill(key);
  await page.getByRole("button", { name: "Test and save" }).click();
  await expect(page.getByRole("heading", { name: "Groq works" })).toBeVisible();
  await expect(page.getByRole("dialog").getByText("Free", { exact: true })).toHaveCount(3);
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByText("Key ending in 0000")).toBeVisible();

  await connect("OpenAI", "sk-good-key-e2e-2222");
  await expect(page.getByText("It has no free models for this key")).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByText("Key ending in 2222")).toBeVisible();

  await test.step("put openai first, then groq again, with the keyboard", async () => {
    const names = page.getByRole("list", { name: "AI providers" }).getByRole("heading", { level: 3 });
    await expect(names).toHaveText(["Groq", "OpenAI"]);
    for (const order of [
      ["OpenAI", "Groq"],
      ["Groq", "OpenAI"],
    ]) {
      await page.getByRole("button", { name: `Move ${order[0]}` }).focus();
      await page.keyboard.press("Space");
      await page.waitForTimeout(150);
      await page.keyboard.press("ArrowUp");
      await page.waitForTimeout(300);
      const saved = page.waitForResponse((response) => response.url().endsWith("/ai/providers/order"));
      await page.keyboard.press("Space");
      expect((await saved).status()).toBe(204);
      await page.reload();
      await expect(names).toHaveText(order);
    }
  });

  await test.step("connect and remove a research tool", async () => {
    await page.getByRole("button", { name: "Add the Serper key" }).click();
    await page.getByLabel("Key", { exact: true }).fill("bad-serper-key-3333");
    await page.getByRole("button", { name: "Test and save" }).click();
    await expect(page.getByText("Serper refused this key.")).toBeVisible();
    await page.getByLabel("Key", { exact: true }).fill("good-serper-key-4444");
    await page.getByRole("button", { name: "Test and save" }).click();
    await expect(page.getByText("Key ending in 4444. 2,490 credits left")).toBeVisible();
    await page.getByRole("button", { name: "More for Serper" }).click();
    await page.getByRole("menuitem", { name: "Remove" }).click();
    await expect(page.getByRole("button", { name: "Add the Serper key" })).toBeVisible();
  });

  await addLead(page, { name: "Glow Room", area: "Gbagada", phone: "0803 000 0301" });
  await page.getByRole("link", { name: "2. Preview" }).click();
  await page.getByRole("button", { name: "Rewrite with AI" }).click();
  await expect(page.getByLabel("Headline", { exact: true })).toHaveValue("Your chair is ready in Gbagada");
  await expect(page.getByText("Written by gpt-5-nano on OpenAI")).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirm 2 AI lines" })).toBeDisabled();
  await page.getByRole("button", { name: "Yes, keep it" }).first().click();
  await page.getByRole("button", { name: "Yes, keep it" }).click();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByText("Published", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "3. Call" }).click();
  await page.getByRole("button", { name: "They are busy and want to hang up" }).click();
  await page.getByRole("button", { name: "Write it" }).click();
  await expect(page.getByText("That is fine. Can I still send you the page to look at?")).toBeVisible();

  await page.goto("/app/settings?tab=ai");
  await page.getByRole("button", { name: "More for OpenAI" }).click();
  await page.getByRole("menuitem", { name: "Remove" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Key ending in 2222")).toBeHidden();
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain(key);
  expect(seen).toEqual([]);

  await page.goto("/app/settings?tab=account");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.waitForURL((url) => url.pathname === "/");
  await page.goto("/app");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("public pages can be read without running scripts", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  const pages = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url);
  expect(pages).toHaveLength(8);
  for (const url of pages) {
    const response = await request.get(new URL(url).pathname);
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain(`<link rel="canonical" href="${url.replace(/\/$/, "")}`);
    expect(html).toContain('property="og:image"');
    const [, data] = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/) ?? [];
    expect(JSON.parse(data)["@graph"].length).toBeGreaterThanOrEqual(4);
  }
  // Closed answers and tabs, and spaces between the words of the large sentence.
  const home = await (await request.get("/")).text();
  expect(home).toContain("Not while it is a concept.");
  expect(home).toContain("Law firms");
  expect(home.replace(/<[^>]+>/g, "")).toContain("You look for clients all day.");

  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("User-agent: OAI-SearchBot");
  expect(robots).toMatch(/Sitemap: http.*\/sitemap\.xml/);
  expect(robots).not.toMatch(/^Disallow: \/(app)?$/m);
  expect(await (await request.get("/llms.txt")).text()).toContain("# FirstLook");
  expect(await (await request.get("/sign-in")).text()).toContain('content="noindex');
});

test("public pages load without errors and send security headers", async ({ page }) => {
  const noErrors = watchErrors(page);
  const response = await page.goto("/");
  const policy = response?.headers()["content-security-policy"] ?? "";
  expect(policy).toContain("'strict-dynamic'");
  expect(policy).toContain("frame-ancestors 'none'");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("tab", { name: "Professional firms" }).click();
  await expect(page.getByText("Law firms")).toBeVisible();
  await expect(page.getByLabel("Example School and training preview")).toBeVisible();
  noErrors();
  expect((await page.goto("/p/no-such-page"))?.status()).toBe(404);
});
