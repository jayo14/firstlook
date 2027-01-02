import type {
  Bucket,
  CallStatus,
  Channel,
  Checks,
  Currency,
  FollowUpTime,
  Lead,
  LeadEvent,
  LeadStatus,
  Niche,
  Opportunity,
  PaymentStatus,
  Sector,
  Trade,
  TradeChoice,
  CallOutcome,
  WebsiteStatus,
} from "@/lib/types";

export const STATUS_LABELS: Record<LeadStatus, string> = {
  FOUND: "Found",
  PREVIEW_READY: "Preview ready",
  CONTACTED: "Contacted",
  PREVIEW_VIEWED: "Opened preview",
  REPLIED: "Replied",
  CALL_BOOKED: "Call booked",
  PROPOSAL_SENT: "Proposal sent",
  DEPOSIT_PAID: "Deposit paid",
  COMPLETED: "Completed",
  ARCHIVED: "Archived",
};

export const NICHE_LABELS: Record<Niche, string> = {
  event_centre: "Event centre",
  car_property: "Cars and property",
  salon_food: "Salon and food",
  clinic_spa: "Clinic and spa",
  hotel_shortlet: "Hotel and short-let",
  school: "School and training",
  professional: "Law and consulting",
  contractor: "Building and solar",
  furniture: "Furniture and interiors",
  logistics: "Logistics and cargo",
  travel: "Travel and car hire",
};

export const SECTOR_LABELS: Record<Sector, string> = {
  construction: "Construction",
  quarry: "Quarry and mining",
  law_firm: "Law firm",
  real_estate: "Real estate",
  logistics: "Logistics and haulage",
  clinic: "Clinic and dental",
  private_school: "Private school",
  event_centre: "Event centre",
  hotel_shortlet: "Hotel and short-let",
  auto: "Auto dealer and workshop",
  solar: "Solar and energy",
  manufacturing: "Manufacturing",
};

export function kindLabel({ sector, niche }: Pick<Lead, "sector" | "niche">): string {
  return sector ? SECTOR_LABELS[sector] : NICHE_LABELS[niche];
}

export const WEBSITE_STATUS_LABELS: Record<WebsiteStatus, string> = {
  none: "No website",
  dead: "Dead website",
  parked: "Parked website",
  unsure: "Website not checked",
  live: "Live website",
};

export const CALL_STATUS_LABELS: Record<CallStatus, string> = {
  not_called: "Not called",
  no_answer: "No answer",
  call_back: "Asked to call back",
  interested: "Interested",
  not_interested: "Not interested",
};

export const FOLLOW_UP_LABELS: Record<FollowUpTime, string> = {
  due: "Due now",
  week: "In the next 7 days",
  later: "After 7 days",
  none: "None planned",
};

export const TRADE_LABELS: Record<Trade, string> = {
  clinics: "Clinics, dental and hospitals",
  schools: "Private schools",
  training: "Training institutes",
  hotels: "Hotels and short-lets",
  event_centres: "Event centres",
  real_estate: "Real estate",
  construction: "Construction and architects",
  quarries: "Quarries and aggregates",
  manufacturing: "Manufacturing",
  solar: "Solar, energy and cooling",
  furniture: "Furniture and interiors",
  law_firms: "Law firms",
  consultants: "Accountants and consultants",
  car_dealers: "Car dealers and workshops",
  logistics: "Logistics and haulage",
  travel: "Travel and car hire",
};

export const TRADE_CHOICE_LABELS: Record<TradeChoice, string> = { all: "All kinds", ...TRADE_LABELS };

export const OPPORTUNITY_LABELS: Record<Opportunity, string> = {
  no_website: "No website",
  broken_website: "Broken website",
  few_reviews: "Few reviews",
};

export const BUCKET_LABELS: Record<Bucket, string> = {
  no_website: "No website",
  broken_website: "Broken website",
  has_website: "Has a website",
};

export const CHANNEL_LABELS: Record<Channel, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  facebook: "Facebook",
  email: "Email",
};

export const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  DRAFT: "Draft",
  SENT: "Sent",
  DEPOSIT_PAID: "Deposit paid",
  PAID_IN_FULL: "Paid in full",
};

