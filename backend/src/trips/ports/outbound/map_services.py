"""
The outside services that find places and compute routes. Only the backend
calls them, so keys stay secret and one place caches and counts the
requests. An adapter raises MapServiceError when the service fails and
NoRouteError when there is no way.
"""

from dataclasses import dataclass
from typing import Protocol

from src.platform.domain.entities.settings import MapServiceSettings
from src.trips.domain.services.geo import Point
from src.trips.domain.value_objects.enums import LegMode
from src.trips.domain.value_objects.enums import PlaceCategory


@dataclass(frozen=True)
class FoundPlace:
    name: str
    lat: float
    lon: float
    address: str = ""
    country_code: str = ""
    provider: str = ""
    provider_id: str = ""
    # The PlaceCategory of a place found near a stop, else empty.
    category: str = ""
    website: str = ""
    phone: str = ""


@dataclass(frozen=True)
class Route:
    distance_m: int
    duration_s: int
    # Longitude and latitude pairs.
    geometry: list[list[float]]
    # The service that computed it, as the settings name it.
    provider: str = ""


class IGeocoder(Protocol):
    async def search(
        self, text: str, *, limit: int, language: str, near: Point | None
    ) -> list[FoundPlace]:
        """Places whose name or address matches, for typing ahead. `near`
        only ranks, it does not filter."""
        ...

    async def reverse(self, point: Point, *, language: str) -> FoundPlace | None: ...


class IRouter(Protocol):
    async def route(self, points: list[Point], mode: LegMode) -> Route: ...


class IPlaceFinder(Protocol):
    async def near(
        self, line: list[Point], *, radius_m: int, categories: list[PlaceCategory], limit: int
    ) -> list[FoundPlace]:
        """Places around a single point, or along a line of several."""
        ...


class IMapServiceFactory(Protocol):
    """Builds the services the settings name, None for "none"."""

    def geocoder(self, settings: MapServiceSettings) -> IGeocoder | None: ...
    def router(self, settings: MapServiceSettings) -> IRouter | None: ...
    def place_finder(self, settings: MapServiceSettings) -> IPlaceFinder | None: ...


class ITimeZoneLookup(Protocol):
    def zone_at(self, lat: float, lon: float) -> str:
        """The IANA zone at the point, empty when there is none."""
        ...
