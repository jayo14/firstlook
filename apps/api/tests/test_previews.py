import asyncio
import io
import uuid

import pytest
from httpx import AsyncClient
from PIL import Image

from app.services.images import all_keys, original_key
from app.services.storage import get_storage
from tests.conftest import add_lead, photo_bytes, publish_preview


async def save(client: AsyncClient, preview: dict, **content: object):
    body = {
        "template_key": preview["template_key"],
        "version": preview["version"],
        "content": {**preview["content"], **content},
    }
    return await client.put(f"/leads/{preview['lead_id']}/preview", json=body)


async def upload(client: AsyncClient, lead_id: object, data: bytes):
    return await client.post(f"/leads/{lead_id}/photos", files={"file": ("photo.jpg", data, "image/jpeg")})


async def test_visitors_see_edits_only_after_publishing(ada: AsyncClient, anonymous: AsyncClient) -> None:
    lead = await add_lead(ada, notes="Private note")
    preview = (await ada.post(f"/leads/{lead['id']}/preview")).json()
    page = f"/public/previews/{preview['slug']}"
    assert preview["slug"] == "royal-hall-ikorodu"
    assert (await anonymous.get(page)).status_code == 404

    assert (await ada.post(f"/leads/{lead['id']}/preview/publish")).status_code == 200
    assert (await ada.get(f"/leads/{lead['id']}")).json()["status"] == "PREVIEW_READY"
    before = await anonymous.get(page)
    assert before.json()["is_concept"] is True
    assert "Private note" not in before.text and "ada@example.com" not in before.text

    saved = (await save(ada, preview, headline="A new headline")).json()
    assert saved["has_unpublished_changes"] is True
    assert (await anonymous.get(page)).json() == before.json()

    published = (await ada.post(f"/leads/{lead['id']}/preview/publish")).json()
    assert published["has_unpublished_changes"] is False
    assert (await anonymous.get(page)).json()["content"]["headline"] == "A new headline"

    await ada.post(f"/leads/{lead['id']}/preview/unpublish")
    assert (await anonymous.get(page)).status_code == 404


async def test_visitors_see_the_contact_details_of_the_business(ada: AsyncClient, anonymous: AsyncClient) -> None:
    lead = await add_lead(ada, email="hello@royalhall.example", instagram_handle="royalhall")
    preview = await publish_preview(ada, lead["id"])
    body = (await anonymous.get(f"/public/previews/{preview['slug']}")).json()
    assert (body["email"], body["instagram_handle"]) == ("hello@royalhall.example", "royalhall")

    plain = await publish_preview(ada, (await add_lead(ada, business_name="Plain Hall", phone="0803 000 0015"))["id"])
    body = (await anonymous.get(f"/public/previews/{plain['slug']}")).json()
    assert (body["email"], body["instagram_handle"]) == (None, None)


async def test_ai_lines_must_be_confirmed(ada: AsyncClient) -> None:
    lead = await add_lead(ada)
    preview = (await ada.post(f"/leads/{lead['id']}/preview")).json()
    saved = (await save(ada, preview, unreviewed=["headline"])).json()
    refused = await ada.post(f"/leads/{lead['id']}/preview/publish")
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "unreviewed"
    await save(ada, saved, unreviewed=[])
    assert (await ada.post(f"/leads/{lead['id']}/preview/publish")).status_code == 200


async def test_stale_edits_are_refused(ada: AsyncClient) -> None:
    preview = (await ada.post(f"/leads/{(await add_lead(ada))['id']}/preview")).json()
    codes = await asyncio.gather(save(ada, preview, headline="One"), save(ada, preview, headline="Two"))
    assert sorted(response.status_code for response in codes) == [200, 409]


@pytest.mark.parametrize(
    "url",
    [
        "javascript:alert(1)",
        "data:text/html,x",
        'https://www.google.com/"onload="x',
        "https://evil.example/maps",
        "https://google.com.evil.example/maps",
        "https://google.com@evil.example/maps",
        "http://www.google.com/maps",
    ],
)
async def test_unsafe_map_links_are_refused(ada: AsyncClient, url: str) -> None:
    preview = (await ada.post(f"/leads/{(await add_lead(ada))['id']}/preview")).json()
    assert (await save(ada, preview, map_url=url)).status_code == 422


@pytest.mark.parametrize(
    "url", ["https://maps.app.goo.gl/abc", "www.google.com.ng/maps/place/x", "https://maps.google.com/?q=1,2"]
)
async def test_map_links_are_accepted(ada: AsyncClient, url: str) -> None:
    preview = (await ada.post(f"/leads/{(await add_lead(ada))['id']}/preview")).json()
    assert (await save(ada, preview, map_url=url)).status_code == 200


async def test_same_name_in_two_accounts_gets_two_links(ada: AsyncClient, ben: AsyncClient) -> None:
    first = await publish_preview(ada, (await add_lead(ada))["id"])
    second = await publish_preview(ben, (await add_lead(ben))["id"])
    assert first["slug"] != second["slug"] and second["slug"].startswith("royal-hall-ikorodu-")


