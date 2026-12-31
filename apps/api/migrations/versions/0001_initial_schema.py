"""initial schema

Revision ID: 0001
Revises:
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

TENANT_TABLES = ("leads", "photos", "previews", "pitches")
OWNER = "user_id = nullif(current_setting('app.user_id', true), '')::uuid"


def upgrade() -> None:
    op.create_table(
        "login_tokens",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("email", sa.Text(), nullable=False),
        sa.Column("token_hash", sa.LargeBinary(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("token_hash"),
    )
    op.create_index("login_tokens_email_idx", "login_tokens", ["email"], unique=False)
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("email", sa.Text(), nullable=False),
        sa.Column("display_name", sa.Text(), server_default="", nullable=False),
        sa.Column("whatsapp_number", sa.Text(), nullable=True),
        sa.Column("pitch_template", sa.Text(), nullable=True),
        sa.Column("license_tier", sa.Text(), server_default="free", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("license_tier in ('free', 'local_ltd', 'global_ltd')", name="users_license_tier_check"),
        sa.CheckConstraint("email = lower(email)", name="users_email_lower_check"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("email"),
    )
    op.create_table(
        "leads",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("business_name", sa.Text(), nullable=False),
        sa.Column("niche", sa.Text(), nullable=False),
        sa.Column("area", sa.Text(), nullable=False),
        sa.Column("phone", sa.Text(), nullable=False),
        sa.Column("instagram_handle", sa.Text(), nullable=True),
        sa.Column("existing_url", sa.Text(), nullable=True),
        sa.Column("status", sa.Text(), server_default="NEW", nullable=False),
        sa.Column(
            "verification_checks",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column("notes", sa.Text(), server_default="", nullable=False),
        sa.Column("call_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_pitched_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("niche in ('event_centre', 'car_property', 'salon_food')", name="leads_niche_check"),
        sa.CheckConstraint(
            "status in ('NEW', 'DEMO_READY', 'PITCHED', 'REPLIED', 'CALL_BOOKED', 'DEPOSIT_PAID', 'LIVE', 'ARCHIVED')",
            name="leads_status_check",
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("id", "user_id", name="leads_id_user_key"),
        sa.UniqueConstraint("user_id", "phone", name="leads_user_phone_key"),
    )
    op.create_index("leads_user_created_idx", "leads", ["user_id", "created_at"], unique=False)
    op.create_index("leads_user_status_idx", "leads", ["user_id", "status"], unique=False)
    op.create_table(
        "sessions",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("token_hash", sa.LargeBinary(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("token_hash"),
    )
    op.create_index("sessions_user_idx", "sessions", ["user_id"], unique=False)
    op.create_table(
        "photos",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("lead_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("status", sa.Text(), server_default="PROCESSING", nullable=False),
        sa.Column("width", sa.Integer(), nullable=True),
        sa.Column("height", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("status in ('PROCESSING', 'READY', 'FAILED')", name="photos_status_check"),
        sa.ForeignKeyConstraint(
            ["lead_id", "user_id"], ["leads.id", "leads.user_id"], name="photos_lead_fkey", ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("photos_lead_idx", "photos", ["lead_id", "created_at"], unique=False)
    op.create_table(
        "pitches",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("lead_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("previous_status", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("kind in ('first', 'follow_up')", name="pitches_kind_check"),
        sa.ForeignKeyConstraint(
            ["lead_id", "user_id"], ["leads.id", "leads.user_id"], name="pitches_lead_fkey", ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("pitches_lead_idx", "pitches", ["lead_id", "created_at"], unique=False)
    op.create_table(
        "previews",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("lead_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("slug", sa.Text(), nullable=False),
        sa.Column("template_key", sa.Text(), nullable=False),
        sa.Column("content", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("published_content", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("is_concept", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("is_published", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("version", sa.Integer(), server_default=sa.text("1"), nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "template_key in ('event_centre', 'car_property', 'salon_food')", name="previews_template_check"
        ),
        sa.CheckConstraint("not is_published or published_content is not null", name="previews_published_check"),
        sa.ForeignKeyConstraint(
            ["lead_id", "user_id"], ["leads.id", "leads.user_id"], name="previews_lead_fkey", ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("lead_id"),
        sa.UniqueConstraint("slug"),
    )
    op.create_index("previews_user_idx", "previews", ["user_id"], unique=False)

    # The app connects as the table owner, so row-level security has to be forced.
    # users, sessions and login_tokens are read before anyone is signed in. They
    # have no tenant policy and are reached only through app/services/auth.py.
    for table in TENANT_TABLES:
        op.execute(f"alter table {table} enable row level security")
        op.execute(f"alter table {table} force row level security")
        op.execute(f"create policy {table}_owner on {table} using ({OWNER}) with check ({OWNER})")
    op.execute(
        "create policy previews_public_read on previews for select "
        "using (is_published and slug = nullif(current_setting('app.public_slug', true), ''))"
    )
    # Lets the scheduled cleanup find photos of any user, and only mark them as failed.
    op.execute(
        "create policy photos_cleanup_read on photos for select using (current_setting('app.job', true) = 'cleanup')"
    )
    op.execute(
        "create policy photos_cleanup_update on photos for update "
        "using (current_setting('app.job', true) = 'cleanup') with check (status = 'FAILED')"
    )


def downgrade() -> None:
    op.drop_index("previews_user_idx", table_name="previews")
    op.drop_table("previews")
    op.drop_index("pitches_lead_idx", table_name="pitches")
    op.drop_table("pitches")
    op.drop_index("photos_lead_idx", table_name="photos")
    op.drop_table("photos")
    op.drop_index("sessions_user_idx", table_name="sessions")
    op.drop_table("sessions")
    op.drop_index("leads_user_status_idx", table_name="leads")
    op.drop_index("leads_user_created_idx", table_name="leads")
    op.drop_table("leads")
    op.drop_table("users")
    op.drop_index("login_tokens_email_idx", table_name="login_tokens")
    op.drop_table("login_tokens")