export const CURRENCY_LABELS: Record<Currency, string> = {
  NGN: "Naira (₦)",
  USD: "US dollar ($)",
  GBP: "Pound (£)",
  EUR: "Euro (€)",
  GHS: "Cedi (GH₵)",
  KES: "Kenyan shilling (KSh)",
  ZAR: "Rand (R)",
};

export const COUNTRIES: { code: string; name: string; currency: Currency }[] = [
  { code: "NG", name: "Nigeria", currency: "NGN" },
  { code: "GH", name: "Ghana", currency: "GHS" },
  { code: "KE", name: "Kenya", currency: "KES" },
  { code: "ZA", name: "South Africa", currency: "ZAR" },
  { code: "GB", name: "United Kingdom", currency: "GBP" },
  { code: "US", name: "United States", currency: "USD" },
  { code: "CA", name: "Canada", currency: "USD" },
  { code: "IE", name: "Ireland", currency: "EUR" },
  { code: "DE", name: "Germany", currency: "EUR" },
  { code: "FR", name: "France", currency: "EUR" },
  { code: "NL", name: "Netherlands", currency: "EUR" },
];

export const CHECKS: { key: keyof Checks; label: string; hint: string }[] = [
  { key: "no_site", label: "No working website", hint: "Search the name and area, then open any link you find." },
  { key: "wa_verified", label: "Phone is on WhatsApp", hint: "Open the chat and look for their name or photo." },
  { key: "photos_ready", label: "Photos collected", hint: "Three or more, clear enough to use." },
  { key: "public_only", label: "Public info only", hint: "Everything here is something they have shared openly." },
];

const SYMBOLS: Record<Currency, string> = {
  NGN: "₦",
  USD: "$",
  GBP: "£",
  EUR: "€",
  GHS: "GH₵",
  KES: "KSh ",
  ZAR: "R",
};

export function formatMoney(amount: number, currency: Currency): string {
  const digits = Number.isInteger(amount) ? 0 : 2;
  const text = amount.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${SYMBOLS[currency]}${text}`;
}

export function formatPhone(digits: string): string {
  return digits.startsWith("234") && digits.length === 13
    ? `0${digits.slice(3, 6)} ${digits.slice(6, 9)} ${digits.slice(9)}`
    : `+${digits}`;
}

const DAY = 86_400_000;

export function daysAgo(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / DAY);
  if (days <= 0) return "today";
  return days === 1 ? "yesterday" : `${days} days ago`;
}

export function timeAgo(iso: string): string {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  return minutes < 60 * 24 ? `${Math.floor(minutes / 60)} h ago` : daysAgo(iso);
}

export function isPast(iso: string): boolean {
  return new Date(iso).getTime() < Date.now();
}

export function formatDay(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(iso));
}

export function formatCall(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** One line for the activity log. */
const CALL_LABELS: Record<CallOutcome, string> = {
  no_answer: "Called, no answer",
  call_back: "Called, asked to call again",
  interested: "Called, interested",
  not_interested: "Called, not interested",
};

export function describeEvent({ kind, detail }: Pick<LeadEvent, "kind" | "detail">): string {
  const channel = detail.channel ? CHANNEL_LABELS[detail.channel] : "a message";
  switch (kind) {
    case "added":
      return detail.source === "finder" ? "Saved from a search" : detail.source === "csv" ? "Imported" : "Added";
    case "preview_published":
      return "Preview published";
    case "preview_viewed":
      return "Opened the preview";
    case "contacted":
      return `Contacted on ${channel}`;
    case "followed_up":
      return `Followed up on ${channel}`;
    case "status_changed":
      return `Moved to ${detail.after ? STATUS_LABELS[detail.after] : "a new stage"}`;
    case "payment_sent":
      return `Payment request ${detail.number} sent`;
    case "deposit_paid":
      return `Deposit received for ${detail.number}`;
    case "paid_in_full":
      return `Request ${detail.number} paid in full`;
    case "handed_over":
      return "Site handed over";
    case "called":
      return detail.outcome ? CALL_LABELS[detail.outcome] : "Called";
  }
}
