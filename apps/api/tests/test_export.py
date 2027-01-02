import csv
import io

from httpx import AsyncClient

from tests.conftest import add_lead, publish_preview


async def read(client: AsyncClient, **params: str) -> list[dict[str, str]]:
    response = await client.get("/leads/export", params=params)
    assert response.status_code == 200, response.text
    assert response.headers["content-type"].startswith("text/csv")
    assert "attachment" in response.headers["content-disposition"]
    return list(csv.DictReader(io.StringIO(response.text.removeprefix("\ufeff"))))


async def test_the_call_list_has_what_a_call_needs(ada: AsyncClient, ben: AsyncClient) -> None:
    lead = await add_lead(
        ada,
        business_name="Rock, Ltd",
        sector="quarry",
        area="Abeokuta",
        website_status="dead",
        existing_url="rock.example",
    )
    url = (await publish_preview(ada, lead["id"]))["url"]
    await add_lead(ada, business_name="Plain Law", sector="law_firm", phone="08030000015")
    await add_lead(ada, business_name="No Phone", phone=None, email="hi@nophone.example")
    await add_lead(ben, business_name="Not Yours")

    rows = {row["Business"]: row for row in await read(ada)}
    assert set(rows) == {"Rock, Ltd", "Plain Law"}
    rock, law = rows["Rock, Ltd"], rows["Plain Law"]
    assert list(rock) == ["Business", "Sector", "Phone", "Website evidence", "Opener", "Sample URL"]
    assert rock["Sector"] == "Quarry and mining" and rock["Phone"] == "0803 000 0014" and rock["Sample URL"] == url
    assert rock["Website evidence"].startswith("rock.example does not load, checked ")
    assert "Ada" in rock["Opener"] and "did not open for me" in rock["Opener"]
    # Nobody has looked yet, so the opener may not say that there is no website.
    assert law["Website evidence"] == "Not checked yet" and "could not find" not in law["Opener"]
    assert law["Sample URL"] == "" and law["Opener"].endswith("?")

    assert [row["Business"] for row in await read(ada, sector="law_firm")] == ["Plain Law"]


async def test_openers_match_what_was_seen(ada: AsyncClient) -> None:
    for number, status in enumerate(("none", "parked", "live")):
        await add_lead(
            ada, business_name=status, phone=f"0803000002{number}", website_status=status, existing_url="x.example"
        )
    openers = {row["Business"]: row["Opener"] for row in await read(ada)}
    assert "could not find a website" in openers["none"]
    assert "placeholder page" in openers["parked"] and "did not open" not in openers["parked"]
    assert "could not find" not in openers["live"] and "did not open" not in openers["live"]


async def test_cells_cannot_become_formulas(ada: AsyncClient) -> None:
    await add_lead(ada, business_name='=HYPERLINK("http://x.example")')
    assert (await read(ada))[0]["Business"].startswith("'=")


async def test_landlines_from_a_search_are_listed(ada: AsyncClient) -> None:
    await add_lead(ada, phone=None, email="a@b.example", notes="Address: 1 Road\nLandline: +2342017740000")
    assert (await read(ada))[0]["Phone"] == "0201 774 0000"


async def test_export_needs_an_account(anonymous: AsyncClient) -> None:
    assert (await anonymous.get("/leads/export")).status_code == 401
