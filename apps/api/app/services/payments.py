import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, not_found
from app.models import Currency, EventKind, Lead, LeadStatus, PaymentRequest, PaymentStatus, User
from app.schemas import PaymentDetails, PaymentOut, PaymentWrite
from app.services.events import advance, log
from app.services.leads import get_lead
from app.services.money import deposit_of

_ORDER = list(PaymentStatus)


def to_out(payment: PaymentRequest, business_name: str) -> PaymentOut:
    deposit = deposit_of(payment.total, payment.deposit_percent)
    return PaymentOut(
        id=payment.id,
        lead_id=payment.lead_id,
        business_name=business_name,
        number=f"{payment.number:04d}",
        client_name=payment.client_name,
        scope=payment.scope,
        currency=Currency(payment.currency),
        total=payment.total,
        deposit_percent=payment.deposit_percent,
        deposit=deposit,
        balance=payment.total - deposit,
        status=PaymentStatus(payment.status),
        payment_details=PaymentDetails.model_validate(payment.payment_details),
        created_at=payment.created_at,
        sent_at=payment.sent_at,
        deposit_paid_at=payment.deposit_paid_at,
        paid_at=payment.paid_at,
    )


async def get_payment(
    db: AsyncSession, user_id: uuid.UUID, payment_id: uuid.UUID, *, lock: bool = False
) -> tuple[PaymentRequest, Lead]:
    query = select(PaymentRequest).where(PaymentRequest.id == payment_id, PaymentRequest.user_id == user_id)
    payment = await db.scalar(query)
    if payment is None:
        raise not_found("This payment request")
    # Always lock the lead first, as every other change to a lead does.
    lead = await get_lead(db, user_id, payment.lead_id, lock=lock)
    if lock:
        await db.refresh(payment, with_for_update=True)
    return payment, lead


async def create_payment(db: AsyncSession, user: User, lead_id: uuid.UUID, data: PaymentWrite) -> PaymentOut:
    lead = await get_lead(db, user.id, lead_id, lock=True)
    # Locking the account gives every request its own number, even when two are made at once.
    await db.refresh(user, with_for_update=True)
    payment = PaymentRequest(
        lead_id=lead.id,
        user_id=user.id,
        number=user.next_payment_number,
        payment_details=user.payment_details,
        **data.model_dump(),
    )
    user.next_payment_number += 1
    db.add(payment)
    await db.commit()
    await db.refresh(payment)
    return to_out(payment, lead.business_name)


async def edit_payment(db: AsyncSession, user_id: uuid.UUID, payment_id: uuid.UUID, data: PaymentWrite) -> PaymentOut:
    payment, lead = await get_payment(db, user_id, payment_id, lock=True)
    if payment.status != PaymentStatus.DRAFT:
        raise AppError(409, "already_sent", "This request was sent. Move it back to draft before you change it.")
    for name, value in data.model_dump().items():
        setattr(payment, name, value)
    await db.commit()
    return to_out(payment, lead.business_name)


async def move_payment(db: AsyncSession, user: User, payment_id: uuid.UUID, status: PaymentStatus) -> PaymentOut:
    """Move a request along, or back when a step was marked by mistake."""
    payment, lead = await get_payment(db, user.id, payment_id, lock=True)
    before, after = _ORDER.index(PaymentStatus(payment.status)), _ORDER.index(status)
    if before == 0 and after > 0:
        # The details are taken at the moment of sending, and stay as the client saw them.
        payment.payment_details = user.payment_details
        if not PaymentDetails.model_validate(payment.payment_details).is_usable:
            raise AppError(
                409, "no_payment_details", "Add your bank details or a payment link in Settings, so they can pay you."
            )
    payment.status = status.value
    now = datetime.now(UTC)
    payment.sent_at = (payment.sent_at or now) if after >= 1 else None
    payment.deposit_paid_at = (payment.deposit_paid_at or now) if after >= 2 else None
    payment.paid_at = (payment.paid_at or now) if after >= 3 else None

    if after > before:
        number = f"{payment.number:04d}"
        event = {
            PaymentStatus.SENT: EventKind.PAYMENT_SENT,
            PaymentStatus.DEPOSIT_PAID: EventKind.DEPOSIT_PAID,
            PaymentStatus.PAID_IN_FULL: EventKind.PAID_IN_FULL,
        }[status]
        log(db, lead, event, number=number)
        if lead.deal_value is None:
            lead.deal_value, lead.currency = payment.total, payment.currency
        advance(db, lead, LeadStatus.PROPOSAL_SENT if status is PaymentStatus.SENT else LeadStatus.DEPOSIT_PAID)
    await db.commit()
    return to_out(payment, lead.business_name)
