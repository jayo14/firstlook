"""keep the website check of each lead

Revision ID: 0008
Revises: 0007
"""

import sqlalchemy as sa
from alembic import op

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("leads", sa.Column("found_website", sa.Text(), nullable=True))
    op.add_column("leads", sa.Column("site_checked_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("leads", "site_checked_at")
    op.drop_column("leads", "found_website")
