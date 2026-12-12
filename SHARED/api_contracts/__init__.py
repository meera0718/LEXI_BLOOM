"""Shared API response and pagination contract schemas."""

from typing import Generic, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")


class PaginationMeta(BaseModel):
    page: int = Field(..., ge=1)
    page_size: int = Field(..., ge=1, le=100)
    total_items: int = Field(..., ge=0)
    total_pages: int = Field(..., ge=0)


class PaginatedResponse(BaseModel, Generic[T]):
    items: list[T]
    pagination: PaginationMeta


class FeatureHealthReport(BaseModel):
    name: str
    status: str
    details: dict[str, str | bool | int] = Field(default_factory=dict)


__all__ = ["FeatureHealthReport", "PaginatedResponse", "PaginationMeta"]
