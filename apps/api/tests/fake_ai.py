"""Stand-in for every AI provider at once. Tests decide what each model answers."""

import json
from collections.abc import Callable
from typing import Any

import httpx
import pytest

from app.services.ai import client

Reply = int | str | httpx.Response


class FakeAi:
    def __init__(self) -> None:
        self.lists: dict[str, Any] = {}
        self.replies: dict[str, Reply | Callable[[], Reply]] = {}
        # Every model that was asked, in order.
        self.asked: list[str] = []
        self.keys: set[str] = set()

    def models(self, host: str, *items: Any) -> None:
        self.lists[host] = {"data": [item if isinstance(item, dict) else {"id": item} for item in items]}

    def handle(self, request: httpx.Request) -> httpx.Response:
        self.keys.add(request.headers["authorization"].removeprefix("Bearer "))
        if request.method == "GET":
            return httpx.Response(200, json=self.lists.get(request.url.host, {"data": []}))
        model = json.loads(request.content)["model"]
        self.asked.append(model)
        reply = self.replies.get(model, "ok")
        reply = reply() if callable(reply) else reply
        if isinstance(reply, httpx.Response):
            return reply
        if isinstance(reply, int):
            return httpx.Response(reply, json={"error": {"message": f"No. {request.headers['authorization']}"}})
        return httpx.Response(200, json={"choices": [{"message": {"content": reply}}]})


def install(monkeypatch: pytest.MonkeyPatch) -> FakeAi:
    fake = FakeAi()
    transport = httpx.MockTransport(fake.handle)
    monkeypatch.setattr(client, "new_client", lambda: httpx.AsyncClient(transport=transport, follow_redirects=False))
    fake.models("api.groq.com", "openai/gpt-oss-120b", "qwen/qwen3-32b", "openai/gpt-oss-20b", "llama-4-scout")
    fake.models("api.openai.com", "gpt-5-nano", "gpt-5-mini")
    return fake
