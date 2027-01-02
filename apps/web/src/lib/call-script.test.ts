import { expect, it } from "vitest";

import { callScript } from "@/lib/call-script";
import type { Lead, WebsiteStatus } from "@/lib/types";

const profile = { display_name: "Ada", brand_name: "", profile_kind: "solo" } as const;

function opening(website_status: WebsiteStatus, opportunity: Lead["opportunity"] = "no_website"): string {
  const lead = {
    business_name: "Rock Ltd",
    area: "Abeokuta",
    niche: "contractor",
    sector: "quarry",
    opportunity,
    website_status,
    rating: null,
    reviews: null,
    deal_value: null,
    currency: "NGN",
  } as const;
  return callScript(lead, profile, false)[0].say[1];
}

it("says only what was seen about the website", () => {
  expect(opening("none")).toContain("could not find a website");
  expect(opening("unsure")).not.toContain("could not find");
  expect(opening("live")).not.toContain("could not find");
  expect(opening("dead", "broken_website")).toContain("did not open");
  expect(opening("parked", "broken_website")).toContain("placeholder page");
});
