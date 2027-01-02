import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ConceptView } from "@/components/preview/concept-view";
import type { PageContent, PreviewPageProps } from "@/components/preview/parts";
import { PreviewPage } from "@/components/preview/preview-page";
import { NICHE_LABELS, SECTOR_LABELS, TRADE_LABELS } from "@/lib/labels";
import { changeSector, withoutBlanks } from "@/lib/preview-content";
import { actionLabel, readKind, SECTOR_PAGES, toKind, type SectionName } from "@/lib/sectors";
import { SECTORS, TRADES, type PreviewContent, type Sector } from "@/lib/types";

const EMPTY: PageContent = {
  headline: "The headline",
  subheadline: "",
  about: "",
  features: [],
  items: [],
  capacity: "",
  hours: "",
  address: "",
  map_url: null,
  accent: "rust",
};
const FULL: PageContent = {
  ...EMPTY,
  subheadline: "The line below",
  about: "The about text",
  features: ["Parking inside"],
  items: [{ name: "First project", detail: "In Lekki", price: "", is_sample: false }],
  services: [
    { name: "Real service", detail: "", is_sample: false },
    { name: "Usual service", detail: "", is_sample: true },
  ],
  certifications: [{ name: "Licence one", number: "LN 7" }],
  team: [{ name: "Ada Obi", role: "Director" }],
  coverage: ["Ogun State"],
  testimonials: [{ quote: "They finished on time.", author: "Bola", source: "Google review" }],
  whatsapp_message: "Hello & welcome?",
  address: "1 Main Road",
  hours: "Monday to Friday",
  map_url: "https://maps.app.goo.gl/abc",
};

function props(sector: Sector, content: PageContent): PreviewPageProps {
  return {
    template: "contractor",
    businessName: "Ade & Sons",
    area: "Ikeja",
    phone: "2348030000014",
    isConcept: false,
    content: { ...content, sector },
    photos: [1, 2, 3].map((id) => ({ src: `/photo-${id}.webp`, width: 1600, height: 1200 })),
  };
}

const render = (sector: Sector, content: PageContent, more: Partial<PreviewPageProps> = {}) =>
  renderToStaticMarkup(<PreviewPage {...props(sector, content)} {...more} />);

const concept = (sector: Sector, content: PageContent) =>
  renderToStaticMarkup(
    <ConceptView
      {...props(sector, content)}
      opportunity="broken_website"
      websiteStatus="parked"
      maker={{ name: "Tobi", whatsapp_number: null, email: null, logo_id: null }}
      audit={null}
      showBefore
    />,
  );

describe.each(SECTORS)("the %s page", (sector) => {
  const page = SECTOR_PAGES[sector];

  it("shows every detail that was typed in", () => {
    const html = render(sector, FULL);
    for (const text of [
      "The headline",
      "The line below",
      "The about text",
      "Parking inside",
      "First project",
      "Real service",
      "Licence one",
      "LN 7",
      "Ada Obi",
      "Director",
      "Ogun State",
      "They finished on time.",
      "Bola</b>, Google review",
      "1 Main Road",
      "Monday to Friday",
      "0803 000 0014",
      'href="tel:+2348030000014"',
      'href="https://wa.me/2348030000014?text=Hello%20%26%20welcome%3F"',
      'href="https://maps.app.goo.gl/abc"',
      actionLabel(sector, null),
      page.titles.services,
      page.titles.items,
      page.titles.certifications,
      page.titles.team,
      page.titles.coverage,
      page.titles.about,
    ])
      expect(html).toContain(text);
    expect(html.match(/<img/g)).toHaveLength(3);
    expect(html.match(/<h1/g)).toHaveLength(1);
    // Only the first photo may hold up the page.
    expect(html.match(/loading="lazy"/g)).toHaveLength(2);
  });

  it("says nothing about details it does not have", () => {
    const html = render(sector, EMPTY, { photos: [], phone: null });
    for (const title of [...Object.values(page.titles), "What customers say", "Good to know"])
      expect(html).not.toContain(title);
    expect(html).not.toMatch(/<img|wa\.me|tel:|★|stars|₦|null|undefined/);
  });

  it("is labelled as a concept, with its examples marked", () => {
    const html = concept(sector, FULL);
    expect(html).toContain("Concept preview by Tobi. Not the official website.");
    expect(html).toContain("Usual service");
    expect(html).toContain("has not confirmed them");
  });

  it("drops the examples once the site is live", () => {
    const html = render(sector, FULL);
    expect(html).not.toContain("Usual service");
    expect(html).not.toContain("Example");
    expect(html).not.toContain("Concept preview");
  });

  it("has every section in its order once", () => {
    const all: SectionName[] = [
      "about",
      "certifications",
      "coverage",
      "features",
      "gallery",
      "items",
      "services",
      "team",
      "testimonials",
    ];
    expect(page.order.toSorted()).toEqual(all);
  });
});

