"""first messages without a preview, and calls

Revision ID: 0009
Revises: 0008
"""

from alembic import op

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None

EVENTS = (
    "'added', 'preview_published', 'preview_viewed', 'contacted', 'followed_up', 'status_changed', 'payment_sent', "
    "'deposit_paid', 'paid_in_full', 'handed_over'"
)


def _replace_check(table: str, name: str, rule: str) -> None:
    op.execute(f"alter table {table} drop constraint if exists {name}")
    op.execute(f"alter table {table} add constraint {name} check ({rule})")


def upgrade() -> None:
    _replace_check("pitches", "pitches_kind_check", "kind in ('opener', 'first', 'follow_up')")
    _replace_check("lead_events", "lead_events_kind_check", f"kind in ({EVENTS}, 'called')")


def downgrade() -> None:
    op.execute("delete from pitches where kind = 'opener'")
    op.execute("delete from lead_events where kind = 'called'")
    _replace_check("pitches", "pitches_kind_check", "kind in ('first', 'follow_up')")
    _replace_check("lead_events", "lead_events_kind_check", f"kind in ({EVENTS})")
