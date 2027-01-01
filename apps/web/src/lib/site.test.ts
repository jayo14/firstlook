import { describe, expect, it } from "vitest";

import { QUESTIONS } from "@/components/site/questions";
import { guideSchema, homeSchema } from "@/lib/schema";
import { pageMetadata, SITE_PAGES } from "@/lib/site";

const BRAND = " | FirstLook".length;

describe("public pages", () => {
  it.each(SITE_PAGES)("$path has a title and description that fit in search results", ({ title, description }) => {
    expect(title.length + BRAND).toBeGreaterThanOrEqual(48);
    expect(title.length + BRAND).toBeLessThanOrEqual(60);
    expect(description.length).toBeGreaterThanOrEqual(110);
    expect(description.length).toBeLessThanOrEqual(155);
  });

  it("have different titles, descriptions and addresses", () => {
    for (const key of ["title", "description", "path"] as const) {
      expect(new Set(SITE_PAGES.map((page) => page[key])).size).toBe(SITE_PAGES.length);
    }
  });

  it("name their own address as the canonical one", () => {
    for (const page of SITE_PAGES) expect(pageMetadata(page).alternates?.canonical).toBe(page.path);
  });
});

it("never claims a rating for FirstLook or anyone else", () => {
  const all = JSON.stringify([homeSchema(QUESTIONS), ...SITE_PAGES.map(guideSchema)]);
  expect(all).not.toMatch(/aggregateRating|ratingValue|"Review"/);
});
