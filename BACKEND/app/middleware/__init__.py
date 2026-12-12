"""Shared HTTP middleware and error handlers."""

from BACKEND.app.middleware.correlation import CorrelationIdMiddleware
from BACKEND.app.middleware.error_handler import register_exception_handlers
from BACKEND.app.middleware.rate_limit import (
    SlidingWindowRateLimiter,
    rate_limit_by_ip,
    upload_rate_limiter,
)

__all__ = [
    "CorrelationIdMiddleware",
    "SlidingWindowRateLimiter",
    "rate_limit_by_ip",
    "register_exception_handlers",
    "upload_rate_limiter",
]
