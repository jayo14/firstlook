"""sectors, the state of each lead's website, and how the last call went

Revision ID: 0011
Revises: 0010
"""

import sqlalchemy as sa
from alembic import op

revision = "0011"
down_revision = "0010"
branch_labels = None
depends_on = None

SECTORS = (
    "'construction', 'quarry', 'law_firm', 'real_estate', 'logistics', 'clinic', 'private_school', 'event_centre', "
    "'hotel_shortlet', 'auto', 'solar', 'manufacturing'"
)
SITE_STATES = "'none', 'social', 'unchecked', 'broken', 'insecure', 'working'"
# The kind a lead was found under says more than its type, which covers several sectors.
FROM_TRADE = {
    "clinics": ("clinic", "clinic_spa"),
    "schools": ("private_school", "school"),
    "real_estate": ("real_estate", "car_property"),
    "car_dealers": ("auto", "car_property"),
    "construction": ("construction", "contractor"),
    "solar": ("solar", "contractor"),
    "law_firms": ("law_firm", "professional"),
}
NEW_TRADES = ("quarries", "manufacturing")


def _check(table: str, name: str, rule: str) -> None:
    op.execute(f"alter table {table} drop constraint if exists {name}")
    op.execute(f"alter table {table} add constraint {name} check ({rule})")


def upgrade() -> None:
    op.add_column("leads", sa.Column("sector", sa.Text(), nullable=True))
    op.add_column("leads", sa.Column("website_status", sa.Text(), server_default="unsure", nullable=False))
    op.add_column("leads", sa.Column("call_outcome", sa.Text(), nullable=True))

    tables = ("leads", "lead_events")
    for table in tables:
        op.execute(f"alter table {table} no force row level security")
    op.execute("update leads set sector = niche where niche in ('logistics', 'event_centre', 'hotel_shortlet')")
    for trade, (sector, niche) in FROM_TRADE.items():
        op.execute(
            f"update leads set sector = '{sector}' from places where places.id = leads.place_id "
            f"and leads.sector is null and leads.niche = '{niche}' and places.trades @> array['{trade}']"
        )
    op.execute(
        """
        update leads set website_status = case
            when found_website is not null then 'live'
            when (verification_checks ->> 'no_site')::boolean and existing_url is null then 'none'
            when site_checked_at is null then 'unsure'
            when existing_url is null then 'none'
            else coalesce(
                (select case site_state when 'broken' then 'dead' when 'insecure' then 'live' end
                 from places where places.id = leads.place_id),
                'unsure')
            end
        """
    )
    op.execute(
        """
        update leads set call_outcome = (
            select detail ->> 'outcome' from lead_events
            where lead_events.lead_id = leads.id and kind = 'called' order by created_at desc limit 1)
        """
    )
    for table in tables:
        op.execute(f"alter table {table} force row level security")

    _check("leads", "leads_sector_check", f"sector in ({SECTORS})")
    _check("leads", "leads_website_status_check", "website_status in ('none', 'dead', 'parked', 'unsure', 'live')")
    _check(
        "leads",
        "leads_call_outcome_check",
        "call_outcome in ('no_answer', 'call_back', 'interested', 'not_interested')",
    )
    _check("places", "places_site_state_check", f"site_state in ({SITE_STATES}, 'parked')")
    # Every area is read again the next time someone opens it, now with quarries and factories.
    op.execute("update areas set loaded_at = null")


def downgrade() -> None:
    op.execute("update places set site_state = 'broken' where site_state = 'parked'")
    _check("places", "places_site_state_check", f"site_state in ({SITE_STATES})")
    op.execute("alter table saved_searches no force row level security")
    for trade in NEW_TRADES:
        op.execute(f"delete from saved_searches where trade = '{trade}'")
        op.execute(f"update users set trades = array_remove(trades, '{trade}') where '{trade}' = any(trades)")
        op.execute(f"update places set trades = array_remove(trades, '{trade}') where trades @> array['{trade}']")
    op.execute("alter table saved_searches force row level security")
    op.execute("delete from places where trades = '{}'")
    for column in ("call_outcome", "website_status", "sector"):
        op.drop_column("leads", column)