async def test_handover_needs_a_deposit_and_follows_the_status(ada: AsyncClient, anonymous: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    preview = await publish_preview(ada, lead_id)

    async def is_concept() -> bool:
        return (await anonymous.get(f"/public/previews/{preview['slug']}")).json()["is_concept"]

    assert (await ada.post(f"/leads/{lead_id}/preview/live")).status_code == 409
    await ada.patch(f"/leads/{lead_id}", json={"status": "DEPOSIT_PAID"})
    assert (await ada.post(f"/leads/{lead_id}/preview/live")).status_code == 200
    assert await is_concept() is False
    await ada.patch(f"/leads/{lead_id}", json={"status": "COMPLETED"})
    assert await is_concept() is False
    assert (await ada.post(f"/leads/{lead_id}/preview/unpublish")).status_code == 409

    await ada.patch(f"/leads/{lead_id}", json={"status": "REPLIED"})
    assert await is_concept() is True
    await ada.patch(f"/leads/{lead_id}", json={"status": "ARCHIVED"})
    assert (await anonymous.get(f"/public/previews/{preview['slug']}")).status_code == 404


async def test_photo_is_prepared_and_stripped(ada: AsyncClient, anonymous: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    original = photo_bytes()
    assert b"SECRET-LOCATION" in original
    photo_id = (await upload(ada, lead_id, original)).json()["id"]
    photo = (await ada.get(f"/leads/{lead_id}/photos")).json()[0]
    assert photo == {"id": photo_id, "status": "READY", "width": 2000, "height": 1200}

    media = await anonymous.get(f"/media/{photo_id}/640.webp")
    assert media.headers["content-type"] == "image/webp"
    assert b"SECRET-LOCATION" not in media.content
    assert Image.open(io.BytesIO(media.content)).size == (640, 384)
    assert get_storage().get(original_key(uuid.UUID(photo_id))) is None
    assert (await anonymous.get(f"/media/{photo_id}/9999.webp")).status_code == 422
    assert (await anonymous.get(f"/media/{uuid.uuid4()}/640.webp")).status_code == 404


async def test_removing_a_photo_clears_it_everywhere(ada: AsyncClient, anonymous: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    photo_id = (await upload(ada, lead_id, photo_bytes())).json()["id"]
    preview = await publish_preview(ada, lead_id)
    page = f"/public/previews/{preview['slug']}"
    assert [photo["id"] for photo in (await anonymous.get(page)).json()["photos"]] == [photo_id]

    assert (await ada.delete(f"/leads/{lead_id}/photos/{photo_id}")).status_code == 204
    assert (await anonymous.get(page)).json()["photos"] == []
    after = (await ada.get(f"/leads/{lead_id}/preview")).json()
    assert after["content"]["photo_ids"] == [] and after["has_unpublished_changes"] is False
    assert all(get_storage().get(key) is None for key in all_keys(uuid.UUID(photo_id)))


async def test_deleting_a_lead_removes_its_page_and_files(ada: AsyncClient, anonymous: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    photo_id = (await upload(ada, lead_id, photo_bytes())).json()["id"]
    preview = await publish_preview(ada, lead_id)
    assert (await ada.delete(f"/leads/{lead_id}")).status_code == 204
    assert (await anonymous.get(f"/public/previews/{preview['slug']}")).status_code == 404
    assert (await anonymous.get(f"/media/{photo_id}/640.webp")).status_code == 404


@pytest.mark.parametrize(
    "data", [b"", b"<svg onload=alert(1)>", b"\xff\xd8\xff not a jpeg", photo_bytes((40, 40), "GIF")]
)
async def test_files_that_are_not_photos_are_refused(ada: AsyncClient, data: bytes) -> None:
    assert (await upload(ada, (await add_lead(ada))["id"], data)).status_code == 422


async def test_damaged_photo_is_marked_failed(ada: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    assert (await upload(ada, lead_id, photo_bytes()[:3000])).status_code == 202
    assert (await ada.get(f"/leads/{lead_id}/photos")).json()[0]["status"] == "FAILED"


async def test_large_uploads_are_refused(ada: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    assert (await upload(ada, lead_id, b"0" * (4 * 1024 * 1024 + 1))).status_code == 413
    assert (await upload(ada, lead_id, b"0" * (6 * 1024 * 1024))).status_code == 413


async def test_photos_of_another_lead_cannot_be_used(ada: AsyncClient, ben: AsyncClient) -> None:
    ben_lead = (await add_lead(ben))["id"]
    photo_id = (await upload(ben, ben_lead, photo_bytes())).json()["id"]
    preview = (await ada.post(f"/leads/{(await add_lead(ada))['id']}/preview")).json()
    assert (await save(ada, preview, photo_ids=[photo_id])).status_code == 422
