"""finder outreach and payments

Revision ID: 0003
Revises: 0002
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

OWNER = "user_id = nullif(current_setting('app.user_id', true), '')::uuid"
TENANT_TABLES = ("lead_events", "preview_views", "payment_requests", "saved_searches")

NICHES = "('event_centre', 'car_property', 'salon_food', 'clinic_spa', 'hotel_shortlet')"
STATUSES = (
    "('FOUND', 'PREVIEW_READY', 'CONTACTED', 'PREVIEW_VIEWED', 'REPLIED', 'CALL_BOOKED', "
    "'PROPOSAL_SENT', 'DEPOSIT_PAID', 'COMPLETED', 'ARCHIVED')"
)
CURRENCIES = "('NGN', 'USD', 'GBP', 'EUR', 'GHS', 'KES', 'ZAR')"
CHANNELS = "('whatsapp', 'instagram', 'facebook', 'email')"
RENAMED = {"NEW": "FOUND", "DEMO_READY": "PREVIEW_READY", "PITCHED": "CONTACTED", "LIVE": "COMPLETED"}


def _replace_check(table: str, name: str, rule: str) -> None:
    op.execute(f"alter table {table} drop constraint if exists {name}")
    op.execute(f"alter table {table} add constraint {name} check ({rule})")


def upgrade() -> None:
    op.create_table(
        "area_queries",
        sa.Column("query", sa.Text(), nullable=False),
        sa.Column("area_ids", postgresql.ARRAY(sa.Uuid()), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("query"),
    )
    op.create_table(
        "areas",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("osm_key", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("label", sa.Text(), nullable=False),
        sa.Column("country", sa.Text(), nullable=False),
        sa.Column("west", sa.Double(), nullable=False),
        sa.Column("south", sa.Double(), nullable=False),
        sa.Column("east", sa.Double(), nullable=False),
        sa.Column("north", sa.Double(), nullable=False),
        sa.Column("status", sa.Text(), server_default="NEW", nullable=False),
        sa.Column("requested_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("loaded_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("status in ('NEW', 'LOADING', 'READY', 'FAILED')", name="areas_status_check"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("osm_key"),
    )
    op.create_table(
        "places",
        sa.Column("id", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("trades", postgresql.ARRAY(sa.Text()), nullable=False),
        sa.Column("lon", sa.Double(), nullable=False),
        sa.Column("lat", sa.Double(), nullable=False),
        sa.Column("address", sa.Text(), server_default="", nullable=False),
        sa.Column("phone", sa.Text(), nullable=True),
        sa.Column("is_mobile", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("email", sa.Text(), nullable=True),
        sa.Column("website", sa.Text(), nullable=True),
        sa.Column("facebook_url", sa.Text(), nullable=True),
        sa.Column("instagram_handle", sa.Text(), nullable=True),
        sa.Column("confidence", sa.Double(), nullable=False),
        sa.Column("site_state", sa.Text(), nullable=False),
        sa.Column("site_checked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("loaded_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "site_state in ('none', 'social', 'unchecked', 'broken', 'insecure', 'working')",
            name="places_site_state_check",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("places_position_idx", "places", ["lon", "lat"], unique=False)
    op.create_index("places_trades_idx", "places", ["trades"], unique=False, postgresql_using="gin")
    op.create_table(
        "saved_searches",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("area_id", sa.Uuid(), nullable=False),
        sa.Column("trade", sa.Text(), nullable=False),
        sa.Column("bucket", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["area_id"], ["areas.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "area_id", "trade", "bucket", name="saved_searches_key"),
    )
    op.create_table(
        "lead_events",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("lead_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column(
            "detail", postgresql.JSONB(astext_type=sa.Text()), server_default=sa.text("'{}'::jsonb"), nullable=False
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "kind in ('added', 'preview_published', 'preview_viewed', 'contacted', 'followed_up', 'status_changed', 'payment_sent', 'deposit_paid', 'paid_in_full', 'handed_over')",
            name="lead_events_kind_check",
        ),
        sa.ForeignKeyConstraint(
            ["lead_id", "user_id"], ["leads.id", "leads.user_id"], name="lead_events_lead_fkey", ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("lead_events_lead_idx", "lead_events", ["lead_id", "created_at"], unique=False)
    op.create_index("lead_events_user_idx", "lead_events", ["user_id", "created_at"], unique=False)
    op.create_table(
        "payment_requests",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("lead_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("client_name", sa.Text(), nullable=False),
        sa.Column("scope", sa.Text(), nullable=False),
        sa.Column("currency", sa.Text(), nullable=False),
        sa.Column("total", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("deposit_percent", sa.Integer(), nullable=False),
        sa.Column("status", sa.Text(), server_default="DRAFT", nullable=False),
        sa.Column("payment_details", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("deposit_paid_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "currency in ('NGN', 'USD', 'GBP', 'EUR', 'GHS', 'KES', 'ZAR')", name="payment_requests_currency_check"
        ),
        sa.CheckConstraint(
            "status in ('DRAFT', 'SENT', 'DEPOSIT_PAID', 'PAID_IN_FULL')", name="payment_requests_status_check"
        ),
        sa.CheckConstraint("deposit_percent between 1 and 100", name="payment_requests_deposit_check"),
        sa.CheckConstraint("total > 0", name="payment_requests_total_check"),
        sa.ForeignKeyConstraint(
            ["lead_id", "user_id"], ["leads.id", "leads.user_id"], name="payment_requests_lead_fkey", ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "number", name="payment_requests_user_number_key"),
    )
    op.create_index("payment_requests_lead_idx", "payment_requests", ["lead_id"], unique=False)
    op.create_table(
        "preview_views",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("lead_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("seconds", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("opened_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["lead_id", "user_id"], ["leads.id", "leads.user_id"], name="preview_views_lead_fkey", ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("lead_id", "id"),
    )
    op.create_index("preview_views_lead_idx", "preview_views", ["lead_id", "opened_at"], unique=False)
    op.add_column("leads", sa.Column("email", sa.Text(), nullable=True))
    op.add_column("leads", sa.Column("facebook_url", sa.Text(), nullable=True))
    op.add_column("leads", sa.Column("opportunity", sa.Text(), server_default="no_website", nullable=False))
    op.add_column("leads", sa.Column("source", sa.Text(), server_default="manual", nullable=False))
    op.add_column("leads", sa.Column("place_id", sa.Text(), nullable=True))
    op.add_column("leads", sa.Column("deal_value", sa.Numeric(precision=14, scale=2), nullable=True))
    op.add_column("leads", sa.Column("currency", sa.Text(), server_default="NGN", nullable=False))
    op.add_column("leads", sa.Column("handover_notes", sa.Text(), server_default="", nullable=False))
    op.add_column("leads", sa.Column("follow_up_step", sa.Integer(), server_default=sa.text("0"), nullable=False))
    op.add_column("leads", sa.Column("follow_up_at", sa.DateTime(timezone=True), nullable=True))
    op.alter_column("leads", "phone", existing_type=sa.TEXT(), nullable=True)
    op.create_index("leads_user_follow_up_idx", "leads", ["user_id", "follow_up_at"], unique=False)
    op.create_unique_constraint("leads_user_place_key", "leads", ["user_id", "place_id"])
    op.add_column("pitches", sa.Column("channel", sa.Text(), server_default="whatsapp", nullable=False))
    op.add_column("pitches", sa.Column("previous_step", sa.Integer(), server_default=sa.text("0"), nullable=False))
    op.add_column("pitches", sa.Column("previous_follow_up_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("users", sa.Column("profile_kind", sa.Text(), server_default="solo", nullable=False))
    op.add_column("users", sa.Column("brand_name", sa.Text(), server_default="", nullable=False))
    op.add_column("users", sa.Column("contact_email", sa.Text(), nullable=True))
    op.add_column("users", sa.Column("country", sa.Text(), server_default="NG", nullable=False))
    op.add_column("users", sa.Column("currency", sa.Text(), server_default="NGN", nullable=False))
    op.add_column("users", sa.Column("channel", sa.Text(), server_default="whatsapp", nullable=False))
    op.add_column(
        "users",
        sa.Column("trades", postgresql.ARRAY(sa.Text()), server_default=sa.text("'{}'::text[]"), nullable=False),
    )
    op.add_column("users", sa.Column("logo_id", sa.Uuid(), nullable=True))
    op.add_column(
        "users",
        sa.Column(
            "payment_details",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
    )
    op.add_column("users", sa.Column("next_payment_number", sa.Integer(), server_default=sa.text("1"), nullable=False))
    op.add_column("users", sa.Column("onboarded_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column(
        "users",
        sa.Column("notices_seen_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )

    # The rows of every account are renamed here, so row-level security steps aside for this transaction.
    for table in ("leads", "pitches"):
        op.execute(f"alter table {table} no force row level security")
    op.execute("alter table leads drop constraint leads_status_check")
    for old, new in RENAMED.items():
        op.execute(f"update leads set status = '{new}' where status = '{old}'")
        op.execute(f"update pitches set previous_status = '{new}' where previous_status = '{old}'")
    op.execute(
        "update leads set follow_up_step = 1, follow_up_at = last_pitched_at + interval '3 days' "
        "where status = 'CONTACTED' and last_pitched_at is not null"
    )
    for table in ("leads", "pitches"):
        op.execute(f"alter table {table} force row level security")
    op.execute("alter table leads alter column status set default 'FOUND'")
    op.execute("update users set onboarded_at = now() where display_name <> ''")

    _replace_check("leads", "leads_status_check", f"status in {STATUSES}")
    _replace_check("leads", "leads_niche_check", f"niche in {NICHES}")
    _replace_check("leads", "leads_opportunity_check", "opportunity in ('no_website', 'broken_website', 'few_reviews')")
    _replace_check("leads", "leads_source_check", "source in ('manual', 'csv', 'finder')")
    _replace_check("leads", "leads_currency_check", f"currency in {CURRENCIES}")
    _replace_check("leads", "leads_deal_value_check", "deal_value is null or deal_value >= 0")
    _replace_check("previews", "previews_template_check", f"template_key in {NICHES}")
    _replace_check("pitches", "pitches_channel_check", f"channel in {CHANNELS}")
    _replace_check("users", "users_profile_kind_check", "profile_kind in ('solo', 'agency', 'side')")
    _replace_check("users", "users_currency_check", f"currency in {CURRENCIES}")
    _replace_check("users", "users_channel_check", f"channel in {CHANNELS}")

    for table in TENANT_TABLES:
        op.execute(f"alter table {table} enable row level security")
        op.execute(f"alter table {table} force row level security")
        op.execute(f"create policy {table}_owner on {table} using ({OWNER}) with check ({OWNER})")


def downgrade() -> None:
    raise NotImplementedError("This release cannot be undone in place. Restore a backup instead.")
