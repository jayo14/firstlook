"""kinds of business that can pay for a website, and google ratings

Revision ID: 0010
Revises: 0009
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0010"
down_revision = "0009"
branch_labels = None
depends_on = None

OLD = "'event_centre', 'car_property', 'salon_food', 'clinic_spa', 'hotel_shortlet'"
NEW = "'school', 'professional', 'contractor', 'furniture', 'logistics', 'travel'"
REMOVED = ("salons", "restaurants", "spas")


def _check_niches(values: str) -> None:
    for table, name, column in (
        ("leads", "leads_niche_check", "niche"),
        ("previews", "previews_template_check", "template_key"),
    ):
        op.execute(f"alter table {table} drop constraint if exists {name}")
        op.execute(f"alter table {table} add constraint {name} check ({column} in ({values}))")


def upgrade() -> None:
    for table in ("leads", "places"):
        op.add_column(table, sa.Column("rating", sa.Numeric(2, 1), nullable=True))
        op.add_column(table, sa.Column("reviews", sa.Integer(), nullable=True))
        op.add_column(table, sa.Column("rated_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("leads", sa.Column("nearby", JSONB(), server_default=sa.text("'[]'::jsonb"), nullable=False))
    op.create_table(
        "top_places",
        sa.Column("query", sa.Text(), primary_key=True),
        sa.Column("places", JSONB(), nullable=False),
        sa.Column("checked_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    _check_niches(f"{OLD}, {NEW}")

    # Leads and previews of the removed kinds stay. Only searching for more of them ends.
    op.execute("alter table saved_searches no force row level security")
    for trade in REMOVED:
        op.execute(f"delete from saved_searches where trade = '{trade}'")
        op.execute(f"update users set trades = array_remove(trades, '{trade}') where '{trade}' = any(trades)")
        op.execute(f"update places set trades = array_remove(trades, '{trade}') where trades @> array['{trade}']")
    op.execute("alter table saved_searches force row level security")
    # These rows are a copy of open data, and no search can show them any more.
    op.execute("delete from places where trades = '{}'")
    # An area without a load time is read again the next time someone opens it, now with the new kinds.
    op.execute("update areas set loaded_at = null")


def downgrade() -> None:
    for table, column in (("leads", "niche"), ("previews", "template_key")):
        op.execute(f"alter table {table} no force row level security")
        op.execute(f"update {table} set {column} = 'car_property' where {column} in ({NEW})")
        op.execute(f"alter table {table} force row level security")
    _check_niches(OLD)
    op.drop_table("top_places")
    op.drop_column("leads", "nearby")
    for table in ("leads", "places"):
        for column in ("rating", "reviews", "rated_at"):
            op.drop_column(table, column)
