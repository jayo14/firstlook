"""Messages written for the reason a business is a lead. The person always sends them by hand."""

import re
from dataclasses import dataclass

from app.models import Channel, Lead, Opportunity, PitchKind, ProfileKind, User
from app.schemas import PREVIEW_LINK_TOKEN, Audit, Checks

CHECK_LABELS = {
    "no_site": "No working website",
    "wa_verified": "Phone is on WhatsApp",
    "photos_ready": "Photos collected",
    "public_only": "Public info only",
}

_INTRODUCTIONS = {
    ProfileKind.SOLO: "My name is [Your name] and I build websites.",
    ProfileKind.AGENCY: "This is [Your name] from [Your brand]. We build websites for local businesses.",
    ProfileKind.SIDE: "My name is [Your name]. I make simple websites for businesses near me.",
}
_REASONS = {
    Opportunity.NO_WEBSITE: (
        "I noticed [Business name] in [Area] has no working website, so I made a preview you can open on your phone:"
    ),
    Opportunity.BROKEN_WEBSITE: (
        "I tried to open the website for [Business name] and it did not load properly. "
        "I made a preview of a new one you can open on your phone:"
    ),
    Opportunity.FEW_REVIEWS: (
        "I looked up [Business name] in [Area] and made a short page with an idea for your website. "
        "You can open it on your phone:"
    ),
}
_CLOSING = "It is only a concept. If you like it, I can set it up for you. Can we talk this week?"
_FOLLOW_UPS = {
    1: (
        "A few days ago I sent you a website preview for [Business name]:",
        "Did it open well on your phone? If you want anything changed, tell me and I will update it.",
    ),
    2: (
        "I made this website preview for [Business name] last week:",
        "I will not keep messaging you about it. If you want it, now or later, reply here and I will set it up.",
    ),
}
# The first message names one problem and asks one question. People answer that more often than an offer.
_OPENERS = {
    Opportunity.NO_WEBSITE: (
        "I came across [Business name] while looking at businesses in [Area], and I could not find a website for it.",
        "Is that something you have thought about?",
    ),
    Opportunity.BROKEN_WEBSITE: (
        "I came across [Business name] while looking at businesses in [Area], but the website did not open for me.",
        "Did you know about it?",
    ),
    Opportunity.FEW_REVIEWS: (
        "I came across [Business name] while looking at businesses in [Area], and noticed it has only a few reviews "
        "on Google.",
        "Is that something you have noticed?",
    ),
}
# For a business that got the first message, but no preview yet.
_FOLLOW_UPS_WITHOUT_PREVIEW = {
    1: "A few days ago I wrote to you about [Business name]. Did you get a chance to read it?\n\n"
    "If you want to see what I had in mind, I can send you an example to open on your phone.",
    2: "I wrote to you last week about [Business name]. I will not keep messaging you about it. "
    "If you want help with it, now or later, reply here.",
}
_TOKEN = re.compile(r"\[(Your name|Your brand|Your number|Business name|Area|Preview link)\]")


@dataclass(frozen=True)
class Message:
    subject: str
    body: str


def _review_gap(audit: Audit) -> str:
    counts = sorted(item.reviews for item in audit.nearby)
    others = f"{counts[0]:,} to {counts[-1]:,}" if counts[0] != counts[-1] else f"{counts[0]:,}"
    own = "1 review" if audit.own.reviews == 1 else f"{audit.own.reviews:,} reviews"
    return f"It has {own}, and the top places nearby have {others}."


def _review_pitch(audit: Audit) -> str:
    return (
        f"I looked up [Business name] on Google. {_review_gap(audit)} "
        "I made a short page that shows this, with an idea for your website:"
    )


def default_first_message(kind: ProfileKind, lead: Lead, channel: Channel, audit: Audit | None) -> str:
    opportunity = Opportunity(lead.opportunity)
    reason = _review_pitch(audit) if opportunity is Opportunity.FEW_REVIEWS and audit else _REASONS[opportunity]
    parts = ["Good day.", f"{reason}\n{PREVIEW_LINK_TOKEN}", _CLOSING]
    if channel in {Channel.INSTAGRAM, Channel.FACEBOOK}:
        # A direct message is read as a chat, so it keeps to one short paragraph around the link.
        return f"Good day. {_INTRODUCTIONS[kind]} {reason}\n{PREVIEW_LINK_TOKEN}\n\n{_CLOSING}"
    parts[0] = f"Good day. {_INTRODUCTIONS[kind]}"
    return "\n\n".join([*parts, _signature(kind)])


def _signature(kind: ProfileKind) -> str:
    return "[Your name]\n[Your brand]" if kind is ProfileKind.AGENCY else "[Your name]"


def _opener(kind: ProfileKind, lead: Lead, audit: Audit | None) -> str:
    opportunity = Opportunity(lead.opportunity)
    who = "This is [Your name] from [Your brand]." if kind is ProfileKind.AGENCY else "My name is [Your name]."
    problem, question = _OPENERS[opportunity]
    if opportunity is Opportunity.FEW_REVIEWS and audit:
        problem = f"I came across [Business name] on Google. {_review_gap(audit)}"
    return f"Good day. {who} {problem}\n\n{question}"


def write_message(
    user: User, lead: Lead, kind: PitchKind, channel: Channel, preview_url: str | None, audit: Audit | None
) -> Message:
    """Write one message. Without a preview link, a follow-up asks about the first message instead."""
    profile = ProfileKind(user.profile_kind)
    if kind is PitchKind.OPENER:
        template, subject = _opener(profile, lead, audit), f"A question about {lead.business_name}"
    elif kind is PitchKind.FOLLOW_UP and preview_url is None:
        template = (
            f"Good day. {_FOLLOW_UPS_WITHOUT_PREVIEW[2 if lead.follow_up_step >= 2 else 1]}\n\n{_signature(profile)}"
        )
        subject = f"A question about {lead.business_name}"
    elif kind is PitchKind.FOLLOW_UP:
        opening, closing = _FOLLOW_UPS[2 if lead.follow_up_step >= 2 else 1]
        template = f"Good day. {opening}\n{PREVIEW_LINK_TOKEN}\n\n{closing}\n\n{_signature(profile)}"
        subject = f"Your website preview, {lead.business_name}"
    else:
        template = user.pitch_template or default_first_message(profile, lead, channel, audit)
        subject = f"A website preview for {lead.business_name}"
    values = {
        "Your name": user.display_name,
        "Your brand": user.brand_name or user.display_name,
        "Your number": f"+{user.whatsapp_number}" if user.whatsapp_number else "",
        "Business name": lead.business_name,
        "Area": lead.area,
        "Preview link": preview_url or "",
    }
    # One pass, so a business name that looks like a token is not expanded again.
    return Message(subject=subject, body=_TOKEN.sub(lambda match: values[match[1]], template).strip())


def missing_checks(lead: Lead, kind: PitchKind) -> list[str]:
    checks = Checks.model_validate(lead.verification_checks).model_dump()
    skipped = set() if lead.phone else {"wa_verified"}
    if kind is PitchKind.OPENER:
        skipped |= {"photos_ready", "public_only"}  # These are about the preview.
    return [label for key, label in CHECK_LABELS.items() if not checks[key] and key not in skipped]
