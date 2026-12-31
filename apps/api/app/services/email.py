import logging
import smtplib
from email.message import EmailMessage

import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)


def send_email(to: str, subject: str, body: str) -> None:
    """Send a plain-text email with the configured provider. Raises when it is not accepted."""
    settings = get_settings()
    match settings.email_backend:
        case "resend":
            response = httpx.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {settings.resend_api_key.get_secret_value()}"},
                json={"from": settings.email_from, "to": [to], "subject": subject, "text": body},
                timeout=15,
            )
            response.raise_for_status()
        case "smtp":
            message = EmailMessage()
            message["From"], message["To"], message["Subject"] = settings.email_from, to, subject
            message.set_content(body)
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as client:
                if settings.smtp_starttls:
                    client.starttls()
                if settings.smtp_username:
                    client.login(settings.smtp_username, settings.smtp_password.get_secret_value())
                client.send_message(message)
        case "console":
            # Settings refuse this backend in production.
            logger.warning("Email to %s: %s\n%s", to, subject, body)
