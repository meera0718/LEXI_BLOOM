"""Shared SQLAlchemy models exported for central Alembic metadata discovery."""

from BACKEND.app.core.database import Base
from BACKEND.app.models.appearance import UserAppearancePreference
from BACKEND.app.models.user import User

__all__ = ["Base", "User", "UserAppearancePreference"]
