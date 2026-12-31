from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Currency, Lead, LeadStatus, PaymentRequest, PaymentStatus, User
from app.schemas import MoneyTotals

_CENT = Decimal("0.01")
_OPEN = [
    LeadStatus.FOUND, LeadStatus.PREVIEW_READY, LeadStatus.CONTACTED, LeadStatus.PREVIEW_VIEWED, LeadStatus.REPLIED,
    LeadStatus.CALL_BOOKED, LeadStatus.PROPOSAL_SENT,
]  # fmt: skip


def deposit_of(total: Decimal, percent: int) -> Decimal:
    return (total * percent / 100).quantize(_CENT, rounding=ROUND_HALF_UP)


async def totals(db: AsyncSession, user: User) -> list[MoneyTotals]:
    """Money by currency, with the person's own currency first. Amounts are never converted."""
    pipeline = {
        currency: total
        for currency, total in await db.execute(
            select(Lead.currency, func.sum(Lead.deal_value))
            .where(Lead.user_id == user.id, Lead.status.in_(_OPEN), Lead.deal_value.is_not(None))
            .group_by(Lead.currency)
        )
    }
    deposit = func.round(PaymentRequest.total * PaymentRequest.deposit_percent / 100, 2)
    paid_deposit = PaymentRequest.status == PaymentStatus.DEPOSIT_PAID
    payments = {
        currency: (collected, pending)
        for currency, collected, pending in await db.execute(
            select(
                PaymentRequest.currency,
                func.sum(
                    case(
                        (PaymentRequest.status == PaymentStatus.PAID_IN_FULL, PaymentRequest.total),
                        (paid_deposit, deposit),
                        else_=0,
                    )
                ),
                func.sum(case((paid_deposit, PaymentRequest.total - deposit), else_=0)),
            )
            .where(PaymentRequest.user_id == user.id)
            .group_by(PaymentRequest.currency)
        )
    }
    used = [currency for currency in Currency if currency in pipeline or currency in payments]
    order = [Currency(user.currency), *(currency for currency in used if currency != user.currency)]
    return [
        MoneyTotals(
            currency=currency,
            pipeline=pipeline.get(currency, Decimal(0)),
            collected=payments.get(currency, (Decimal(0), Decimal(0)))[0],
            pending=payments.get(currency, (Decimal(0), Decimal(0)))[1],
        )
        for currency in order
    ]
