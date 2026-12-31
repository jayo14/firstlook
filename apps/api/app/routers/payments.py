import uuid

from fastapi import APIRouter
from fastapi.responses import Response
from sqlalchemy import select
from starlette.concurrency import run_in_threadpool

from app.core.errors import AppError
from app.core.rate_limit import enforce_limit
from app.deps import CurrentUser, Db
from app.models import Lead, PaymentRequest, PaymentStatus
from app.schemas import PaymentMove, PaymentOut, PaymentWrite
from app.services import payments as service
from app.services.images import logo_key
from app.services.pdf import Sender, render_payment_request
from app.services.storage import get_storage

router = APIRouter(tags=["payments"])


@router.get("/payments")
async def list_payments(user: CurrentUser, db: Db, lead_id: uuid.UUID | None = None) -> list[PaymentOut]:
    query = (
        select(PaymentRequest, Lead.business_name)
        .join(Lead, Lead.id == PaymentRequest.lead_id)
        .where(PaymentRequest.user_id == user.id)
        .order_by(PaymentRequest.number.desc())
        .limit(500)
    )
    if lead_id:
        query = query.where(PaymentRequest.lead_id == lead_id)
    return [service.to_out(payment, name) for payment, name in await db.execute(query)]


@router.post("/leads/{lead_id}/payments", status_code=201)
async def create_payment(lead_id: uuid.UUID, data: PaymentWrite, user: CurrentUser, db: Db) -> PaymentOut:
    return await service.create_payment(db, user, lead_id, data)


@router.put("/payments/{payment_id}")
async def edit_payment(payment_id: uuid.UUID, data: PaymentWrite, user: CurrentUser, db: Db) -> PaymentOut:
    return await service.edit_payment(db, user.id, payment_id, data)


@router.post("/payments/{payment_id}/status")
async def move_payment(payment_id: uuid.UUID, data: PaymentMove, user: CurrentUser, db: Db) -> PaymentOut:
    return await service.move_payment(db, user, payment_id, data.status)


@router.delete("/payments/{payment_id}", status_code=204)
async def delete_payment(payment_id: uuid.UUID, user: CurrentUser, db: Db) -> None:
    payment, _ = await service.get_payment(db, user.id, payment_id, lock=True)
    if payment.status != PaymentStatus.DRAFT:
        raise AppError(409, "already_sent", "Only drafts can be deleted, so your record of money stays complete.")
    await db.delete(payment)
    await db.commit()


@router.get("/payments/{payment_id}/pdf")
async def download_payment(payment_id: uuid.UUID, user: CurrentUser, db: Db) -> Response:
    await enforce_limit("pdf", str(user.id), limit=120, window_seconds=3600)
    payment, lead = await service.get_payment(db, user.id, payment_id)
    out = service.to_out(payment, lead.business_name)
    logo = await run_in_threadpool(get_storage().get, logo_key(user.logo_id)) if user.logo_id else None
    sender = Sender(
        name=user.brand_name or user.display_name,
        email=user.contact_email or user.email,
        phone=f"+{user.whatsapp_number}" if user.whatsapp_number else "",
        logo=logo,
    )
    data = await run_in_threadpool(render_payment_request, out, sender)
    return Response(
        data,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="payment-request-{out.number}.pdf"'},
    )