describe("sector pages", () => {
  it("use the button the person picked", () => {
    expect(render("law_firm", { ...EMPTY, action: "quote" })).toContain("Ask for a quote on WhatsApp");
    expect(render("law_firm", EMPTY)).toContain("Book a consultation on WhatsApp");
    expect(render("real_estate", EMPTY)).toContain("Book an inspection on WhatsApp");
  });

  it("make a map link from the address when none was given", () => {
    const html = render("clinic", { ...EMPTY, address: "1 Main Road" });
    expect(html).toContain("https://www.google.com/maps/search/?api=1&amp;query=Ade%20%26%20Sons%2C%201%20Main%20Road");
  });

  it("leave the general templates as they were", () => {
    const html = renderToStaticMarkup(<PreviewPage {...props("clinic", FULL)} content={{ ...EMPTY, sector: null }} />);
    expect(html).not.toContain("data-sector");
    expect(html).toContain("Ask for a quote on WhatsApp");
  });

  it("have a label for everything that can be picked", () => {
    for (const sector of SECTORS) expect(SECTOR_LABELS[sector]).toBeTruthy();
    for (const trade of TRADES) expect(TRADE_LABELS[trade]).toBeTruthy();
    expect(Object.keys(NICHE_LABELS)).toHaveLength(11);
  });
});

describe("editing", () => {
  const content = {
    ...FULL,
    sector: "quarry",
    action: "quote",
    photo_ids: [],
    unreviewed: [],
    audit: null,
    show_before: true,
  } as unknown as PreviewContent;

  it("drops blank rows, and keeps incomplete ones so they can be fixed", () => {
    const clean = withoutBlanks({
      ...content,
      services: [{ name: " ", detail: "", is_sample: true }],
      team: [{ name: "", role: "" }],
      coverage: ["", "Lagos"],
      testimonials: [
        { quote: "", author: "", source: "" },
        { quote: "Good", author: "", source: "" },
      ],
    });
    expect([clean.services, clean.team, clean.coverage]).toEqual([[], [], ["Lagos"]]);
    expect(clean.testimonials).toHaveLength(1);
  });

  it("does not carry one sector's examples into another", () => {
    const next = changeSector(content, "law_firm");
    expect(next.services.map(({ name }) => name)).toEqual(["Real service"]);
    expect([next.sector, next.action, next.whatsapp_message]).toEqual(["law_firm", null, ""]);
    expect(changeSector(content, "quarry")).toBe(content);
  });

  it("reads back what the dropdown holds", () => {
    expect(readKind(toKind({ sector: "solar", niche: "contractor" }))).toEqual({ sector: "solar", niche: null });
    expect(readKind(toKind({ sector: null, niche: "travel" }))).toEqual({ sector: null, niche: "travel" });
    expect(readKind("")).toEqual({ sector: null, niche: null });
  });
});
