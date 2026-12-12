"""Central health registry shared across BACKEND and all BLOOM_* features."""

from collections.abc import Callable

from SHARED.api_contracts import FeatureHealthReport

HealthCheckFn = Callable[[], FeatureHealthReport]


class HealthRegistry:
    """Allows feature modules to register health probes with the central /health endpoint."""

    def __init__(self) -> None:
        self._probes: dict[str, HealthCheckFn] = {}

    def register(self, name: str, probe: HealthCheckFn) -> None:
        self._probes[name] = probe

    def run_all(self) -> dict[str, FeatureHealthReport]:
        results: dict[str, FeatureHealthReport] = {}
        for name, probe in self._probes.items():
            try:
                results[name] = probe()
            except Exception as exc:
                results[name] = FeatureHealthReport(
                    name=name,
                    status="degraded",
                    details={"error": type(exc).__name__},
                )
        return results


health_registry = HealthRegistry()

__all__ = ["HealthCheckFn", "HealthRegistry", "health_registry"]
