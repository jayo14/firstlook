import uuid
from datetime import datetime
from decimal import Decimal
from enum import StrEnum
from typing import Any, ClassVar

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    LargeBinary,
    Numeric,
    Text,
    UniqueConstraint,
    Uuid,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class LeadStatus(StrEnum):
    """The stages of a deal, in order. ARCHIVED stands outside the order."""

    FOUND = "FOUND"
    PREVIEW_READY = "PREVIEW_READY"
    CONTACTED = "CONTACTED"
    PREVIEW_VIEWED = "PREVIEW_VIEWED"
    REPLIED = "REPLIED"
    CALL_BOOKED = "CALL_BOOKED"
    PROPOSAL_SENT = "PROPOSAL_SENT"
    DEPOSIT_PAID = "DEPOSIT_PAID"
    COMPLETED = "COMPLETED"
    ARCHIVED = "ARCHIVED"


class Niche(StrEnum):
    EVENT_CENTRE = "event_centre"
    CAR_PROPERTY = "car_property"
    SALON_FOOD = "salon_food"
    CLINIC_SPA = "clinic_spa"
    HOTEL_SHORTLET = "hotel_shortlet"
    SCHOOL = "school"
    PROFESSIONAL = "professional"
    CONTRACTOR = "contractor"
    FURNITURE = "furniture"
    LOGISTICS = "logistics"
    TRAVEL = "travel"


class Sector(StrEnum):
    """A narrower kind than Niche, for the sectors worth a cold call. See app/services/sectors.py."""

    CONSTRUCTION = "construction"
    QUARRY = "quarry"
    LAW_FIRM = "law_firm"
    REAL_ESTATE = "real_estate"
    LOGISTICS = "logistics"
    CLINIC = "clinic"
    PRIVATE_SCHOOL = "private_school"
    EVENT_CENTRE = "event_centre"
    HOTEL_SHORTLET = "hotel_shortlet"
    AUTO = "auto"
    SOLAR = "solar"
    MANUFACTURING = "manufacturing"


class WebsiteStatus(StrEnum):
    """What is known about a lead's website."""

    NONE = "none"
    DEAD = "dead"
    # It opens, but shows a domain for sale or an empty placeholder.
    PARKED = "parked"
    # Nobody has looked yet, or the details changed since.
    UNSURE = "unsure"
    LIVE = "live"


class Opportunity(StrEnum):
    """Why this business is worth a message."""

    NO_WEBSITE = "no_website"
    BROKEN_WEBSITE = "broken_website"
    FEW_REVIEWS = "few_reviews"


class LeadSource(StrEnum):
    MANUAL = "manual"
    CSV = "csv"
    FINDER = "finder"


class Channel(StrEnum):
    WHATSAPP = "whatsapp"
    INSTAGRAM = "instagram"
    FACEBOOK = "facebook"
    EMAIL = "email"


class ProfileKind(StrEnum):
    SOLO = "solo"
    AGENCY = "agency"
    SIDE = "side"


class Currency(StrEnum):
    NGN = "NGN"
    USD = "USD"
    GBP = "GBP"
    EUR = "EUR"
    GHS = "GHS"
    KES = "KES"
    ZAR = "ZAR"


class SiteState(StrEnum):
    NONE = "none"
    SOCIAL = "social"
    UNCHECKED = "unchecked"
    BROKEN = "broken"
    PARKED = "parked"
    INSECURE = "insecure"
    WORKING = "working"


class LoadStatus(StrEnum):
    NEW = "NEW"
    LOADING = "LOADING"
    READY = "READY"
    FAILED = "FAILED"


class EventKind(StrEnum):
    ADDED = "added"
    PREVIEW_PUBLISHED = "preview_published"
    PREVIEW_VIEWED = "preview_viewed"
    CONTACTED = "contacted"
    FOLLOWED_UP = "followed_up"
    STATUS_CHANGED = "status_changed"
    PAYMENT_SENT = "payment_sent"
    DEPOSIT_PAID = "deposit_paid"
    PAID_IN_FULL = "paid_in_full"
    HANDED_OVER = "handed_over"
    CALLED = "called"


class CallOutcome(StrEnum):
    NO_ANSWER = "no_answer"
    CALL_BACK = "call_back"
    INTERESTED = "interested"
    NOT_INTERESTED = "not_interested"


class PaymentStatus(StrEnum):
    DRAFT = "DRAFT"
    SENT = "SENT"
    DEPOSIT_PAID = "DEPOSIT_PAID"
    PAID_IN_FULL = "PAID_IN_FULL"


