from typing import Annotated

from fastapi import APIRouter, Path, Request
from sqlalchemy import select

from app.core.db import scope_to_public_slug, scope_to_user
from app.core.errors import not_found
from app.core.rate_limit import enforce_limit
from app.core.security import client_ip
from app.deps import Db
from app.models import Lead, Photo, PhotoStatus, Preview
from app.schemas import PhotoOut, PreviewContent, PublicPreview

router = APIRouter(prefix="/public", tags=["public"])


@router.get("/previews/{slug}")
async def read_public_preview(
    slug: Annotated[str, Path(pattern=r"^[a-z0-9-]{1,80}$")], request: Request, db: Db
) -> PublicPreview:
    await enforce_limit("public-preview", client_ip(request), limit=240, window_seconds=60)
    await scope_to_public_slug(db, slug)
    preview = await db.scalar(select(Preview).where(Preview.slug == slug, Preview.is_published))
    if preview is None or preview.published_content is None:
        raise not_found("This page")
    await scope_to_user(db, preview.user_id)

    lead = await db.get_one(Lead, preview.lead_id)
    content = PreviewContent.model_validate(preview.published_content["content"])
    photos = {
        photo.id: photo
        for photo in await db.scalars(
            select(Photo).where(Photo.id.in_(content.photo_ids), Photo.status == PhotoStatus.READY)
        )
    }
    return PublicPreview(
        slug=preview.slug,
        template_key=preview.published_content["template_key"],
        business_name=lead.business_name,
        area=lead.area,
        phone=lead.phone,
        is_concept=preview.is_concept,
        content=content,
        photos=[PhotoOut.model_validate(photos[item]) for item in content.photo_ids if item in photos],
    )
