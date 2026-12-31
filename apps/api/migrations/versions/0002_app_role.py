"""role without superuser rights for hosts that give out a superuser login

Revision ID: 0002
Revises: 0001
"""

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

# Keep in step with APP_ROLE in app/core/db.py.
ROLE = "firstlook_app"


def upgrade() -> None:
    op.execute(
        f"""
        do $$
        begin
            if not (select rolsuper or rolbypassrls from pg_roles where rolname = current_user) then
                return;  -- Row-level security already applies to this login.
            end if;
            if not exists (select from pg_roles where rolname = '{ROLE}') then
                create role {ROLE} nologin nosuperuser nobypassrls nocreatedb nocreaterole;
            end if;
            execute format('grant {ROLE} to %I', current_user);
            grant usage on schema public to {ROLE};
            grant select, insert, update, delete on all tables in schema public to {ROLE};
            alter default privileges in schema public grant select, insert, update, delete on tables to {ROLE};
            revoke all on alembic_version from {ROLE};
        end
        $$
        """  # noqa: S608
    )


def downgrade() -> None:
    op.execute(
        f"""
        do $$
        begin
            if exists (select from pg_roles where rolname = '{ROLE}') then
                drop owned by {ROLE};
            end if;
        end
        $$
        """
    )
