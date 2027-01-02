import re
import uuid
from typing import Any

import pytest
from httpx import AsyncClient

from app.models import Lead, Sector
from app.schemas import PreviewContent
from app.services.ai.writing import CLAIMS
from app.services.previews import starter_content
from app.services.sectors import SECTORS
from tests.conftest import add_lead, publish_preview


def lead_in(sector: Sector, **changes: Any) -> Lead:
    values = {"business_name": "Ade and Sons", "area": "Ikeja", "niche": SECTORS[sector].niche.value, **changes}
    return Lead(sector=sector.value, **values)


@pytest.mark.parametrize("sector", list(Sector))
def test_starter_pages_invent_nothing(sector: Sector) -> None:
    content = starter_content(lead_in(sector))
    assert content.sector is sector and "Ikeja" in content.headline and "Ade and Sons" in content.about
    assert content.whatsapp_message.startswith("Hello Ade and Sons. ")
    words = " ".join([content.headline, content.subheadline, content.about, content.whatsapp_message])
    assert not CLAIMS.search(words) and not re.search(r"\d", words)
    # What the business did not say itself is either marked as an example or left out.
    assert content.services and all(service.is_sample for service in content.services)
    assert not (content.testimonials or content.certifications or content.team or content.coverage or content.items)
    assert content.audit is None and content.hours == "" and content.address == ""


@pytest.mark.parametrize("sector", list(Sector))
def test_starter_pages_fit_long_names(sector: Sector) -> None:
    lead = lead_in(sector, business_name="N" * 80, area="A" * 60)
    PreviewContent.model_validate(starter_content(lead, "R" * 160).model_dump(mode="json"))


def test_a_listed_address_gets_a_map() -> None:
    content = starter_content(lead_in(Sector.CLINIC), "1 Allen Avenue, Ikeja")
    assert content.address == "1 Allen Avenue, Ikeja"
    assert content.map_url and "1+Allen+Avenue" in content.map_url


FULL: dict[str, Any] = {
    "services": [{"name": "Granite", "detail": "All sizes"}],
    "items": [{"name": "Lekki site"}],
    "certifications": [{"name": "Quarry lease", "number": "QL 1"}],
    "team": [{"name": "Ade", "role": "Site manager"}],
    "coverage": ["Lagos", "Ogun"],
    "testimonials": [{"quote": "They came on time.", "author": "Bola", "source": "Google review"}],
    "action": "quote",
    "whatsapp_message": "Hello, I need granite.",
    "address": "1 Quarry Road",
    "hours": "Monday to Friday, 8am to 5pm",
    "map_url": "https://maps.app.goo.gl/abc",
}


async def save(client: AsyncClient, preview: dict[str, Any], **content: Any) -> Any:
    body = {"template_key": "travel", "version": preview["version"], "content": {**preview["content"], **content}}
    return await client.put(f"/leads/{preview['lead_id']}/preview", json=body)


async def test_visitors_get_every_sector_field(ada: AsyncClient, anonymous: AsyncClient) -> None:
    lead = await add_lead(ada, sector="quarry", website_status="parked")
    preview = (await ada.post(f"/leads/{lead['id']}/preview")).json()
    assert preview["content"]["sector"] == "quarry"
    saved = (await save(ada, preview, **FULL)).json()
    assert saved["template_key"] == "contractor"
    await publish_preview(ada, lead["id"])
    page = (await anonymous.get(f"/public/previews/{preview['slug']}")).json()
    assert page["is_concept"] is True and page["website_status"] == "parked" and page["phone"] == "2348030000014"
    for name, value in FULL.items():
        if name not in {"services", "items"}:
            assert page["content"][name] == value
    assert page["content"]["services"] == [{"name": "Granite", "detail": "All sizes", "is_sample": False}]


@pytest.mark.parametrize(
    "content",
    [
        {"testimonials": [{"quote": "Great"}]},
        {"testimonials": [{"quote": "Great", "author": "Bola", "source": " "}]},
        {"testimonials": [{"quote": "Great", "author": "", "source": "Google"}]},
        {"testimonials": [{"quote": "Great", "author": "Bola", "source": "Google", "stars": 5}]},
        {"action": "buy"},
        {"sector": "bakery"},
        {"services": [{"name": ""}]},
        {"coverage": ["x"] * 13},
        {"whatsapp_message": "x" * 301},
    ],
)
async def test_incomplete_sector_details_are_refused(ada: AsyncClient, content: dict[str, Any]) -> None:
    preview = (await ada.post(f"/leads/{(await add_lead(ada, sector='clinic'))['id']}/preview")).json()
    assert (await save(ada, preview, **content)).status_code == 422


async def test_pages_from_before_sectors_still_open(ada: AsyncClient) -> None:
    old = {"headline": "Plan your next event", "photo_ids": [str(uuid.uuid4())]}
    content = PreviewContent.model_validate(old)
    assert content.sector is None and content.services == [] and content.action is None
