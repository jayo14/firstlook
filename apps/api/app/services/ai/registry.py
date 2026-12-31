"""The AI companies people can connect, and how to choose among their models.

All of them accept the same request format. Addresses are fixed here on purpose:
an address typed by a person could point our server at private machines.
"""

import re
from collections.abc import Callable
from dataclasses import asdict, dataclass
from typing import Any

from app.core.config import get_settings


@dataclass(frozen=True)
class Model:
    id: str
    name: str
    free: bool
    images: bool
    context: int = 0
    # US dollars for a million words in and out, added up. None when the provider does not say.
    price: float | None = None

    def to_json(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True)
class Provider:
    id: str
    name: str
    base_url: str
    keys_url: str
    about: str
    is_free: Callable[[str, float | None], bool]
    has_free: bool = True
    # Free use may let the provider keep what is sent.
    keeps_prompts: bool = False
    # Tried before the shared list below.
    preferred: tuple[str, ...] = ()
    # Where to check a key when the list of models is public.
    key_check: str | None = None

    @property
    def address(self) -> str:
        test_url = get_settings().ai_test_url
        return f"{test_url}/{self.id}" if test_url else self.base_url


PROVIDERS: dict[str, Provider] = {
    provider.id: provider
    for provider in (
        Provider(
            "groq", "Groq", "https://api.groq.com/openai/v1", "https://console.groq.com/keys",
            "Free within daily limits. Very fast.", lambda _id, _price: True,
        ),
        Provider(
            "openrouter", "OpenRouter", "https://openrouter.ai/api/v1", "https://openrouter.ai/settings/keys",
            "Many companies with one key. Some models are free.", lambda _id, price: price == 0,
            keeps_prompts=True, key_check="/key",
        ),
        Provider(
            "gemini", "Google Gemini", "https://generativelanguage.googleapis.com/v1beta/openai",
            "https://aistudio.google.com/apikey", "Flash models are free within limits. They read images.",
            lambda id_, _price: bool(re.match(r"(gemini-.*flash|gemma-)", id_)), keeps_prompts=True,
            preferred=(r"gemini-3.*flash(?!-lite)", r"gemini-.*flash-lite", r"gemini-.*flash", r"gemma-4"),
        ),
        Provider(
            "nvidia", "NVIDIA", "https://integrate.api.nvidia.com/v1", "https://build.nvidia.com/settings/api-keys",
            "Free with a developer account.", lambda _id, _price: True,
        ),
        Provider(
            "tokenharbor", "Token Harbor", "https://tokenharbor.ai/v1", "https://tokenharbor.ai",
            "A free weekly allowance on some models.", lambda id_, _price: id_.endswith(":free"), keeps_prompts=True,
        ),
        Provider(
            "openai", "OpenAI", "https://api.openai.com/v1", "https://platform.openai.com/api-keys",
            "Paid. You are charged by OpenAI for what you use.", lambda _id, _price: False, has_free=False,
            preferred=(r"gpt-\d[\d.]*-nano", r"gpt-\d[\d.]*-mini", r"gpt-4o-mini"),
        ),
    )
}  # fmt: skip

# Good general writers, best first. Update this list when better ones appear.
_FAMILIES = (
    r"gpt-oss-120b", r"qwen-?3", r"deepseek-v[4-9]", r"glm-[5-9]", r"kimi-k[3-9]", r"gemini-3.*flash", r"mimo-v",
    r"nemotron-[3-9]", r"llama-4", r"llama-3\.3-70b", r"gemma-4", r"gpt-oss-20b", r"mistral",
)  # fmt: skip
_NOT_FOR_WRITING = re.compile(
    r"audio|realtime|image|tts|whisper|transcri|embed|moderation|guard|safety|rerank|search|live|veo|imagen|speech|"
    r"orpheus|ocr|reward|parse|lyria|robotics|computer-use|research|codex|coder|turbo-instruct|babbage|davinci|aqa|"
    r"translate|detector|sora|dall-e|retriever|clip|bge|content-|pii|calibration|roleplay|-rp-",
    re.IGNORECASE,
)
_READS_IMAGES = re.compile(
    r"vision|-vl|pixtral|gemini|gemma-[34]|llama-4|gpt-4o|gpt-4\.1|gpt-[5-9]|qwen-?3\.[5-9]|mistral-small-3|glm-\d.*v",
    re.IGNORECASE,
)
_DATED = re.compile(r"\d{4}-\d{2}-\d{2}|-\d{4}$|preview|-exp")


def _name(model_id: str) -> str:
    return model_id.rsplit("/", 1)[-1].removesuffix(":free")


def _price(item: dict[str, Any]) -> float | None:
    pricing = item.get("pricing")
    try:
        return (float(pricing["prompt"]) + float(pricing["completion"])) * 1_000_000 if pricing else None
    except (KeyError, TypeError, ValueError):
        return None


def read_models(provider: Provider, body: Any) -> list[Model]:
    """Turn a provider's list into the models that can write text, best first."""
    items = body.get("data") if isinstance(body, dict) else None
    models: dict[str, Model] = {}
    for item in items if isinstance(items, list) else []:
        if not isinstance(item, dict) or not isinstance(item.get("id"), str) or item.get("active") is False:
            continue
        model_id = item["id"].removeprefix("models/")
        price = _price(item)
        # A negative price means it depends on where the request ends up.
        if not 0 < len(model_id) <= 200 or _NOT_FOR_WRITING.search(model_id) or (price or 0) < 0:
            continue
        details = item.get("architecture")
        inputs = details.get("input_modalities") if isinstance(details, dict) else None
        context = item.get("context_length") or item.get("context_window")
        models[model_id] = Model(
            id=model_id,
            name=_name(model_id),
            free=provider.is_free(model_id, price),
            images="image" in inputs if isinstance(inputs, list) else bool(_READS_IMAGES.search(model_id)),
            context=context if isinstance(context, int) else 0,
            price=price,
        )
    return rank(provider, list(models.values()))


def rank(provider: Provider, models: list[Model]) -> list[Model]:
    """Free first, then the families we trust, then the cheaper, the newer name and the larger one."""
    families = (*provider.preferred, *_FAMILIES)

    def score(model: Model) -> tuple[Any, ...]:
        family = next((i for i, item in enumerate(families) if re.search(item, model.id, re.I)), len(families))
        cost = 0 if model.free else (model.price if model.price is not None else 0)
        return (not model.free, family, bool(_DATED.search(model.id)), cost, -model.context)

    # Sorted by name from the highest first, so newer versions win when the score is equal.
    return sorted(sorted(models, key=lambda model: model.id, reverse=True), key=score)
