"""read areas again, so old records get the stricter website rules

Revision ID: 0006
Revises: 0005
"""

from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # An area without a load time is read again the next time someone opens it.
    op.execute("update areas set loaded_at = null")


def downgrade() -> None:
    pass
