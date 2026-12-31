from app.core.errors import AppError
from app.models import Lead
from app.services.phone import normalise_phone


def clean_phone(raw: str | None, country: str, field: str = "phone") -> str | None:
    """Normalise a phone number for this country, or refuse it with a message for its field."""
    if raw is None:
        return None
    try:
        return normalise_phone(raw, country)
    except ValueError as exc:
        raise AppError(422, "invalid", "Check the highlighted fields.", fields={field: str(exc)}) from exc


def require_contact(lead: Lead) -> None:
    if not (lead.phone or lead.email or lead.instagram_handle or lead.facebook_url):
        message = "Add a phone number, an email, or a social page. Without one you cannot reach them."
        raise AppError(422, "no_contact", message, fields={"phone": message})
