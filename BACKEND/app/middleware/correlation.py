"""Request correlation ID middleware and structured HTTP request logging."""

import time
import uuid

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from BACKEND.app.core.logging import correlation_id_ctx, get_logger

_logger = get_logger("http")


class CorrelationIdMiddleware(BaseHTTPMiddleware):
    """Attaches a safe X-Correlation-ID header to every request and response."""

    async def dispatch(self, request: Request, call_next) -> Response:
        incoming_id = request.headers.get("X-Correlation-ID")
        correlation_id = (
            incoming_id[:64] if incoming_id and incoming_id.isascii() else str(uuid.uuid4())
        )
        token = correlation_id_ctx.set(correlation_id)
        start = time.perf_counter()
        try:
            response = await call_next(request)
            elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
            response.headers["X-Correlation-ID"] = correlation_id
            _logger.info(
                "request_completed",
                extra={
                    "extra_fields": {
                        "method": request.method,
                        "path": request.url.path,
                        "status_code": response.status_code,
                        "duration_ms": elapsed_ms,
                    }
                },
            )
            return response
        finally:
            correlation_id_ctx.reset(token)


__all__ = ["CorrelationIdMiddleware"]
