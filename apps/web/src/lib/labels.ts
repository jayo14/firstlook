import type { Checks, LeadStatus, Niche } from "@/lib/types";

export const STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: "New",
  DEMO_READY: "Preview ready",
  PITCHED: "Pitched",
  REPLIED: "Replied",
  CALL_BOOKED: "Call booked",
  DEPOSIT_PAID: "Deposit paid",
  LIVE: "Live",
  ARCHIVED: "Archived",
};

export const NICHE_LABELS: Record<Niche, string> = {
  event_centre: "Event centre",
  car_property: "Cars and property",
  salon_food: "Salon and food",
};

export const CHECKS: { key: keyof Checks; label: string; hint: string }[] = [
  { key: "no_site", label: "No working website", hint: "Search the name and area, then open any link you find." },
  { key: "wa_verified", label: "Phone is on WhatsApp", hint: "Open the chat and look for their name or photo." },
  { key: "photos_ready", label: "Photos collected", hint: "Three or more, clear enough to use." },
  { key: "public_only", label: "Public info only", hint: "Everything here is something they have shared openly." },
];

export function formatPhone(digits: string): string {
  return digits.startsWith("234") && digits.length === 13
    ? `0${digits.slice(3, 6)} ${digits.slice(6, 9)} ${digits.slice(9)}`
    : `+${digits}`;
}

export function daysAgo(iso: string, now = Date.now()): string {
  const days = Math.floor((now - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "today";
  return days === 1 ? "yesterday" : `${days} days ago`;
}

export function isPast(iso: string): boolean {
  return new Date(iso).getTime() < Date.now();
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
