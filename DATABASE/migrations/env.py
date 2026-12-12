"""Authoritative Alembic migration environment for LEXI BLOOM."""

from logging.config import fileConfig
import os

from alembic import context
from sqlalchemy import engine_from_config, pool

from BACKEND.app.core.config import get_settings
from BACKEND.app.core.database import Base

# Import all authoritative SQLAlchemy model packages so Base.metadata discovers every table.
import BACKEND.app.models  # noqa: F401
import BLOOM_CONNECT.backend.models  # noqa: F401
import BLOOM_LENS.backend.models  # noqa: F401
import BLOOM_NOTES.backend.models  # noqa: F401
import BLOOM_QUIZ.backend.models  # noqa: F401
import BLOOM_READER.backend.models  # noqa: F401
import BLOOM_SIMPLIFY.backend.models  # noqa: F401
import BLOOM_VISUAL.backend.models  # noqa: F401
import BLOOM_VOICE.backend.models  # noqa: F401
import BLOOM_WORDS.backend.models  # noqa: F401

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def get_database_url() -> str:
    return (
        os.getenv("ALEMBIC_DATABASE_URL")
        or config.get_main_option("sqlalchemy.url")
        or get_settings().database_url
    )


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode to emit SQL DDL without a live DB connection."""
    url = get_database_url()
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode against the configured database engine."""
    section = config.get_section(config.config_ini_section, {})
    section["sqlalchemy.url"] = get_database_url()

    connectable = engine_from_config(
        section,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
