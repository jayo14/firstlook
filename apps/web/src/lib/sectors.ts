import type { Action, Niche, Sector } from "@/lib/types";

/** How each sector's page is laid out, and the words of its sections. The first words of a new page come from the API. */

export type Hero = "wide" | "arch" | "letter" | "card";
export type SectionName =
  "services" | "items" | "gallery" | "features" | "certifications" | "team" | "coverage" | "testimonials" | "about";

type SectorPage = {
  hero: Hero;
  heading: string;
  /** What the main button does unless the person picks another. */
  action: Action;
  /** The button's words when it is about a booking. */
  booking: string;
  order: SectionName[];
  titles: { services: string; items: string; certifications: string; team: string; coverage: string; about: string };
  /** Words for the editor. */
  item: { add: string; name: string };
  licence: string;
};

const SANS = "font-sans font-semibold tracking-[-0.04em]";
const LIGHT = "font-sans font-medium tracking-[-0.045em]";
const SERIF = "font-serif font-normal tracking-[-0.025em]";
const ROUND = "font-round font-bold tracking-[-0.035em]";

export const SECTOR_PAGES: Record<Sector, SectorPage> = {
  construction: {
    hero: "wide",
    heading: SANS,
    action: "quote",
    booking: "Book a site visit",
    order: ["items", "gallery", "services", "certifications", "team", "features", "coverage", "testimonials", "about"],
    titles: {
      services: "What we build",
      items: "Projects",
      certifications: "Registrations and licences",
      team: "Who runs your site",
      coverage: "Where we build",
      about: "About the company",
    },
    item: { add: "Add a project", name: "Four-bedroom duplex" },
    licence: "COREN registration",
  },
  quarry: {
    hero: "wide",
    heading: SANS,
    action: "quote",
    booking: "Book a site visit",
    order: ["services", "features", "coverage", "items", "gallery", "certifications", "team", "testimonials", "about"],
    titles: {
      services: "Materials",
      items: "Supplied to",
      certifications: "Licences and permits",
      team: "Who to talk to",
      coverage: "Where we deliver",
      about: "About the quarry",
    },
    item: { add: "Add a project supplied", name: "Road base for an estate" },
    licence: "Quarry lease",
  },
  law_firm: {
    hero: "letter",
    heading: SERIF,
    action: "consultation",
    booking: "Book a meeting",
    order: ["services", "team", "about", "certifications", "features", "items", "coverage", "gallery", "testimonials"],
    titles: {
      services: "What we help with",
      items: "Matters we have handled",
      certifications: "Admissions and memberships",
      team: "Your lawyers",
      coverage: "Where we practise",
      about: "About the firm",
    },
    item: { add: "Add a matter", name: "Land title for a family" },
    licence: "Nigerian Bar Association",
  },
  real_estate: {
    hero: "card",
    heading: LIGHT,
    action: "booking",
    booking: "Book an inspection",
    order: ["items", "gallery", "services", "coverage", "features", "team", "certifications", "testimonials", "about"],
    titles: {
      services: "How we help",
      items: "Listings",
      certifications: "Registrations",
      team: "Your agents",
      coverage: "Areas we cover",
      about: "About us",
    },
    item: { add: "Add a listing", name: "Three-bedroom flat" },
    licence: "LASRERA registration",
  },
  logistics: {
    hero: "wide",
    heading: SANS,
    action: "quote",
    booking: "Book a pickup",
    order: ["services", "coverage", "features", "items", "gallery", "certifications", "team", "testimonials", "about"],
    titles: {
      services: "What we move",
      items: "Fleet",
      certifications: "Licences and insurance",
      team: "Who to talk to",
      coverage: "Routes we run",
      about: "About the company",
    },
    item: { add: "Add a vehicle", name: "30-tonne flatbed" },
    licence: "Goods in transit insurance",
  },
  clinic: {
    hero: "card",
    heading: LIGHT,
    action: "booking",
    booking: "Book a visit",
    order: ["services", "team", "features", "certifications", "gallery", "items", "about", "coverage", "testimonials"],
    titles: {
      services: "What we offer",
      items: "Packages",
      certifications: "Registrations",
      team: "Who you will see",
      coverage: "Who we serve",
      about: "About the clinic",
    },
    item: { add: "Add a package", name: "Full health check" },
    licence: "HEFAMAA registration",
  },
  private_school: {
    hero: "letter",
    heading: ROUND,
    action: "booking",
    booking: "Book a school visit",
    order: ["services", "gallery", "features", "about", "team", "certifications", "items", "coverage", "testimonials"],
    titles: {
      services: "Classes",
      items: "Clubs and activities",
      certifications: "Approvals",
      team: "Who teaches here",
      coverage: "School bus areas",
      about: "About the school",
    },
    item: { add: "Add an activity", name: "Coding club" },
    licence: "Ministry of Education approval",
  },
  event_centre: {
    hero: "arch",
    heading: SERIF,
    action: "booking",
    booking: "Ask about a date",
    order: ["features", "gallery", "items", "services", "about", "testimonials", "team", "certifications", "coverage"],
    titles: {
      services: "What people celebrate here",
      items: "Halls and packages",
      certifications: "Permits",
      team: "Who will help you",
      coverage: "Easy to reach from",
      about: "About the venue",
    },
    item: { add: "Add a hall or package", name: "Main hall, full day" },
    licence: "Safety certificate",
  },
  hotel_shortlet: {
    hero: "arch",
    heading: SERIF,
    action: "booking",
    booking: "Ask about a room",
    order: ["items", "gallery", "features", "services", "about", "coverage", "testimonials", "team", "certifications"],
    titles: {
      services: "What you can ask for",
      items: "Rooms",
      certifications: "Registrations",
      team: "Your hosts",
      coverage: "Close to",
      about: "About the place",
    },
    item: { add: "Add a room", name: "One-bedroom flat" },
    licence: "Tourism board registration",
  },
  auto: {
    hero: "card",
    heading: SANS,
    action: "booking",
    booking: "Book a time",
    order: ["items", "gallery", "services", "features", "certifications", "team", "coverage", "testimonials", "about"],
    titles: {
      services: "What we do",
      items: "Cars available",
      certifications: "Certifications",
      team: "Who works on your car",
      coverage: "Where we come to you",
      about: "About us",
    },
    item: { add: "Add a car", name: "Toyota Corolla" },
    licence: "Authorised dealer certificate",
  },
  solar: {
    hero: "card",
    heading: LIGHT,
    action: "quote",
    booking: "Book a load check",
    order: ["services", "items", "gallery", "features", "certifications", "coverage", "team", "testimonials", "about"],
    titles: {
      services: "What we install",
      items: "Installations",
      certifications: "Certifications",
      team: "Your installers",
      coverage: "Where we install",
      about: "About the company",
    },
    item: { add: "Add an installation", name: "5 kVA system for a home" },
    licence: "NEMSA certification",
  },
  manufacturing: {
    hero: "wide",
    heading: SANS,
    action: "quote",
    booking: "Book a factory visit",
    order: ["services", "items", "gallery", "certifications", "features", "coverage", "team", "testimonials", "about"],
    titles: {
      services: "What you can order",
      items: "Products",
      certifications: "Standards and approvals",
      team: "Who to talk to",
      coverage: "Where we supply",
      about: "About the factory",
    },
    item: { add: "Add a product", name: "Packaging film" },
    licence: "SON or NAFDAC number",
  },
};

export const ACTION_LABELS: Record<Action, string> = {
  quote: "Ask for a quote",
  consultation: "Book a consultation",
  booking: "Make a booking",
};

export function actionLabel(sector: Sector, action: Action | null): string {
  const page = SECTOR_PAGES[sector];
  const chosen = action ?? page.action;
  return chosen === "booking" ? page.booking : ACTION_LABELS[chosen];
}

/** One value for a dropdown that holds both the sectors and the wider types. */
export type Kind = `sector:${Sector}` | `niche:${Niche}`;

export function toKind({ sector, niche }: { sector: Sector | null; niche: Niche }): Kind {
  return sector ? `sector:${sector}` : `niche:${niche}`;
}

/** The API works out the type of a sector by itself. */
export function readKind(kind: string): { sector: Sector | null; niche: Niche | null } {
  const [group, value] = kind.split(":");
  return group === "sector"
    ? { sector: value as Sector, niche: null }
    : { sector: null, niche: (value || null) as Niche | null };
}