class PhotoStatus(StrEnum):
    PROCESSING = "PROCESSING"
    READY = "READY"
    FAILED = "FAILED"


class PitchKind(StrEnum):
    # One problem and one question, with no link.
    OPENER = "opener"
    # The message that carries the preview.
    FIRST = "first"
    FOLLOW_UP = "follow_up"


class LicenseTier(StrEnum):
    FREE = "free"
    LOCAL_LTD = "local_ltd"
    GLOBAL_LTD = "global_ltd"


def _one_of(column: str, values: type[StrEnum]) -> str:
    return f"{column} in ({', '.join(repr(item.value) for item in values)})"


class Base(DeclarativeBase):
    type_annotation_map: ClassVar[dict[Any, Any]] = {
        str: Text,
        datetime: DateTime(timezone=True),
        dict[str, Any]: JSONB,
    }


def _uuid_key() -> Mapped[uuid.UUID]:
    return mapped_column(primary_key=True, server_default=text("gen_random_uuid()"))


def _created_at() -> Mapped[datetime]:
    return mapped_column(server_default=func.now())


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(_one_of("license_tier", LicenseTier), name="users_license_tier_check"),
        CheckConstraint("email = lower(email)", name="users_email_lower_check"),
        CheckConstraint(_one_of("profile_kind", ProfileKind), name="users_profile_kind_check"),
        CheckConstraint(_one_of("currency", Currency), name="users_currency_check"),
        CheckConstraint(_one_of("channel", Channel), name="users_channel_check"),
    )

    id: Mapped[uuid.UUID] = _uuid_key()
    email: Mapped[str] = mapped_column(unique=True)
    display_name: Mapped[str] = mapped_column(server_default="")
    whatsapp_number: Mapped[str | None]
    pitch_template: Mapped[str | None]
    license_tier: Mapped[str] = mapped_column(server_default=LicenseTier.FREE.value)
    profile_kind: Mapped[str] = mapped_column(server_default=ProfileKind.SOLO.value)
    brand_name: Mapped[str] = mapped_column(server_default="")
    contact_email: Mapped[str | None]
    country: Mapped[str] = mapped_column(server_default="NG")
    currency: Mapped[str] = mapped_column(server_default=Currency.NGN.value)
    channel: Mapped[str] = mapped_column(server_default=Channel.WHATSAPP.value)
    trades: Mapped[list[str]] = mapped_column(ARRAY(Text), server_default=text("'{}'::text[]"))
    logo_id: Mapped[uuid.UUID | None]
    payment_details: Mapped[dict[str, Any]] = mapped_column(server_default=text("'{}'::jsonb"))
    next_payment_number: Mapped[int] = mapped_column(server_default=text("1"))
    onboarded_at: Mapped[datetime | None]
    notices_seen_at: Mapped[datetime] = mapped_column(server_default=func.now())
    created_at: Mapped[datetime] = _created_at()


class LoginToken(Base):
    __tablename__ = "login_tokens"
    __table_args__ = (Index("login_tokens_email_idx", "email"),)

    id: Mapped[uuid.UUID] = _uuid_key()
    email: Mapped[str]
    token_hash: Mapped[bytes] = mapped_column(LargeBinary, unique=True)
    expires_at: Mapped[datetime]
    created_at: Mapped[datetime] = _created_at()


class UserSession(Base):
    __tablename__ = "sessions"
    __table_args__ = (Index("sessions_user_idx", "user_id"),)

    id: Mapped[uuid.UUID] = _uuid_key()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    token_hash: Mapped[bytes] = mapped_column(LargeBinary, unique=True)
    expires_at: Mapped[datetime]
    created_at: Mapped[datetime] = _created_at()


