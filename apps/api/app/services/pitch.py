import re

from app.models import Lead, PitchKind, User
from app.schemas import PREVIEW_LINK_TOKEN, Checks

DEFAULT_TEMPLATE = f"""Good day. My name is [Your name] and I build websites.

I noticed [Business name] in [Area] has no working website, so I made a preview you can open on your phone:
{PREVIEW_LINK_TOKEN}

It is only a concept. If you like it, I can set it up for you. Can we talk this week?

[Your name]"""

FOLLOW_UP_TEMPLATE = f"""Good day. A few days ago I sent you a website preview for [Business name]:
{PREVIEW_LINK_TOKEN}

Did it open well on your phone? If you want anything changed, tell me and I will update it.

[Your name]"""

CHECK_LABELS = {
    "no_site": "No working website",
    "wa_verified": "Phone is on WhatsApp",
    "photos_ready": "Photos collected",
    "public_only": "Public info only",
}

_TOKEN = re.compile(r"\[(Your name|Your number|Business name|Area|Preview link)\]")


def write_pitch(user: User, lead: Lead, kind: PitchKind, preview_url: str) -> str:
    template = FOLLOW_UP_TEMPLATE if kind is PitchKind.FOLLOW_UP else (user.pitch_template or DEFAULT_TEMPLATE)
    values = {
        "Your name": user.display_name,
        "Your number": f"+{user.whatsapp_number}" if user.whatsapp_number else "",
        "Business name": lead.business_name,
        "Area": lead.area,
        "Preview link": preview_url,
    }
    # One pass, so a business name that looks like a token is not expanded again.
    return _TOKEN.sub(lambda match: values[match[1]], template)


def missing_checks(lead: Lead) -> list[str]:
    checks = Checks.model_validate(lead.verification_checks).model_dump()
    return [label for key, label in CHECK_LABELS.items() if not checks[key]]
