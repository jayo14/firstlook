import base64

import pytest
from pydantic import SecretStr

from app.core import secrets
from app.core.config import get_settings

KEY = SecretStr("gsk_a-secret-key-1234")


def use_keys(monkeypatch: pytest.MonkeyPatch, *versions: int) -> None:
    text = ",".join(f"{version}:{base64.b64encode(bytes([version]) * 32).decode()}" for version in versions)
    monkeypatch.setattr(get_settings(), "key_encryption_keys", SecretStr(text))


def test_a_key_opens_only_for_its_owner() -> None:
    first, second = secrets.seal(KEY, "ada:groq"), secrets.seal(KEY, "ada:groq")
    assert secrets.unseal(first, "ada:groq") == KEY
    assert first.data != second.data and KEY.get_secret_value().encode() not in first.data
    for other in ("ben:groq", "ada:openai"):
        with pytest.raises(secrets.SecretError):
            secrets.unseal(first, other)


def test_the_master_key_can_be_changed(monkeypatch: pytest.MonkeyPatch) -> None:
    use_keys(monkeypatch, 1)
    old = secrets.seal(KEY, "ada:groq")
    use_keys(monkeypatch, 1, 2)
    assert secrets.unseal(old, "ada:groq") == KEY
    assert secrets.seal(KEY, "ada:groq").version == 2
    use_keys(monkeypatch, 2)
    with pytest.raises(secrets.SecretError):
        secrets.unseal(old, "ada:groq")
