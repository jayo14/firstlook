import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, File, UploadFile
from fastapi.responses import Response
from sqlalchemy import func, select
from starlette.concurrency import run_in_threadpool

from app.core.errors import AppError, not_found
from app.core.rate_limit import enforce_limit
from app.deps import CurrentUser, Db
from app.models import Photo, PhotoStatus, Preview
from app.schemas import PhotoOut
from app.services.images import BadImageError, check_image, logo_key, original_key, variant_key
from app.services.jobs import enqueue
from app.services.leads import get_lead
from app.services.storage import get_storage
from app.worker.tasks import delete_photo_files, process_photo

router = APIRouter(tags=["photos"])

# Vercel, which passes uploads on to this API, accepts request bodies up to 4.5 MB.
MAX_UPLOAD_BYTES = 4 * 1024 * 1024
MAX_PHOTOS_PER_LEAD = 12


@router.get("/leads/{lead_id}/photos")
async def list_photos(lead_id: uuid.UUID, user: CurrentUser, db: Db) -> list[PhotoOut]:
    lead = await get_lead(db, user.id, lead_id)
    rows = await db.scalars(select(Photo).where(Photo.lead_id == lead.id).order_by(Photo.created_at, Photo.id))
    return [PhotoOut.model_validate(row) for row in rows]


@router.post("/leads/{lead_id}/photos", status_code=202)
async def upload_photo(lead_id: uuid.UUID, user: CurrentUser, db: Db, file: Annotated[UploadFile, File()]) -> PhotoOut:
    await enforce_limit("upload", str(user.id), limit=120, window_seconds=3600)
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise AppError(413, "too_large", "Use a photo under 4 MB.")
    try:
        await run_in_threadpool(check_image, data)
    except BadImageError as exc:
        raise AppError(422, "bad_image", str(exc)) from exc

    # Locking the lead makes the count reliable when several uploads arrive together.
    lead = await get_lead(db, user.id, lead_id, lock=True)
    total = await db.scalar(select(func.count()).select_from(Photo).where(Photo.lead_id == lead.id)) or 0
    if total >= MAX_PHOTOS_PER_LEAD:
        raise AppError(409, "too_many_photos", f"A lead can have {MAX_PHOTOS_PER_LEAD} photos. Remove one first.")

    photo = Photo(id=uuid.uuid4(), lead_id=lead.id, user_id=user.id)
    await run_in_threadpool(get_storage().put, original_key(photo.id), data, "application/octet-stream")
    db.add(photo)
    await db.commit()
    await db.refresh(photo)
    if not await enqueue(process_photo, str(photo.id), str(user.id)):
        photo.status = PhotoStatus.FAILED.value
        await db.commit()
    return PhotoOut.model_validate(photo)


@router.delete("/leads/{lead_id}/photos/{photo_id}", status_code=204)
async def delete_photo(lead_id: uuid.UUID, photo_id: uuid.UUID, user: CurrentUser, db: Db) -> None:
    lead = await get_lead(db, user.id, lead_id, lock=True)
    photo = await db.scalar(select(Photo).where(Photo.id == photo_id, Photo.lead_id == lead.id))
    if photo is None:
        raise not_found("This photo")
    preview = await db.scalar(select(Preview).where(Preview.lead_id == lead.id).with_for_update())
    if preview is not None:
        _drop_photo(preview, str(photo_id))
    await db.delete(photo)
    await db.commit()
    await enqueue(delete_photo_files, [str(photo_id)])


def _drop_photo(preview: Preview, photo_id: str) -> None:
    def without(content: dict[str, object]) -> dict[str, object]:
        ids = content.get("photo_ids")
        return {**content, "photo_ids": [item for item in ids if item != photo_id] if isinstance(ids, list) else []}

    if photo_id in preview.content.get("photo_ids", []):
        preview.content = without(preview.content)
        preview.version += 1
    if preview.published_content:
        published = preview.published_content
        preview.published_content = {**published, "content": without(published["content"])}


@router.get("/media/logos/{logo_id}.png")
async def read_logo(logo_id: uuid.UUID) -> Response:
    data = await run_in_threadpool(get_storage().get, logo_key(logo_id))
    if data is None:
        raise not_found("This logo")
    return Response(data, media_type="image/png", headers={"Cache-Control": "public, max-age=86400, immutable"})


@router.get("/media/{photo_id}/{width}.webp")
async def read_media(photo_id: uuid.UUID, width: Literal["640", "1600"]) -> Response:
    """Serve a prepared photo. The random id is the permission, as visitors have no account."""
    data = await run_in_threadpool(get_storage().get, variant_key(photo_id, int(width)))
    if data is None:
        raise not_found("This photo")
    return Response(data, media_type="image/webp", headers={"Cache-Control": "public, max-age=86400, immutable"})
