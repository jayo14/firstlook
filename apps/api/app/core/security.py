import hashlib
import hmac
import ipaddress
import secrets

from fastapi import Request

from app.core.config import get_settings


def new_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> bytes:
    """Tokens carry 256 random bits, so a plain digest is enough to store them safely."""
    return hashlib.sha256(token.encode()).digest()


def client_ip(request: Request) -> str:
    """Return the caller's address, trusting the proxy's header only with the shared secret."""
    secret = get_settings().proxy_secret.get_secret_value()
    presented = request.headers.get("x-proxy-secret", "")
    if secret and hmac.compare_digest(presented.encode(), secret.encode()):
        forwarded = request.headers.get("x-client-ip", "").strip()
        try:
            return str(ipaddress.ip_address(forwarded))
        except ValueError:
            pass
    return request.client.host if request.client else "unknown"
