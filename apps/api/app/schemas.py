"""Request and response shapes. Inputs refuse unknown fields and bound every string."""

import re
import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Any, Literal, Self
from urllib.parse import urlsplit

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    EmailStr,
    Field,
    PlainSerializer,
    SecretStr,
    StringConstraints,
    model_validator,
)

from app.models import (
    CallOutcome,
    Channel,
    Currency,
    EventKind,
    LeadSource,
    LeadStatus,
    LicenseTier,
    LoadStatus,
    Niche,
    Opportunity,
    PaymentStatus,
    PhotoStatus,
    PitchKind,
    ProfileKind,
    Sector,
    SiteState,
    WebsiteStatus,
)
from app.services.finder.trades import ALL_TRADES, TRADES
from app.services.next_step import NextStep
from app.services.sectors import SECTORS

PREVIEW_LINK_TOKEN = "[Preview link]"  # noqa: S105
_CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b-\x1f\x7f]")
_INSTAGRAM_HANDLE = re.compile(r"[A-Za-z0-9._]{1,30}")


def _clean(value: Any) -> Any:
    """Drop control characters. PostgreSQL refuses NUL, and none of them belong in copy."""
    return _CONTROL_CHARS.sub("", value.replace("\r\n", "\n")) if isinstance(value, str) else value


def _one_line(value: Any) -> Any:
    return " ".join(_clean(value).split()) if isinstance(value, str) else value


def _blank_to_none(value: Any) -> Any:
    return None if isinstance(value, str) and not value.strip() else value


def web_url(value: str) -> str:
    """Accept only http(s) addresses, so a stored link can never run script."""
    candidate = value.strip()
    if "://" not in candidate:
        candidate = f"https://{candidate}"
    try:
        parts = urlsplit(candidate)
        host = parts.hostname or ""
    except ValueError as exc:
        raise ValueError("Enter a web address, like www.example.com.") from exc
    if parts.scheme not in {"http", "https"} or "." not in host or re.search(r"[\s<>\"']", candidate):
        raise ValueError("Enter a web address, like www.example.com.")
    return candidate


_MAP_SITES = re.compile(
    r"(maps\.app\.goo\.gl|(www\.|maps\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})|maps\.apple(\.com)?|(www\.)?openstreetmap\.org)"
)


def map_link(value: str) -> str:
    """Accept only known map sites, so a public page cannot send visitors anywhere else."""
    url = web_url(value)
    parts = urlsplit(url)
    if parts.scheme != "https" or parts.port or parts.username or not _MAP_SITES.fullmatch(parts.hostname or ""):
        raise ValueError("Paste a share link from Google Maps, Apple Maps or OpenStreetMap.")
    return url


def facebook_page(value: str) -> str:
    text = value.strip()
    url = web_url(
        text if "facebook.com" in text or "fb.com" in text else f"https://www.facebook.com/{text.lstrip('@')}"
    )
    if not re.fullmatch(r"(www\.|m\.|web\.)?(facebook|fb)\.com", urlsplit(url).hostname or ""):
        raise ValueError("Paste the address of their Facebook page.")
    return url.replace("http://", "https://", 1)


def instagram_handle(value: str) -> str:
    handle = value.strip()
    if "instagram.com" in handle:
        handle = urlsplit(handle if "://" in handle else f"https://{handle}").path.strip("/").split("/")[0]
    handle = handle.removeprefix("@")
    if not _INSTAGRAM_HANDLE.fullmatch(handle):
        raise ValueError("Enter an Instagram name, like @businessname.")
    return handle


def _trimmed(value: Any) -> Any:
    return _clean(value).strip() if isinstance(value, str) else value


def _text(max_length: int, min_length: int = 0) -> Any:
    return Annotated[str, BeforeValidator(_trimmed), StringConstraints(min_length=min_length, max_length=max_length)]


def _line(max_length: int, min_length: int = 0) -> Any:
    return Annotated[str, BeforeValidator(_one_line), StringConstraints(min_length=min_length, max_length=max_length)]


