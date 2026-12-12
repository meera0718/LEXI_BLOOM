"""Queue abstraction for asynchronous extraction jobs."""

from abc import ABC, abstractmethod
from collections.abc import Callable
from uuid import UUID

from fastapi import BackgroundTasks


class ExtractionJobDispatcher(ABC):
    """
    Queue-agnostic interface for scheduling background extraction jobs.

    Allows swapping FastAPI BackgroundTasks (single-instance development) for
    Redis-backed worker queues (RQ / Celery / ARQ) without altering services.
    """

    @abstractmethod
    def dispatch(
        self,
        job_id: UUID,
        runner: Callable[..., None],
        *,
        ocr_language: str | None = None,
    ) -> None:
        """Schedule job execution asynchronously."""


class FastAPIBackgroundDispatcher(ExtractionJobDispatcher):
    """Dispatches extraction jobs into FastAPI's non-blocking BackgroundTasks."""

    def __init__(self, background_tasks: BackgroundTasks) -> None:
        self._background_tasks = background_tasks

    def dispatch(
        self,
        job_id: UUID,
        runner: Callable[..., None],
        *,
        ocr_language: str | None = None,
    ) -> None:
        self._background_tasks.add_task(runner, job_id, ocr_language=ocr_language)


__all__ = ["ExtractionJobDispatcher", "FastAPIBackgroundDispatcher"]
