"""Request and response shapes. Inputs refuse unknown fields and bound every string."""

import re
import uuid
from datetime import datetime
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
    StringConstraints,
    model_validator,
)

from app.models import LeadStatus, LicenseTier, Niche, PhotoStatus, PitchKind
from app.services.phone import normalise_phone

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


def instagram_handle(value: str) -> str:
    handle = value.strip()
    if "instagram.com" in handle:
        handle = urlsplit(handle if "://" in handle else f"https://{handle}").path.strip("/").split("/")[0]
    handle = handle.removeprefix("@")
    if not _INSTAGRAM_HANDLE.fullmatch(handle):
        raise ValueError("Enter an Instagram name, like @businessname.")
    return handle


def _text(max_length: int, min_length: int = 0) -> Any:
    return Annotated[
        str,
        BeforeValidator(_clean),
        StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length),
    ]


def _line(max_length: int, min_length: int = 0) -> Any:
    return Annotated[str, BeforeValidator(_one_line), StringConstraints(min_length=min_length, max_length=max_length)]


Name = _line(80, 1)
Area = _line(60, 1)
Notes = _text(4000)
Phone = Annotated[str, StringConstraints(max_length=40), AfterValidator(normalise_phone)]
OptionalUrl = Annotated[
    Annotated[str, StringConstraints(max_length=500), AfterValidator(web_url)] | None, BeforeValidator(_blank_to_none)
]
OptionalMapLink = Annotated[
    Annotated[str, StringConstraints(max_length=500), AfterValidator(map_link)] | None, BeforeValidator(_blank_to_none)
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


class ProfileUpdate(Input):
    display_name: Name | None = None  # type: ignore[valid-type]
    whatsapp_number: Phone | None = None
    pitch_template: _text(1500, 1) | None = None  # type: ignore[valid-type]

    @model_validator(mode="after")
    def check_values(self) -> Self:
        if "display_name" in self.model_fields_set and self.display_name is None:
            raise ValueError("Enter your name.")
        if self.pitch_template is not None and PREVIEW_LINK_TOKEN not in self.pitch_template:
            raise ValueError(f"Keep {PREVIEW_LINK_TOKEN} in the message, or there is nothing to open.")
        return self


class ProfileOut(Output):
    id: uuid.UUID
    email: str
    display_name: str
    whatsapp_number: str | None
    pitch_template: str
    license_tier: LicenseTier


# Leads


class Checks(Input):
    no_site: bool = False
    wa_verified: bool = False
    photos_ready: bool = False
    public_only: bool = False


class LeadCreate(Input):
    business_name: Name  # type: ignore[valid-type]
    niche: Niche
    area: Area  # type: ignore[valid-type]
    phone: Phone
    instagram_handle: OptionalHandle = None
    existing_url: OptionalUrl = None
    notes: Notes = ""  # type: ignore[valid-type]


class LeadUpdate(Input):
    business_name: Name | None = None  # type: ignore[valid-type]
    niche: Niche | None = None
    area: Area | None = None  # type: ignore[valid-type]
    phone: Phone | None = None
    instagram_handle: OptionalHandle = None
    existing_url: OptionalUrl = None
    notes: Notes | None = None  # type: ignore[valid-type]
    status: LeadStatus | None = None
    verification_checks: Checks | None = None
    call_at: AwareDatetime | None = None

    @model_validator(mode="after")
    def required_stay_set(self) -> Self:
        nullable = {"instagram_handle", "existing_url", "call_at"}
        for name in self.model_fields_set - nullable:
            if getattr(self, name) is None:
                raise ValueError(f"{name} cannot be empty")
        return self


class LeadOut(Output):
    id: uuid.UUID
    business_name: str
    niche: Niche
    area: str
    phone: str
    instagram_handle: str | None
    existing_url: str | None
    status: LeadStatus
    verification_checks: Checks
    notes: str
    call_at: datetime | None
    last_pitched_at: datetime | None
    created_at: datetime


class LeadPage(BaseModel):
    items: list[LeadOut]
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
    instagram_url: str = Field(default="", max_length=500)
    existing_url: str = Field(default="", max_length=1000)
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


class DashboardOut(BaseModel):
    status_counts: dict[LeadStatus, int]
    ready: list[LeadOut]
    follow_ups: list[LeadOut]
    replies: list[LeadOut]
    calls: list[LeadOut]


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
    # Lines written by AI that the person has not confirmed yet.
    unreviewed: list[CopyField] = Field(default_factory=list, max_length=3)


class PreviewSave(Input):
    template_key: Niche
    content: PreviewContent
    version: int = Field(ge=1)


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


class PublicPreview(BaseModel):
    slug: str
    template_key: Niche
    business_name: str
    area: str
    phone: str
    is_concept: bool
    content: PreviewContent
    photos: list[PhotoOut]


# Pitches


class PitchDraft(BaseModel):
    message: str
    phone: str
    preview_url: str | None
    missing_checks: list[str]


class PitchCreate(Input):
    kind: PitchKind