class Lead(Base):
    __tablename__ = "leads"
    __table_args__ = (
        UniqueConstraint("id", "user_id", name="leads_id_user_key"),
        UniqueConstraint("user_id", "phone", name="leads_user_phone_key"),
        CheckConstraint(_one_of("status", LeadStatus), name="leads_status_check"),
        CheckConstraint(_one_of("niche", Niche), name="leads_niche_check"),
        CheckConstraint(_one_of("sector", Sector), name="leads_sector_check"),
        CheckConstraint(_one_of("website_status", WebsiteStatus), name="leads_website_status_check"),
        CheckConstraint(_one_of("call_outcome", CallOutcome), name="leads_call_outcome_check"),
        CheckConstraint(_one_of("opportunity", Opportunity), name="leads_opportunity_check"),
        CheckConstraint(_one_of("source", LeadSource), name="leads_source_check"),
        CheckConstraint(_one_of("currency", Currency), name="leads_currency_check"),
        CheckConstraint("deal_value is null or deal_value >= 0", name="leads_deal_value_check"),
        UniqueConstraint("user_id", "place_id", name="leads_user_place_key"),
        Index("leads_user_follow_up_idx", "user_id", "follow_up_at"),
        Index("leads_user_status_idx", "user_id", "status"),
        Index("leads_user_created_idx", "user_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = _uuid_key()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    business_name: Mapped[str]
    niche: Mapped[str]
    # None for a lead outside the sectors. When set, it decides `niche`.
    sector: Mapped[str | None]
    area: Mapped[str]
    phone: Mapped[str | None]
    email: Mapped[str | None]
    instagram_handle: Mapped[str | None]
    facebook_url: Mapped[str | None]
    existing_url: Mapped[str | None]
    # A website that loads, which FirstLook found itself. The person decides whether it is theirs.
    found_website: Mapped[str | None]
    site_checked_at: Mapped[datetime | None]
    website_status: Mapped[str] = mapped_column(server_default=WebsiteStatus.UNSURE.value)
    # What Google showed on `rated_at`. Without a listing both are None.
    rating: Mapped[Decimal | None] = mapped_column(Numeric(2, 1))
    reviews: Mapped[int | None]
    rated_at: Mapped[datetime | None]
    # The first places of the same kind that Google shows in the area, with their numbers.
    nearby: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, server_default=text("'[]'::jsonb"))
    status: Mapped[str] = mapped_column(server_default=LeadStatus.FOUND.value)
    opportunity: Mapped[str] = mapped_column(server_default=Opportunity.NO_WEBSITE.value)
    source: Mapped[str] = mapped_column(server_default=LeadSource.MANUAL.value)
    # The business in the open places dataset this lead was made from.
    place_id: Mapped[str | None]
    deal_value: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    currency: Mapped[str] = mapped_column(server_default=Currency.NGN.value)
    handover_notes: Mapped[str] = mapped_column(server_default="")
    # 0 before the first message, then the number of the follow-up that is due.
    follow_up_step: Mapped[int] = mapped_column(server_default=text("0"))
    follow_up_at: Mapped[datetime | None]
    verification_checks: Mapped[dict[str, Any]] = mapped_column(server_default=text("'{}'::jsonb"))
    notes: Mapped[str] = mapped_column(server_default="")
    call_at: Mapped[datetime | None]
    # How the last call went. None when nobody has called.
    call_outcome: Mapped[str | None]
    last_pitched_at: Mapped[datetime | None]
    created_at: Mapped[datetime] = _created_at()


def _lead_reference(table: str) -> ForeignKeyConstraint:
    """Tie the child to a lead of the same user, so ownership cannot drift apart."""
    return ForeignKeyConstraint(
        ["lead_id", "user_id"], ["leads.id", "leads.user_id"], ondelete="CASCADE", name=f"{table}_lead_fkey"
    )


class Photo(Base):
    __tablename__ = "photos"
    __table_args__ = (
        _lead_reference("photos"),
        CheckConstraint(_one_of("status", PhotoStatus), name="photos_status_check"),
        Index("photos_lead_idx", "lead_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = _uuid_key()
    lead_id: Mapped[uuid.UUID]
    user_id: Mapped[uuid.UUID]
    status: Mapped[str] = mapped_column(server_default=PhotoStatus.PROCESSING.value)
    width: Mapped[int | None]
    height: Mapped[int | None]
    created_at: Mapped[datetime] = _created_at()


class Preview(Base):
    __tablename__ = "previews"
    __table_args__ = (
        _lead_reference("previews"),
        CheckConstraint(_one_of("template_key", Niche), name="previews_template_check"),
        CheckConstraint("not is_published or published_content is not null", name="previews_published_check"),
        Index("previews_user_idx", "user_id"),
    )

    id: Mapped[uuid.UUID] = _uuid_key()
    lead_id: Mapped[uuid.UUID] = mapped_column(unique=True)
    user_id: Mapped[uuid.UUID]
    slug: Mapped[str] = mapped_column(unique=True)
    template_key: Mapped[str]
    content: Mapped[dict[str, Any]]
    # What visitors see. Edits stay in `content` until they are published.
    published_content: Mapped[dict[str, Any] | None]
    is_concept: Mapped[bool] = mapped_column(server_default=text("true"))
    is_published: Mapped[bool] = mapped_column(server_default=text("false"))
    version: Mapped[int] = mapped_column(server_default=text("1"))
    published_at: Mapped[datetime | None]
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())


class Pitch(Base):
    __tablename__ = "pitches"
    __table_args__ = (
        _lead_reference("pitches"),
        CheckConstraint(_one_of("kind", PitchKind), name="pitches_kind_check"),
        CheckConstraint(_one_of("channel", Channel), name="pitches_channel_check"),
        Index("pitches_lead_idx", "lead_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = _uuid_key()
    lead_id: Mapped[uuid.UUID]
    user_id: Mapped[uuid.UUID]
    kind: Mapped[str]
    channel: Mapped[str] = mapped_column(server_default=Channel.WHATSAPP.value)
    # What the lead looked like before, so the person can undo.
    previous_status: Mapped[str]
    previous_step: Mapped[int] = mapped_column(server_default=text("0"))
    previous_follow_up_at: Mapped[datetime | None]
    created_at: Mapped[datetime] = _created_at()


class LeadEvent(Base):
    """What happened to a lead, for its activity log and the notices."""

    __tablename__ = "lead_events"
    __table_args__ = (
        _lead_reference("lead_events"),
        CheckConstraint(_one_of("kind", EventKind), name="lead_events_kind_check"),
        Index("lead_events_lead_idx", "lead_id", "created_at"),
        Index("lead_events_user_idx", "user_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = _uuid_key()
    lead_id: Mapped[uuid.UUID]
    user_id: Mapped[uuid.UUID]
    kind: Mapped[str]
    detail: Mapped[dict[str, Any]] = mapped_column(server_default=text("'{}'::jsonb"))
    created_at: Mapped[datetime] = _created_at()


class PreviewView(Base):
    """One opening of a public page. It holds nothing that identifies the visitor."""

    __tablename__ = "preview_views"
    __table_args__ = (
        _lead_reference("preview_views"),
        Index("preview_views_lead_idx", "lead_id", "opened_at"),
    )

    lead_id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    # Made up by the visitor's browser for this one page load.
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    user_id: Mapped[uuid.UUID]
    seconds: Mapped[int] = mapped_column(server_default=text("0"))
    opened_at: Mapped[datetime] = mapped_column(server_default=func.now())


class PaymentRequest(Base):
    __tablename__ = "payment_requests"
    __table_args__ = (
        _lead_reference("payment_requests"),
        UniqueConstraint("user_id", "number", name="payment_requests_user_number_key"),
        CheckConstraint(_one_of("status", PaymentStatus), name="payment_requests_status_check"),
        CheckConstraint(_one_of("currency", Currency), name="payment_requests_currency_check"),
        CheckConstraint("total > 0", name="payment_requests_total_check"),
        CheckConstraint("deposit_percent between 1 and 100", name="payment_requests_deposit_check"),
        Index("payment_requests_lead_idx", "lead_id"),
    )

    id: Mapped[uuid.UUID] = _uuid_key()
    lead_id: Mapped[uuid.UUID]
    user_id: Mapped[uuid.UUID]
    number: Mapped[int]
    client_name: Mapped[str]
    scope: Mapped[str]
    currency: Mapped[str]
    total: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    deposit_percent: Mapped[int]
    status: Mapped[str] = mapped_column(server_default=PaymentStatus.DRAFT.value)
    # Copied from the profile when the request is made, so later changes do not alter it.
    payment_details: Mapped[dict[str, Any]]
    sent_at: Mapped[datetime | None]
    deposit_paid_at: Mapped[datetime | None]
    paid_at: Mapped[datetime | None]
    created_at: Mapped[datetime] = _created_at()


class SavedSearch(Base):
    __tablename__ = "saved_searches"
    __table_args__ = (UniqueConstraint("user_id", "area_id", "trade", "bucket", name="saved_searches_key"),)

    id: Mapped[uuid.UUID] = _uuid_key()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    area_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("areas.id", ondelete="CASCADE"))
    trade: Mapped[str]
    bucket: Mapped[str]
    created_at: Mapped[datetime] = _created_at()


# Areas and places are public open data, shared by every account. They have no owner.


class Area(Base):
    __tablename__ = "areas"
    __table_args__ = (CheckConstraint(_one_of("status", LoadStatus), name="areas_status_check"),)

    id: Mapped[uuid.UUID] = _uuid_key()
    # The place's id in OpenStreetMap, such as relation/3710302.
    osm_key: Mapped[str] = mapped_column(unique=True)
    name: Mapped[str]
    label: Mapped[str]
    country: Mapped[str]
    west: Mapped[float]
    south: Mapped[float]
    east: Mapped[float]
    north: Mapped[float]
    status: Mapped[str] = mapped_column(server_default=LoadStatus.NEW.value)
    requested_at: Mapped[datetime | None]
    loaded_at: Mapped[datetime | None]


class AreaQuery(Base):
    """Answers from the area lookup service, which asks its users to keep them."""

    __tablename__ = "area_queries"

    query: Mapped[str] = mapped_column(primary_key=True)
    area_ids: Mapped[list[uuid.UUID]] = mapped_column(ARRAY(Uuid))
    created_at: Mapped[datetime] = _created_at()


class Place(Base):
    __tablename__ = "places"
    __table_args__ = (
        CheckConstraint(_one_of("site_state", SiteState), name="places_site_state_check"),
        Index("places_position_idx", "lon", "lat"),
        Index("places_trades_idx", "trades", postgresql_using="gin"),
    )

    id: Mapped[str] = mapped_column(primary_key=True)
    name: Mapped[str]
    trades: Mapped[list[str]] = mapped_column(ARRAY(Text))
    lon: Mapped[float]
    lat: Mapped[float]
    address: Mapped[str] = mapped_column(server_default="")
    phone: Mapped[str | None]
    is_mobile: Mapped[bool] = mapped_column(server_default=text("false"))
    email: Mapped[str | None]
    website: Mapped[str | None]
    facebook_url: Mapped[str | None]
    instagram_handle: Mapped[str | None]
    confidence: Mapped[float]
    site_state: Mapped[str]
    # None until FirstLook has looked for a website itself.
    site_checked_at: Mapped[datetime | None]
    # When Google was last searched for it.
    searched_at: Mapped[datetime | None]
    # What Google Maps showed on `rated_at`. Without a listing both are None.
    rating: Mapped[Decimal | None] = mapped_column(Numeric(2, 1))
    reviews: Mapped[int | None]
    rated_at: Mapped[datetime | None]
    loaded_at: Mapped[datetime] = _created_at()


class TopPlaces(Base):
    """What Google Maps shows first for one kind of business in one area. Kept for a month."""

    __tablename__ = "top_places"

    query: Mapped[str] = mapped_column(primary_key=True)
    places: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)
    checked_at: Mapped[datetime] = _created_at()


class AiProvider(Base):
    """One AI company a person connected, with its sealed key. See app/core/secrets.py."""

    __tablename__ = "ai_providers"
    __table_args__ = (UniqueConstraint("user_id", "provider", name="ai_providers_user_provider_key"),)

    id: Mapped[uuid.UUID] = _uuid_key()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    provider: Mapped[str]
    key_data: Mapped[bytes] = mapped_column(LargeBinary)
    key_nonce: Mapped[bytes] = mapped_column(LargeBinary)
    key_version: Mapped[int]
    key_hint: Mapped[str]
    position: Mapped[int] = mapped_column(server_default=text("0"))
    enabled: Mapped[bool] = mapped_column(server_default=text("true"))
    # The provider refused the key. It is not used again until it is replaced or passes a test.
    refused: Mapped[bool] = mapped_column(server_default=text("false"))
    # Model ids in the order they are tried.
    chosen: Mapped[list[str]] = mapped_column(ARRAY(Text))
    models: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)
    checked_at: Mapped[datetime] = mapped_column(server_default=func.now())
    created_at: Mapped[datetime] = _created_at()


class ServiceKey(Base):
    """A search or reading service a person connected for research, with its sealed key."""

    __tablename__ = "service_keys"
    __table_args__ = (UniqueConstraint("user_id", "tool", name="service_keys_user_tool_key"),)

    id: Mapped[uuid.UUID] = _uuid_key()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    tool: Mapped[str]
    key_data: Mapped[bytes] = mapped_column(LargeBinary)
    key_nonce: Mapped[bytes] = mapped_column(LargeBinary)
    key_version: Mapped[int]
    key_hint: Mapped[str]
    refused: Mapped[bool] = mapped_column(server_default=text("false"))
    # None when the tool does not say.
    credits_left: Mapped[int | None]
    checked_at: Mapped[datetime] = mapped_column(server_default=func.now())
    created_at: Mapped[datetime] = _created_at()