Name = _line(80, 1)
Area = _line(60, 1)
Notes = _text(4000)
# Checked against the person's own country in app/services/contacts.py.
Phone = Annotated[Annotated[str, StringConstraints(max_length=40)] | None, BeforeValidator(_blank_to_none)]
OptionalEmail = Annotated[
    Annotated[EmailStr, AfterValidator(lambda value: value.strip().lower())] | None, BeforeValidator(_blank_to_none)
]
Money = Annotated[
    Decimal,
    Field(ge=0, le=Decimal("999999999999"), decimal_places=2),
    PlainSerializer(float, return_type=float, when_used="json"),
]
OptionalUrl = Annotated[
    Annotated[str, StringConstraints(max_length=500), AfterValidator(web_url)] | None, BeforeValidator(_blank_to_none)
]
OptionalMapLink = Annotated[
    Annotated[str, StringConstraints(max_length=500), AfterValidator(map_link)] | None, BeforeValidator(_blank_to_none)
]
OptionalFacebook = Annotated[
    Annotated[str, StringConstraints(max_length=500), AfterValidator(facebook_page)] | None,
    BeforeValidator(_blank_to_none),
]
OptionalHandle = Annotated[
    Annotated[str, StringConstraints(max_length=200), AfterValidator(instagram_handle)] | None,
    BeforeValidator(_blank_to_none),
]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Output(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# Account


class MagicLinkRequest(Input):
    email: Annotated[EmailStr, AfterValidator(lambda value: value.strip().lower())]


class VerifyRequest(Input):
    token: Annotated[str, StringConstraints(min_length=20, max_length=128)]


def _known_search(value: str) -> str:
    return value if value == ALL_TRADES else _known_trades([value])[0]


def _known_trades(values: list[str]) -> list[str]:
    if unknown := set(values) - set(TRADES):
        raise ValueError(f"Unknown kind of business: {', '.join(sorted(unknown))}")
    return list(dict.fromkeys(values))


def _secure_link(value: str) -> str:
    url = web_url(value)
    if not url.startswith("https://"):
        raise ValueError("Use a payment link that starts with https://.")
    return url


class PaymentDetails(Input):
    bank_name: _line(80) = ""  # type: ignore[valid-type]
    account_name: _line(100) = ""  # type: ignore[valid-type]
    account_number: Annotated[_line(40), StringConstraints(pattern=r"^[A-Za-z0-9 -]*$")] = ""  # type: ignore[valid-type]
    payment_link: Annotated[
        Annotated[str, StringConstraints(max_length=500), AfterValidator(_secure_link)] | None,
        BeforeValidator(_blank_to_none),
    ] = None

    @property
    def is_usable(self) -> bool:
        return bool(self.payment_link or (self.bank_name and self.account_number))


class ProfileUpdate(Input):
    display_name: Name | None = None  # type: ignore[valid-type]
    brand_name: _line(80) | None = None  # type: ignore[valid-type]
    whatsapp_number: Phone = None
    contact_email: OptionalEmail = None
    pitch_template: _text(1500, 1) | None = None  # type: ignore[valid-type]
    profile_kind: ProfileKind | None = None
    country: Annotated[str, StringConstraints(pattern=r"^[A-Z]{2}$")] | None = None
    currency: Currency | None = None
    channel: Channel | None = None
    trades: Annotated[list[str], Field(max_length=len(TRADES)), AfterValidator(_known_trades)] | None = None
    payment_details: PaymentDetails | None = None

    @model_validator(mode="after")
    def check_values(self) -> Self:
        can_be_empty = {"whatsapp_number", "contact_email", "pitch_template"}
        for name in self.model_fields_set - can_be_empty:
            if getattr(self, name) is None:
                raise ValueError("Enter your name." if name == "display_name" else f"{name} cannot be empty")
        if self.pitch_template is not None and PREVIEW_LINK_TOKEN not in self.pitch_template:
            raise ValueError(f"Keep {PREVIEW_LINK_TOKEN} in the message, or there is nothing to open.")
        return self


class ProfileOut(Output):
    id: uuid.UUID
    email: str
    display_name: str
    brand_name: str
    whatsapp_number: str | None
    contact_email: str | None
    pitch_template: str | None
    license_tier: LicenseTier
    profile_kind: ProfileKind
    country: str
    currency: Currency
    channel: Channel
    trades: list[str]
    logo_id: uuid.UUID | None
    payment_details: PaymentDetails
    onboarded_at: datetime | None


# Leads


class Checks(Input):
    no_site: bool = False
    wa_verified: bool = False
    photos_ready: bool = False
    public_only: bool = False


def _niche_of_sector(data: Any) -> Any:
    """A sector decides the type, so the two can never disagree."""
    if isinstance(data, dict) and (sector := data.get("sector")) in list(Sector):
        return data | {"niche": SECTORS[Sector(sector)].niche.value}
    return data


class LeadCreate(Input):
    business_name: Name  # type: ignore[valid-type]
    niche: Niche
    sector: Sector | None = None
    area: Area  # type: ignore[valid-type]
    phone: Phone = None
    email: OptionalEmail = None
    instagram_handle: OptionalHandle = None
    facebook_url: OptionalFacebook = None
    existing_url: OptionalUrl = None
    opportunity: Opportunity = Opportunity.NO_WEBSITE
    website_status: WebsiteStatus = WebsiteStatus.UNSURE
    notes: Notes = ""  # type: ignore[valid-type]

    _match_niche = model_validator(mode="before")(_niche_of_sector)


class LeadUpdate(Input):
    business_name: Name | None = None  # type: ignore[valid-type]
    niche: Niche | None = None
    sector: Sector | None = None
    area: Area | None = None  # type: ignore[valid-type]
    phone: Phone = None
    email: OptionalEmail = None
    instagram_handle: OptionalHandle = None
    facebook_url: OptionalFacebook = None
    existing_url: OptionalUrl = None
    opportunity: Opportunity | None = None
    website_status: WebsiteStatus | None = None
    deal_value: Money | None = None
    currency: Currency | None = None
    handover_notes: Notes | None = None  # type: ignore[valid-type]
    notes: Notes | None = None  # type: ignore[valid-type]
    status: LeadStatus | None = None
    verification_checks: Checks | None = None
    call_at: AwareDatetime | None = None

    _match_niche = model_validator(mode="before")(_niche_of_sector)

    @model_validator(mode="after")
    def required_stay_set(self) -> Self:
        nullable = {
            "phone", "email", "instagram_handle", "facebook_url", "existing_url", "call_at", "deal_value", "sector",
        }  # fmt: skip
        for name in self.model_fields_set - nullable:
            if getattr(self, name) is None:
                raise ValueError(f"{name} cannot be empty")
        return self


Rating = Annotated[Decimal, PlainSerializer(float, return_type=float, when_used="json")]


class NearbyPlace(BaseModel):
    name: str
    rating: float
    reviews: int


class LeadOut(Output):
    id: uuid.UUID
    business_name: str
    niche: Niche
    sector: Sector | None
    area: str
    phone: str | None
    email: str | None
    instagram_handle: str | None
    facebook_url: str | None
    existing_url: str | None
    found_website: str | None
    site_checked_at: datetime | None
    website_status: WebsiteStatus
    rating: Rating | None
    reviews: int | None
    rated_at: datetime | None
    nearby: list[NearbyPlace]
    status: LeadStatus
    opportunity: Opportunity
    source: LeadSource
    deal_value: Money | None
    currency: Currency
    handover_notes: str
    follow_up_step: int
    follow_up_at: datetime | None
    verification_checks: Checks
    notes: str
    call_at: datetime | None
    call_outcome: CallOutcome | None
    last_pitched_at: datetime | None
    created_at: datetime


class ListedLead(LeadOut):
    next_step: NextStep


class LeadPage(BaseModel):
    items: list[ListedLead]
    total: int
    page: int
    page_size: int
    areas: list[str]
    status_counts: dict[LeadStatus, int]


class ImportRow(Input):
    """One CSV row as typed. Rules are applied per row so each problem can be shown."""

    business_name: str = Field(default="", max_length=500)
    niche: str = Field(default="", max_length=100)
    area: str = Field(default="", max_length=500)
    phone: str = Field(default="", max_length=100)
    email: str = Field(default="", max_length=300)
    instagram_url: str = Field(default="", max_length=500)
    existing_url: str = Field(default="", max_length=1000)
    website_status: str = Field(default="", max_length=100)
    notes: str = Field(default="", max_length=8000)


class ImportRequest(Input):
    dry_run: bool
    rows: list[ImportRow] = Field(min_length=1, max_length=500)


class ImportRowResult(BaseModel):
    index: int
    errors: dict[str, str]
    lead: LeadCreate | None


class ImportResult(BaseModel):
    rows: list[ImportRowResult]
    imported: int


class EventOut(Output):
    id: uuid.UUID
    kind: EventKind
    detail: dict[str, Any]
    created_at: datetime


class LeadEventOut(EventOut):
    lead_id: uuid.UUID
    business_name: str


class MoneyTotals(BaseModel):
    currency: Currency
    pipeline: Money
    collected: Money
    pending: Money


class DashboardOut(BaseModel):
    status_counts: dict[LeadStatus, int]
    money: list[MoneyTotals]
    contacted: int
    won: int
    follow_ups_due: int
    ready: list[LeadOut]
    replies: list[LeadOut]
    calls: list[LeadOut]
    # Businesses with a phone number that nobody has contacted yet.
    to_call: list[LeadOut]
    recent: list[LeadEventOut]


class NoticesOut(BaseModel):
    unread: int
    items: list[LeadEventOut]


class FollowUpItem(BaseModel):
    lead: LeadOut
    views: int
    last_viewed_at: datetime | None


class FollowUpsOut(BaseModel):
    due: list[FollowUpItem]
    upcoming: list[FollowUpItem]


class FollowUpChange(Input):
    """A new date, or null to stop reminders for this lead."""

    at: AwareDatetime | None


# Photos


class PhotoOut(Output):
    id: uuid.UUID
    status: PhotoStatus
    width: int | None
    height: int | None


# Previews

CopyField = Literal["headline", "subheadline", "about"]
Accent = Literal["rust", "forest", "ink", "plum"]


class PreviewItem(Input):
    name: _line(80, 1)  # type: ignore[valid-type]
    detail: _line(160) = ""  # type: ignore[valid-type]
    price: _line(40) = ""  # type: ignore[valid-type]
    is_sample: bool = False


Action = Literal["quote", "consultation", "booking"]


class PreviewService(Input):
    name: _line(80, 1)  # type: ignore[valid-type]
    detail: _line(160) = ""  # type: ignore[valid-type]
    # A usual service of the sector, not one this business named. The page marks it as an example.
    is_sample: bool = False


class Certification(Input):
    name: _line(100, 1)  # type: ignore[valid-type]
    number: _line(60) = ""  # type: ignore[valid-type]


class TeamMember(Input):
    name: _line(80, 1)  # type: ignore[valid-type]
    role: _line(80) = ""  # type: ignore[valid-type]


class Testimonial(Input):
    """Words of a real customer. Who said it and where it was read are required, so none can be made up in passing."""

    quote: _text(400, 1)  # type: ignore[valid-type]
    author: _line(80, 1)  # type: ignore[valid-type]
    source: _line(80, 1)  # type: ignore[valid-type]


class ReviewCount(Input):
    rating: Annotated[
        Decimal, Field(ge=0, le=5, decimal_places=1), PlainSerializer(float, return_type=float, when_used="json")
    ]
    reviews: int = Field(ge=0, le=1_000_000)


class Audit(Input):
    """Review numbers the user read on Google and typed in, with the day they looked."""

    own: ReviewCount
    nearby: list[ReviewCount] = Field(min_length=1, max_length=3)
    checked_on: date
    tips: list[_line(140, 1)] = Field(default_factory=list, max_length=3)  # type: ignore[valid-type]


class PreviewContent(Input):
    headline: _line(90, 1)  # type: ignore[valid-type]
    subheadline: _line(200) = ""  # type: ignore[valid-type]
    about: _text(600) = ""  # type: ignore[valid-type]
    features: list[_line(80, 1)] = Field(default_factory=list, max_length=8)  # type: ignore[valid-type]
    items: list[PreviewItem] = Field(default_factory=list, max_length=12)
    capacity: _line(40) = ""  # type: ignore[valid-type]
    hours: _line(120) = ""  # type: ignore[valid-type]
    address: _line(160) = ""  # type: ignore[valid-type]
    map_url: OptionalMapLink = None
    accent: Accent = "rust"
    photo_ids: list[uuid.UUID] = Field(default_factory=list, max_length=8)
    show_before: bool = True
    audit: Audit | None = None
    # Lines written by AI that the person has not confirmed yet.
    unreviewed: list[CopyField] = Field(default_factory=list, max_length=3)
    # Decides the layout. Without one, the page uses the general template of its type.
    sector: Sector | None = None
    services: list[PreviewService] = Field(default_factory=list, max_length=12)
    certifications: list[Certification] = Field(default_factory=list, max_length=8)
    team: list[TeamMember] = Field(default_factory=list, max_length=8)
    coverage: list[_line(60, 1)] = Field(default_factory=list, max_length=12)  # type: ignore[valid-type]
    testimonials: list[Testimonial] = Field(default_factory=list, max_length=6)
    # None uses the usual one of the sector.
    action: Action | None = None
    whatsapp_message: _text(300) = ""  # type: ignore[valid-type]


class PreviewSave(Input):
    template_key: Niche
    content: PreviewContent
    version: int = Field(ge=1)

    @model_validator(mode="after")
    def match_template(self) -> Self:
        if self.content.sector:
            self.template_key = SECTORS[self.content.sector].niche
        return self


class PreviewOut(BaseModel):
    id: uuid.UUID
    lead_id: uuid.UUID
    slug: str
    url: str
    template_key: Niche
    content: PreviewContent
    is_concept: bool
    is_published: bool
    has_unpublished_changes: bool
    version: int
    published_at: datetime | None


class PreviewSummary(BaseModel):
    lead_id: uuid.UUID
    business_name: str
    area: str
    lead_status: LeadStatus
    slug: str
    url: str
    is_concept: bool
    is_published: bool
    has_unpublished_changes: bool
    cover_photo_id: uuid.UUID | None
    accent: Accent


class Maker(BaseModel):
    """Who made this concept, so the business can answer them."""

    name: str
    whatsapp_number: str | None
    email: str | None
    logo_id: uuid.UUID | None


class PublicPreview(BaseModel):
    slug: str
    template_key: Niche
    business_name: str
    area: str
    phone: str | None
    email: str | None
    instagram_handle: str | None
    is_concept: bool
    opportunity: Opportunity
    website_status: WebsiteStatus
    maker: Maker | None
    content: PreviewContent
    photos: list[PhotoOut]


class ViewReport(Input):
    id: uuid.UUID
    seconds: int = Field(ge=0, le=3600)


# Pitches


class PitchDraft(BaseModel):
    subject: str
    message: str
    preview_url: str | None
    missing_checks: list[str]


class PitchCreate(Input):
    kind: PitchKind
    channel: Channel


class CallCreate(Input):
    outcome: CallOutcome
    # When they asked to be called again.
    call_at: AwareDatetime | None = None


class ScriptRequest(Input):
    """What the person is about to say, or what the business just said."""

    way: Literal["call", "message"]
    situation: _text(500, 3)  # type: ignore[valid-type]


class ScriptOut(BaseModel):
    script: str
    listen_for: str
    provider: str
    model: str


# Finder

Bucket = Literal["no_website", "broken_website", "has_website"]


class AreaOut(Output):
    id: uuid.UUID
    name: str
    label: str
    status: LoadStatus


class FoundPlaceOut(Output):
    id: str
    name: str
    trades: list[str]
    address: str
    phone: str | None
    is_mobile: bool
    email: str | None
    website: str | None
    facebook_url: str | None
    instagram_handle: str | None
    site_state: SiteState
    rating: Rating | None
    reviews: int | None
    rated_at: datetime | None
    lead_id: uuid.UUID | None


class FinderPage(BaseModel):
    items: list[FoundPlaceOut]
    total: int
    page: int
    page_size: int
    counts: dict[Bucket, int]
    # Websites still being checked. The counts can change until this reaches zero.
    checking: int


class FinderSave(Input):
    place_id: str = Field(min_length=1, max_length=80)
    trade: Annotated[str, AfterValidator(_known_search)]
    area_id: uuid.UUID


class RatingsIn(Input):
    area_id: uuid.UUID
    place_ids: list[Annotated[str, StringConstraints(min_length=1, max_length=80)]] = Field(min_length=1, max_length=24)


class RatingsOut(BaseModel):
    # How many of the businesses Google lists.
    found: int
    total: int


class SavedSearchIn(Input):
    area_id: uuid.UUID
    trade: Annotated[str, AfterValidator(_known_search)]
    bucket: Bucket


class SavedSearchOut(BaseModel):
    id: uuid.UUID
    trade: str
    bucket: Bucket
    area: AreaOut


# Payment requests


class PaymentWrite(Input):
    client_name: _line(100, 1)  # type: ignore[valid-type]
    scope: _text(1000, 1)  # type: ignore[valid-type]
    currency: Currency
    total: Annotated[Money, Field(gt=0)]
    deposit_percent: int = Field(ge=1, le=100)


class PaymentMove(Input):
    status: PaymentStatus


class PaymentOut(BaseModel):
    id: uuid.UUID
    lead_id: uuid.UUID
    business_name: str
    number: str
    client_name: str
    scope: str
    currency: Currency
    total: Money
    deposit_percent: int
    deposit: Money
    balance: Money
    status: PaymentStatus
    payment_details: PaymentDetails
    created_at: datetime
    sent_at: datetime | None
    deposit_paid_at: datetime | None
    paid_at: datetime | None


_AI_KEY = re.compile(r"[\x21-\x7e]{8,400}")


def _read_ai_key(value: SecretStr) -> SecretStr:
    text = value.get_secret_value().strip()
    if not _AI_KEY.fullmatch(text):
        raise ValueError("This does not look like a key. Copy the whole key, without spaces.")
    return SecretStr(text)


class AiConnect(Input):
    provider: _line(40, 1)  # type: ignore[valid-type]
    key: Annotated[SecretStr, AfterValidator(_read_ai_key)]


class AiChange(Input):
    enabled: bool | None = None
    models: list[_line(200, 1)] | None = Field(default=None, min_length=1, max_length=10)  # type: ignore[valid-type]


class AiOrder(Input):
    providers: list[_line(40, 1)] = Field(max_length=50)  # type: ignore[valid-type]


class AiCatalogItem(BaseModel):
    id: str
    name: str
    about: str
    keys_url: str
    has_free: bool
    keeps_prompts: bool


class AiModelOut(BaseModel):
    id: str
    name: str
    free: bool
    images: bool
    # The provider no longer lists it, so it is skipped.
    missing: bool


class AiProviderOut(BaseModel):
    """A connected provider. The key itself is never part of any response."""

    provider: str
    key_hint: str
    enabled: bool
    refused: bool
    resting_seconds: int
    chosen: list[AiModelOut]
    models: list[AiModelOut]


class AiOverview(BaseModel):
    catalog: list[AiCatalogItem]
    connected: list[AiProviderOut]


class FactItem(Input):
    name: _line(80)  # type: ignore[valid-type]
    detail: _line(160) = ""  # type: ignore[valid-type]
    price: _line(40) = ""  # type: ignore[valid-type]


class RewriteRequest(Input):
    """What the person has typed about the business so far, saved or not."""

    services: list[_line(80)] = Field(default_factory=list, max_length=12)  # type: ignore[valid-type]
    coverage: list[_line(60)] = Field(default_factory=list, max_length=12)  # type: ignore[valid-type]
    features: list[_line(80)] = Field(default_factory=list, max_length=8)  # type: ignore[valid-type]
    items: list[FactItem] = Field(default_factory=list, max_length=12)
    capacity: _line(40) = ""  # type: ignore[valid-type]
    hours: _line(120) = ""  # type: ignore[valid-type]
    address: _line(160) = ""  # type: ignore[valid-type]


class RewriteOut(BaseModel):
    headline: str
    subheadline: str
    about: str
    provider: str
    model: str


class ToolConnect(Input):
    tool: _line(40, 1)  # type: ignore[valid-type]
    key: Annotated[SecretStr, AfterValidator(_read_ai_key)]


class ToolKeyOut(Output):
    """What is known about a saved key. The key itself is never part of any response."""

    key_hint: str
    refused: bool
    credits_left: int | None


class ToolOut(BaseModel):
    id: str
    name: str
    about: str
    keys_url: str
    key: ToolKeyOut | None
