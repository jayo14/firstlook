"""The call list a person takes to the phone: one row for each business, with what to say first."""

import csv
import io
import re

from sqlalchemy import ColumnElement, and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Lead, Preview, User
from app.schemas import PreviewContent
from app.services.ai.writing import kind_name
from app.services.next_step import most_urgent_first
from app.services.phone import display_phone
from app.services.pitch import call_opener
from app.services.previews import preview_url
from app.services.websites import website_evidence

MAX_ROWS = 2000
COLUMNS = ("Business", "Sector", "Phone", "Website evidence", "Opener", "Sample URL")
# A search keeps a landline here, because it cannot be on WhatsApp. It can still be called.
_LANDLINE = re.compile(r"^Landline: \+(\d{6,15})$", re.MULTILINE)


def _phone(lead: Lead, country: str) -> str | None:
    landline = _LANDLINE.search(lead.notes)
    digits = lead.phone or (landline[1] if landline else None)
    return display_phone(digits, country) if digits else None


def _cell(value: str) -> str:
    """Spreadsheets run a cell that starts with one of these signs, and names come from outside."""
    return f"'{value}" if value.startswith(("=", "+", "-", "@", "\t", "\r")) else value


async def write_call_list(db: AsyncSession, user: User, filters: list[ColumnElement[bool]]) -> str:
    """Write the leads that can be called, most urgent first. Without a phone number there is nothing to dial."""
    rows = await db.execute(
        select(Lead, Preview)
        .outerjoin(Preview, and_(Preview.lead_id == Lead.id, Preview.is_published))
        .where(*filters)
        .order_by(*most_urgent_first())
        .limit(MAX_ROWS)
    )
    # The mark at the start tells Excel that the file is UTF-8.
    out = io.StringIO("\ufeff")
    out.seek(0, io.SEEK_END)
    writer = csv.writer(out)
    writer.writerow(COLUMNS)
    for lead, preview in rows:
        phone = _phone(lead, user.country)
        if phone is None:
            continue
        audit = None
        if preview is not None and preview.published_content is not None:
            audit = PreviewContent.model_validate(preview.published_content["content"]).audit
        sample = preview_url(preview.slug) if preview is not None else ""
        opener = " ".join(call_opener(user, lead, audit).split())
        values = (lead.business_name, kind_name(lead), phone, website_evidence(lead), opener, sample)
        writer.writerow([_cell(value) for value in values])
    return out.getvalue()
