import uuid
from datetime import datetime
from enum import StrEnum
from typing import Any, ClassVar

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    LargeBinary,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class LeadStatus(StrEnum):
    NEW = "NEW"
    DEMO_READY = "DEMO_READY"
    PITCHED = "PITCHED"
    REPLIED = "REPLIED"
    CALL_BOOKED = "CALL_BOOKED"
    DEPOSIT_PAID = "DEPOSIT_PAID"
    LIVE = "LIVE"
    ARCHIVED = "ARCHIVED"


class Niche(StrEnum):
    EVENT_CENTRE = "event_centre"
    CAR_PROPERTY = "car_property"
    SALON_FOOD = "salon_food"


class PhotoStatus(StrEnum):
    PROCESSING = "PROCESSING"
    READY = "READY"
    FAILED = "FAILED"


class PitchKind(StrEnum):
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
    )

    id: Mapped[uuid.UUID] = _uuid_key()
    email: Mapped[str] = mapped_column(unique=True)
    display_name: Mapped[str] = mapped_column(server_default="")
    whatsapp_number: Mapped[str | None]
    pitch_template: Mapped[str | None]
    license_tier: Mapped[str] = mapped_column(server_default=LicenseTier.FREE.value)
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
        Index("leads_user_status_idx", "user_id", "status"),
        Index("leads_user_created_idx", "user_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = _uuid_key()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    business_name: Mapped[str]
    niche: Mapped[str]
    area: Mapped[str]
    phone: Mapped[str]
    instagram_handle: Mapped[str | None]
    existing_url: Mapped[str | None]
    status: Mapped[str] = mapped_column(server_default=LeadStatus.NEW.value)
    verification_checks: Mapped[dict[str, Any]] = mapped_column(server_default=text("'{}'::jsonb"))
    notes: Mapped[str] = mapped_column(server_default="")
    call_at: Mapped[datetime | None]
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
        Index("pitches_lead_idx", "lead_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = _uuid_key()
    lead_id: Mapped[uuid.UUID]
    user_id: Mapped[uuid.UUID]
    kind: Mapped[str]
    previous_status: Mapped[str]
    created_at: Mapped[datetime] = _created_at()
