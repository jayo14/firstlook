"""The branded payment request a client receives as a PDF."""

import io
from dataclasses import dataclass
from decimal import Decimal
from pathlib import Path

from fpdf import FPDF
from fpdf.enums import XPos, YPos

from app.models import Currency, PaymentStatus
from app.schemas import PaymentOut

_FONTS = Path(__file__).parent.parent / "assets" / "fonts"
_INK, _MUTED, _RUST, _LINE = (34, 30, 27), (102, 94, 86), (151, 64, 31), (220, 214, 206)
_LEFT, _WIDTH = 20.0, 170.0
# Curly quotes, dashes, a bullet, an ellipsis, and the naira, euro and cedi signs.
_EXTRA = "\u2018\u2019\u201c\u201d\u2013\u2014\u2022\u2026\u20a6\u20ac\u20b5"
_SYMBOLS = {
    Currency.NGN: "₦", Currency.USD: "$", Currency.GBP: "£", Currency.EUR: "€",
    Currency.GHS: "GHS ", Currency.KES: "KES ", Currency.ZAR: "R ",
}  # fmt: skip


@dataclass(frozen=True)
class Sender:
    name: str
    email: str
    phone: str
    logo: bytes | None


def format_money(amount: Decimal, currency: Currency) -> str:
    text = f"{amount:,.2f}".removesuffix(".00")
    return f"{_SYMBOLS[currency]}{text}"


class _Page(FPDF):
    def __init__(self) -> None:
        super().__init__(format="A4")
        self.add_font("Host", "", _FONTS / "HostGrotesk-Regular.ttf")
        self.add_font("Host", "B", _FONTS / "HostGrotesk-SemiBold.ttf")
        # Host Grotesk has no naira sign. This tiny font holds only that and the cedi.
        self.add_font("Naira", "", _FONTS / "Naira-Regular.ttf")
        self.add_font("Naira", "B", _FONTS / "Naira-SemiBold.ttf")
        self.set_fallback_fonts(["Naira"])
        self.set_margins(_LEFT, 20, 210 - _LEFT - _WIDTH)
        self.set_auto_page_break(True, 24)
        self.add_page()

    def write_text(
        self, text: str, size: float, *, bold: bool = False, color: tuple[int, int, int] = _INK, gap: float = 0
    ) -> None:
        self.set_font("Host", "B" if bold else "", size)
        self.set_text_color(*color)
        self.multi_cell(_WIDTH, size * 0.5, text, align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.ln(gap)

    def write_row(self, label: str, value: str, *, strong: bool = False) -> None:
        self.set_draw_color(*_LINE)
        self.line(_LEFT, self.get_y(), _LEFT + _WIDTH, self.get_y())
        size = 14 if strong else 11
        height = 13 if strong else 10
        self.set_font("Host", "B" if strong else "", size)
        self.set_text_color(*(_RUST if strong else _INK))
        self.cell(_WIDTH / 2, height, label)
        self.cell(_WIDTH / 2, height, value, align="R", new_x=XPos.LMARGIN, new_y=YPos.NEXT)


def _printable(text: str) -> str:
    """Drop characters the font cannot draw, such as emoji, which would show as empty boxes."""
    return "".join(char for char in text if ord(char) < 0x2000 or char in _EXTRA)


def render_payment_request(payment: PaymentOut, sender: Sender) -> bytes:
    page = _Page()
    page.set_title(f"Payment request {payment.number}")
    page.set_author(_printable(sender.name))

    if sender.logo:
        page.image(io.BytesIO(sender.logo), x=_LEFT, y=20, w=46, h=20, keep_aspect_ratio=True)
        page.set_y(46)
    page.write_text(_printable(sender.name), 13, bold=True, gap=1)
    page.write_text(" ".join(part for part in (sender.email, sender.phone) if part), 10, color=_MUTED, gap=12)

    page.write_text(f"Payment request {payment.number}", 28, bold=True, gap=3)
    sent = payment.sent_at or payment.created_at
    page.write_text(f"{sent.day} {sent:%B %Y}", 11, color=_MUTED, gap=10)

    page.write_text("For", 10, color=_MUTED, gap=0.5)
    page.write_text(_printable(payment.client_name), 13, bold=True, gap=6)
    page.write_text("Work", 10, color=_MUTED, gap=0.5)
    page.write_text(_printable(payment.scope), 11, gap=8)

    def money(amount: Decimal) -> str:
        return format_money(amount, payment.currency)

    page.write_row("Total", money(payment.total))
    has_balance = payment.balance > 0
    if payment.status is PaymentStatus.PAID_IN_FULL:
        page.write_row("Paid in full", money(payment.total), strong=True)
    elif payment.status is PaymentStatus.DEPOSIT_PAID and has_balance:
        page.write_row(f"Deposit received ({payment.deposit_percent}%)", money(payment.deposit))
        page.write_row("Balance due now", money(payment.balance), strong=True)
    elif has_balance:
        page.write_row("Balance, when the site goes live", money(payment.balance))
        page.write_row(f"Deposit due now ({payment.deposit_percent}%)", money(payment.deposit), strong=True)
    else:
        page.write_row("Due now", money(payment.total), strong=True)
    page.ln(10)

    details = payment.payment_details
    if payment.status is not PaymentStatus.PAID_IN_FULL and details.is_usable:
        page.write_text("How to pay", 13, bold=True, gap=2)
        for label, value in (
            ("Bank", details.bank_name),
            ("Account name", details.account_name),
            ("Account number", details.account_number),
        ):
            if value:
                page.write_text(f"{label}: {_printable(value)}", 11, gap=1)
        if details.payment_link:
            page.set_font("Host", "", 11)
            page.set_text_color(*_RUST)
            page.multi_cell(
                _WIDTH, 6, details.payment_link, link=details.payment_link, new_x=XPos.LMARGIN, new_y=YPos.NEXT
            )
    return bytes(page.output())
