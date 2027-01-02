"""Check whether a business's website works.

These addresses come from outside, so every connection is made only to a public
IP address that was checked first. A site that redirects is checked again at each step.
"""

import ipaddress
import logging
import re
import socket
import ssl
import time
from urllib.parse import urljoin, urlsplit

import httpx

from app.models import SiteState

logger = logging.getLogger(__name__)

_MAX_REDIRECTS = 5
_MAX_BYTES = 60_000
_MAX_BYTES_TO_READ = 400_000
# The timeout below is for each wait. A site that sends a little at a time needs a limit for the whole page.
_MAX_SECONDS = 12
_TIMEOUT = httpx.Timeout(8, connect=6)
_HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; FirstLookSiteCheck/1.0)",
    "Accept": "text/html,*/*;q=0.5",
}
_GONE = frozenset({404, 410})
# The address opens, but nobody has put a website on it.
_PLACEHOLDER = re.compile(
    r"domain (is|may be) for sale|buy this domain|domain has expired|this domain is parked|"
    r"website (is )?coming soon|under construction|default web ?page|welcome to nginx|index of /",
    re.IGNORECASE,
)
_SUSPENDED = re.compile(r"account (has been )?suspended", re.IGNORECASE)


class UnsafeAddressError(Exception):
    pass


def public_address(host: str, port: int) -> str:
    """Resolve a host and refuse it if any answer is private, so a check cannot reach inside our network."""
    answers = {item[4][0] for item in socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)}
    if not answers:
        raise socket.gaierror(f"No address for {host}")
    addresses = [ipaddress.ip_address(str(answer).split("%")[0]) for answer in answers]
    for address in addresses:
        mapped = getattr(address, "ipv4_mapped", None) or address
        if not mapped.is_global or mapped.is_multicast:
            raise UnsafeAddressError(host)
    # Prefer IPv4, which every host can reach.
    return str(sorted(addresses, key=lambda item: item.version)[0])


def _fetch(client: httpx.Client, url: str, max_bytes: int = _MAX_BYTES) -> tuple[int, str | None, str]:
    """Return the status, where it redirects to, and the start of the page."""
    parts = urlsplit(url)
    host = parts.hostname or ""
    port = parts.port or (443 if parts.scheme == "https" else 80)
    if parts.scheme not in {"http", "https"} or port not in {80, 443} or parts.username:
        raise UnsafeAddressError(host)
    address = public_address(host, port)
    netloc = f"[{address}]" if ":" in address else address
    target = parts._replace(netloc=f"{netloc}:{port}", fragment="").geturl()
    request = client.build_request("GET", target, headers={**_HEADERS, "Host": host}, extensions={"sni_hostname": host})
    response = client.send(request, stream=True)
    try:
        body = b""
        end = time.monotonic() + _MAX_SECONDS
        for chunk in response.iter_bytes(8192):
            body += chunk
            if len(body) >= max_bytes or time.monotonic() > end:
                break
        return response.status_code, response.headers.get("location"), body.decode("utf-8", "replace")
    finally:
        response.close()


def _visit(client: httpx.Client, url: str) -> SiteState:
    for _ in range(_MAX_REDIRECTS + 1):
        status, location, body = _fetch(client, url)
        if status in {301, 302, 303, 307, 308} and location:
            url = urljoin(url, location)
            continue
        if status in _GONE or status >= 500:
            return SiteState.BROKEN
        # Other refusals usually mean the site blocks checkers, so it is there.
        if status < 400 and _SUSPENDED.search(body):
            return SiteState.BROKEN
        if status < 400 and _PLACEHOLDER.search(body):
            return SiteState.PARKED
        return SiteState.WORKING if url.startswith("https://") else SiteState.INSECURE
    return SiteState.BROKEN


def check_site(website: str) -> SiteState:
    parts = urlsplit(website)
    secure = parts._replace(scheme="https").geturl()
    plain = parts._replace(scheme="http").geturl()
    with httpx.Client(timeout=_TIMEOUT, verify=ssl.create_default_context(), trust_env=False) as client:
        for url, attempts in ((secure, 2), (plain, 1)):
            for _ in range(attempts):
                try:
                    state = _visit(client, url)
                except UnsafeAddressError:
                    return SiteState.BROKEN
                except (httpx.HTTPError, httpx.InvalidURL, OSError, UnicodeError, ValueError):
                    continue
                return state if url == secure or state is not SiteState.WORKING else SiteState.INSECURE
    return SiteState.BROKEN


def read_site(host: str) -> tuple[str, str] | None:
    """Open the front page of a host. Returns its final address and text, or None when there is no real page."""
    with httpx.Client(timeout=_TIMEOUT, verify=ssl.create_default_context(), trust_env=False) as client:
        for url in (f"https://{host}/", f"http://{host}/"):
            try:
                for _ in range(_MAX_REDIRECTS + 1):
                    status, location, body = _fetch(client, url, _MAX_BYTES_TO_READ)
                    if status in {301, 302, 303, 307, 308} and location:
                        url = urljoin(url, location)
                        continue
                    is_empty = _PLACEHOLDER.search(body) or _SUSPENDED.search(body)
                    return (url, body) if status < 400 and not is_empty else None
            except UnsafeAddressError:
                return None
            except (httpx.HTTPError, httpx.InvalidURL, OSError, UnicodeError, ValueError):
                continue
    return None


def network_works() -> bool:
    """Tell a dead website apart from our own lost connection."""
    try:
        with httpx.Client(timeout=_TIMEOUT, trust_env=False) as client:
            return _fetch(client, "https://example.com/")[0] < 500
    except (httpx.HTTPError, OSError, UnsafeAddressError):
        return False
