/** Shapes returned by the API. Keep in step with apps/api/app/schemas.py. */

export const LEAD_STATUSES = [
  "NEW",
  "DEMO_READY",
  "PITCHED",
  "REPLIED",
  "CALL_BOOKED",
  "DEPOSIT_PAID",
  "LIVE",
  "ARCHIVED",
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const NICHES = ["event_centre", "car_property", "salon_food"] as const;
export type Niche = (typeof NICHES)[number];

export const ACCENTS = ["rust", "forest", "ink", "plum"] as const;
export type Accent = (typeof ACCENTS)[number];

export const COPY_FIELDS = ["headline", "subheadline", "about"] as const;
export type CopyField = (typeof COPY_FIELDS)[number];

export type Checks = {
  no_site: boolean;
  wa_verified: boolean;
  photos_ready: boolean;
  public_only: boolean;
};

export type Profile = {
  id: string;
  email: string;
  display_name: string;
  whatsapp_number: string | null;
  pitch_template: string;
  license_tier: "free" | "local_ltd" | "global_ltd";
};

export type Lead = {
  id: string;
  business_name: string;
  niche: Niche;
  area: string;
  phone: string;
  instagram_handle: string | null;
  existing_url: string | null;
  status: LeadStatus;
  verification_checks: Checks;
  notes: string;
  call_at: string | null;
  last_pitched_at: string | null;
  created_at: string;
};

export type StatusCounts = Record<LeadStatus, number>;

export type LeadPage = {
  items: Lead[];
  total: number;
  page: number;
  page_size: number;
  areas: string[];
  status_counts: StatusCounts;
};

export type Dashboard = {
  status_counts: StatusCounts;
  ready: Lead[];
  follow_ups: Lead[];
  replies: Lead[];
  calls: Lead[];
};

export const IMPORT_COLUMNS = [
  "business_name",
  "niche",
  "area",
  "phone",
  "instagram_url",
  "existing_url",
  "notes",
] as const;
export type ImportColumn = (typeof IMPORT_COLUMNS)[number];
export type ImportRow = Record<ImportColumn, string>;

export type ImportResult = {
  rows: { index: number; errors: Record<string, string>; lead: { phone: string } | null }[];
  imported: number;
};

export type Photo = {
  id: string;
  status: "PROCESSING" | "READY" | "FAILED";
  width: number | null;
  height: number | null;
};

export type PreviewItem = { name: string; detail: string; price: string; is_sample: boolean };

export type PreviewContent = {
  headline: string;
  subheadline: string;
  about: string;
  features: string[];
  items: PreviewItem[];
  capacity: string;
  hours: string;
  address: string;
  map_url: string | null;
  accent: Accent;
  photo_ids: string[];
  unreviewed: CopyField[];
};

export type Preview = {
  id: string;
  lead_id: string;
  slug: string;
  url: string;
  template_key: Niche;
  content: PreviewContent;
  is_concept: boolean;
  is_published: boolean;
  has_unpublished_changes: boolean;
  version: number;
  published_at: string | null;
};

export type PreviewSummary = {
  lead_id: string;
  business_name: string;
  area: string;
  lead_status: LeadStatus;
  slug: string;
  url: string;
  is_concept: boolean;
  is_published: boolean;
  has_unpublished_changes: boolean;
  cover_photo_id: string | null;
  accent: Accent;
};

export type PublicPreview = {
  slug: string;
  template_key: Niche;
  business_name: string;
  area: string;
  phone: string;
  is_concept: boolean;
  content: PreviewContent;
  photos: Photo[];
};

export type PitchKind = "first" | "follow_up";

export type PitchDraft = {
  message: string;
  phone: string;
  preview_url: string | null;
  missing_checks: string[];
};
