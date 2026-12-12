"""Lightweight sliding-window rate-limiting dependency for sensitive endpoints."""

from collections import defaultdict, deque
from threading import Lock
import time

from fastapi import Request

from SHARED.errors import RateLimitExceededError


class SlidingWindowRateLimiter:
    """Thread-safe per-key sliding-window rate limiter (development/single-instance)."""

    def __init__(self, *, max_requests: int = 30, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def check(self, key: str) -> None:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= self.max_requests:
                raise RateLimitExceededError()
            bucket.append(now)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


upload_rate_limiter = SlidingWindowRateLimiter(max_requests=20, window_seconds=60)


def rate_limit_by_ip(request: Request) -> None:
    client_host = request.client.host if request.client else "unknown"
    upload_rate_limiter.check(f"ip:{client_host}:{request.url.path}")


__all__ = ["SlidingWindowRateLimiter", "rate_limit_by_ip", "upload_rate_limiter"]
