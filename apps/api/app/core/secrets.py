"""Seal other services' keys before they are stored, and open them only to use them.

Each value is encrypted with AES-256-GCM and tied to its owner, so a row copied
to another account cannot be opened. The master keys live in the settings, never
in the database. The one with the highest version seals. Older ones still open.
"""

import base64
import binascii
import hashlib
import os
from dataclasses import dataclass

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from pydantic import SecretStr

from app.core.config import get_settings

_NONCE_BYTES = 12
_DEVELOPMENT_KEY = hashlib.sha256(b"firstlook development only").digest()


class SecretError(Exception):
    """A stored key could not be opened. The message never holds any part of it."""


@dataclass(frozen=True)
class Sealed:
    data: bytes
    nonce: bytes
    version: int


def parse_master_keys(text: str) -> dict[int, bytes]:
    """Read `version:base64` pairs, separated by commas. Raises ValueError without repeating the text."""
    keys: dict[int, bytes] = {}
    for part in filter(None, (item.strip() for item in text.split(","))):
        version, _, encoded = part.partition(":")
        try:
            number, key = int(version), base64.b64decode(encoded, validate=True)
        except (ValueError, binascii.Error):
            raise ValueError("KEY_ENCRYPTION_KEYS must look like 1:<base64>") from None
        if len(key) != 32 or number in keys:
            raise ValueError("Each key in KEY_ENCRYPTION_KEYS needs its own version and 32 bytes")
        keys[number] = key
    return keys


def _master_keys() -> dict[int, bytes]:
    # Production refuses to start without its own keys. See app/core/config.py.
    return parse_master_keys(get_settings().key_encryption_keys.get_secret_value()) or {0: _DEVELOPMENT_KEY}


def current_version() -> int:
    return max(_master_keys())


def seal(value: SecretStr, owner: str) -> Sealed:
    version, nonce = current_version(), os.urandom(_NONCE_BYTES)
    data = AESGCM(_master_keys()[version]).encrypt(nonce, value.get_secret_value().encode(), owner.encode())
    return Sealed(data, nonce, version)


def unseal(sealed: Sealed, owner: str) -> SecretStr:
    key = _master_keys().get(sealed.version)
    if key is None:
        raise SecretError("The master key for this version is missing")
    try:
        return SecretStr(AESGCM(key).decrypt(sealed.nonce, sealed.data, owner.encode()).decode())
    except InvalidTag:
        raise SecretError("This key was changed, or it belongs to someone else") from None
