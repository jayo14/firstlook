/** Shapes returned by the API. Keep in step with apps/api/app/schemas.py. */

export const LEAD_STATUSES = [
  "FOUND",
  "PREVIEW_READY",
  "CONTACTED",
  "PREVIEW_VIEWED",
  "REPLIED",
  "CALL_BOOKED",
  "PROPOSAL_SENT",
  "DEPOSIT_PAID",
  "COMPLETED",
  "ARCHIVED",
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const NICHES = [
  "clinic_spa",
  "school",
  "hotel_shortlet",
  "event_centre",
  "car_property",
  "contractor",
  "furniture",
  "professional",
  "logistics",
  "travel",
  "salon_food",
] as const;
export type Niche = (typeof NICHES)[number];

export const OPPORTUNITIES = ["no_website", "broken_website", "few_reviews"] as const;
export type Opportunity = (typeof OPPORTUNITIES)[number];

export const CHANNELS = ["whatsapp", "instagram", "facebook", "email"] as const;
export type Channel = (typeof CHANNELS)[number];

export const CURRENCIES = ["NGN", "USD", "GBP", "EUR", "GHS", "KES", "ZAR"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const PROFILE_KINDS = ["solo", "agency", "side"] as const;
export type ProfileKind = (typeof PROFILE_KINDS)[number];

export const TRADES = [
  "clinics",
  "schools",
  "training",
  "hotels",
  "event_centres",
  "real_estate",
  "construction",
  "solar",
  "furniture",
  "law_firms",
  "consultants",
  "car_dealers",
  "logistics",
  "travel",
] as const;
export type Trade = (typeof TRADES)[number];
/** What a search can look for: one kind of business, or every kind. */
export type TradeChoice = Trade | "all";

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

export type PaymentDetails = {
  bank_name: string;
  account_name: string;
  account_number: string;
  payment_link: string | null;
};

export type Profile = {
  id: string;
  email: string;
  display_name: string;
  brand_name: string;
  whatsapp_number: string | null;
  contact_email: string | null;
  pitch_template: string | null;
  license_tier: "free" | "local_ltd" | "global_ltd";
  profile_kind: ProfileKind;
  country: string;
  currency: Currency;
  channel: Channel;
  trades: Trade[];
  logo_id: string | null;
  payment_details: PaymentDetails;
  onboarded_at: string | null;
};

export type Lead = {
  id: string;
  business_name: string;
  niche: Niche;
  area: string;
  phone: string | null;
  email: string | null;
  instagram_handle: string | null;
  facebook_url: string | null;
  existing_url: string | null;
  found_website: string | null;
  site_checked_at: string | null;
  /** What Google Maps showed on `rated_at`. Without a listing both are null. */
  rating: number | null;
  reviews: number | null;
  rated_at: string | null;
  nearby: { name: string; rating: number; reviews: number }[];
  status: LeadStatus;
  opportunity: Opportunity;
  source: "manual" | "csv" | "finder";
  deal_value: number | null;
  currency: Currency;
  handover_notes: string;
  follow_up_step: number;
  follow_up_at: string | null;
  verification_checks: Checks;
  notes: string;
  call_at: string | null;
  last_pitched_at: string | null;
  created_at: string;
};

export type StatusCounts = Record<LeadStatus, number>;

export type NextStep =
  | "send_preview"
  | "send_price"
  | "call_back"
  | "follow_up"
  | "call_again"
  | "finish"
  | "get_deposit"
  | "call"
  | "message"
  | "check_website"
  | "give_up"
  | "wait"
  | "none";

/** A lead in a list, which also says what to do with it next. */
export type ListedLead = Lead & { next_step: NextStep };

export type LeadPage = {
  items: ListedLead[];
  total: number;
  page: number;
  page_size: number;
  areas: string[];
  status_counts: StatusCounts;
};

export type LeadEvent = {
  id: string;
  kind:
    | "added"
    | "preview_published"
    | "preview_viewed"
    | "contacted"
    | "followed_up"
    | "status_changed"
    | "payment_sent"
    | "deposit_paid"
    | "paid_in_full"
    | "handed_over"
    | "called";
  detail: {
    source?: string;
    channel?: Channel;
    before?: LeadStatus;
    after?: LeadStatus;
    number?: string;
    outcome?: CallOutcome;
  };
  created_at: string;
};
export type NamedLeadEvent = LeadEvent & { lead_id: string; business_name: string };

export type MoneyTotals = { currency: Currency; pipeline: number; collected: number; pending: number };

export type Dashboard = {
  status_counts: StatusCounts;
  money: MoneyTotals[];
  contacted: number;
  won: number;
  follow_ups_due: number;
  ready: Lead[];
  replies: Lead[];
  calls: Lead[];
  to_call: Lead[];
  recent: NamedLeadEvent[];
};

export type Notices = { unread: number; items: NamedLeadEvent[] };

export type FollowUpItem = { lead: Lead; views: number; last_viewed_at: string | null };
export type FollowUps = { due: FollowUpItem[]; upcoming: FollowUpItem[] };

export const IMPORT_COLUMNS = [
  "business_name",
  "niche",
  "area",
  "phone",
  "email",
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

export type ReviewCount = { rating: number; reviews: number };
export type Audit = { own: ReviewCount; nearby: ReviewCount[]; checked_on: string; tips: string[] };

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
  show_before: boolean;
  audit: Audit | null;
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

export type Maker = { name: string; whatsapp_number: string | null; email: string | null; logo_id: string | null };

export type PublicPreview = {
  slug: string;
  template_key: Niche;
  business_name: string;
  area: string;
  phone: string | null;
  email: string | null;
  instagram_handle: string | null;
  is_concept: boolean;
  opportunity: Opportunity;
  maker: Maker | null;
  content: PreviewContent;
  photos: Photo[];
};

/** The opener has one question and no link. "first" is the message that carries the preview. */
export type PitchKind = "opener" | "first" | "follow_up";

export type CallOutcome = "no_answer" | "call_back" | "interested" | "not_interested";

export type Script = { script: string; listen_for: string; provider: string; model: string };

export type PitchDraft = {
  subject: string;
  message: string;
  preview_url: string | null;
  missing_checks: string[];
};

export const BUCKETS = ["no_website", "broken_website", "has_website"] as const;
export type Bucket = (typeof BUCKETS)[number];

export type Area = { id: string; name: string; label: string; status: "NEW" | "LOADING" | "READY" | "FAILED" };

export type FoundPlace = {
  id: string;
  name: string;
  trades: Trade[];
  address: string;
  phone: string | null;
  is_mobile: boolean;
  email: string | null;
  website: string | null;
  facebook_url: string | null;
  instagram_handle: string | null;
  site_state: "none" | "social" | "unchecked" | "broken" | "insecure" | "working";
  rating: number | null;
  reviews: number | null;
  rated_at: string | null;
  lead_id: string | null;
};

export type FinderPage = {
  items: FoundPlace[];
  total: number;
  page: number;
  page_size: number;
  counts: Record<Bucket, number>;
  checking: number;
};

export type SavedSearch = { id: string; trade: TradeChoice; bucket: Bucket; area: Area };

export const PAYMENT_STATUSES = ["DRAFT", "SENT", "DEPOSIT_PAID", "PAID_IN_FULL"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export type Payment = {
  id: string;
  lead_id: string;
  business_name: string;
  number: string;
  client_name: string;
  scope: string;
  currency: Currency;
  total: number;
  deposit_percent: number;
  deposit: number;
  balance: number;
  status: PaymentStatus;
  payment_details: PaymentDetails;
  created_at: string;
  sent_at: string | null;
  deposit_paid_at: string | null;
  paid_at: string | null;
};

export type AiCatalogItem = {
  id: string;
  name: string;
  about: string;
  keys_url: string;
  has_free: boolean;
  keeps_prompts: boolean;
};

export type AiModel = { id: string; name: string; free: boolean; images: boolean; missing: boolean };

export type AiProvider = {
  provider: string;
  key_hint: string;
  enabled: boolean;
  refused: boolean;
  resting_seconds: number;
  chosen: AiModel[];
  models: AiModel[];
};

export type AiOverview = { catalog: AiCatalogItem[]; connected: AiProvider[] };

export type RewriteFacts = Pick<PreviewContent, "features" | "capacity" | "hours" | "address"> & {
  items: { name: string; detail: string; price: string }[];
};
export type Rewrite = { headline: string; subheadline: string; about: string; provider: string; model: string };

export type ToolKey = { key_hint: string; refused: boolean; credits_left: number | null };
export type ResearchTool = { id: string; name: string; about: string; keys_url: string; key: ToolKey | null };
