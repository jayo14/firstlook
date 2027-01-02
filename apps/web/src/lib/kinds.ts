import type { Lead, Niche, Sector, Trade } from "@/lib/types";

/** The list in the search, in groups. Each line says what a website would take off their hands. */
export const TRADE_GROUPS: { label: string; trades: { value: Trade; gain: string }[] }[] = [
  {
    label: "Health and learning",
    trades: [
      { value: "clinics", gain: "Appointments, doctors, test results" },
      { value: "schools", gain: "Admissions, fees, results portal" },
      { value: "training", gain: "Course dates, sign-up, payments" },
    ],
  },
  {
    label: "Property and stays",
    trades: [
      { value: "hotels", gain: "Direct bookings without commission" },
      { value: "event_centres", gain: "Free dates, quotes, deposits" },
      { value: "real_estate", gain: "Listings, inspections, buyers abroad" },
    ],
  },
  {
    label: "Building and industry",
    trades: [
      { value: "construction", gain: "Past projects, quotes, site visits" },
      { value: "quarries", gain: "Price requests by size and tonnage" },
      { value: "manufacturing", gain: "Product list, bulk orders, distributors" },
      { value: "solar", gain: "Load calculator, quotes, warranties" },
      { value: "furniture", gain: "Catalogue, custom orders, payments" },
    ],
  },
  {
    label: "Professional firms",
    trades: [
      { value: "law_firms", gain: "Trust, consultations, client documents" },
      { value: "consultants", gain: "Trust, consultations, client portal" },
    ],
  },
  {
    label: "Cars, cargo and travel",
    trades: [
      { value: "car_dealers", gain: "Searchable stock, service bookings" },
      { value: "logistics", gain: "Quotes, tracking, pickups" },
      { value: "travel", gain: "Trip requests, visas, payments" },
    ],
  },
];

/** What to ask each type of business about its work, and what to offer once the website is live. */
export const WORK: Record<Niche, { question: string; later: string }> = {
  clinic_spa: {
    question: "How do patients book a visit with you now, and who answers them?",
    later: "a booking list for the front desk, reminders, and a page where patients get their results",
  },
  school: {
    question: "How do parents ask about fees and admission now, and who answers them?",
    later: "an online admission form, fee payments, and a page where parents see results",
  },
  hotel_shortlet: {
    question: "How do guests book with you now, and how much goes to booking sites?",
    later: "a room calendar, online deposits, and one page that shows every booking",
  },
  event_centre: {
    question: "How do people find out if your hall is free on their date?",
    later: "a calendar of free dates, a quote form, and online deposits",
  },
  car_property: {
    question: "When someone wants to see everything you have for sale today, what do you send them?",
    later: "a page where you add and remove listings yourself, and a list of who asked about each one",
  },
  contractor: {
    question: "When a new client wants to see your past work, what do you show them?",
    later: "a quote calculator, site visit bookings, and a page where clients follow their project",
  },
  furniture: {
    question: "How do customers see what you have, or order something custom?",
    later: "a catalogue with online payments, and a page that shows the state of each order",
  },
  professional: {
    question: "When a company checks you before signing, what do they find online?",
    later: "consultation bookings, secure document uploads, and a page where clients follow their matter",
  },
  logistics: {
    question: "How do customers ask for a price, or find out where their cargo is?",
    later: "a quote form, a tracking page, and a dashboard for your pickups",
  },
  travel: {
    question: "How do people ask you for a trip or a price now, and how many messages does one booking take?",
    later: "a trip request form, online deposits, and one page that shows every booking",
  },
  salon_food: {
    question: "How do customers book or order from you now?",
    later: "online orders or bookings, and a page that shows the ones for today",
  },
};

/** Where a sector works differently from the rest of its type. */
const SECTOR_WORK: Partial<Record<Sector, { question: string; later: string }>> = {
  quarry: {
    question:
      "When a contractor needs a price for a few loads, how do they reach you, and how many calls does it take?",
    later: "a price request form by size and tonnage, an order list, and a page where buyers follow each delivery",
  },
  manufacturing: {
    question: "When a distributor wants your product list, what do you send them?",
    later: "a product catalogue, a bulk order form, and a page where distributors see their orders",
  },
  solar: {
    question: "When someone asks what size of system they need, how do you work it out with them?",
    later: "a load calculator, installation bookings, and a page that keeps each customer's warranty",
  },
  auto: {
    question: "How do people find out what you have or book their car in now, and who answers them?",
    later: "a stock page you update yourself, service bookings, and reminders for the next service",
  },
};

export function workOf({ sector, niche }: Pick<Lead, "sector" | "niche">): { question: string; later: string } {
  return (sector && SECTOR_WORK[sector]) ?? WORK[niche];
}
