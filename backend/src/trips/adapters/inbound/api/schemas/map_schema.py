"""Map types and the answers of the map services."""

from typing import Literal
from uuid import UUID

from pydantic import Field

from src.platform.adapters.inbound.api.schemas.base import RequestSchema
from src.platform.adapters.inbound.api.schemas.base import ResponseSchema
from src.trips.domain.value_objects.enums import LegMode
from src.trips.domain.value_objects.enums import MapSourceKind
from src.trips.domain.value_objects.enums import MapSourceRole


class MapSourceResponse(ResponseSchema):
    """A map type as the browser draws it, with the key filled in."""

    id: UUID
    name: str
    kind: MapSourceKind
    role: MapSourceRole
    url: str
    url_dark: str
    attribution: str
    max_zoom: int
    tile_size: int
    allows_offline: bool


class MapSourceAdminResponse(MapSourceResponse):
    """The map type as it is edited, with `{key}` left in the addresses."""

    api_key: str
    enabled: bool


class MapSourceRequest(RequestSchema):
    name: str = Field(min_length=1, max_length=100)
    kind: MapSourceKind
    role: MapSourceRole = MapSourceRole.BASE
    url: str = Field(min_length=1, max_length=2048)
    url_dark: str = Field(default="", max_length=2048)
    attribution: str = Field(default="", max_length=1000)
    max_zoom: int = Field(default=19, ge=1, le=24)
    tile_size: int = Field(default=256, ge=128, le=1024)
    # Every browser sees it.
    api_key: str = Field(default="", max_length=500)
    allows_offline: bool = False
    enabled: bool = True


class MapSourceOrderRequest(RequestSchema):
    ids: list[UUID] = Field(max_length=1000)


class MapCapabilitiesResponse(ResponseSchema):
    """Which services are set up; the web app hides what is not."""

    search: bool
    routes: bool
    places: bool
    # Who computed the answers, as text with links. Every page that shows a
    # search result or a computed route names them.
    credit: str


class MapUsageResponse(ResponseSchema):
    """Requests that left the instance today (UTC)."""

    search: int
    routes: int
    places: int


class FoundPlaceResponse(ResponseSchema):
    name: str
    lat: float
    lon: float
    address: str
    country_code: str
    provider: str
    provider_id: str
    # The place category, empty for a search result.
    category: str
    website: str
    phone: str


class PointRequest(RequestSchema):
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)


class RouteRequest(RequestSchema):
    # In travelling order.
    points: list[PointRequest] = Field(min_length=2, max_length=25)
    mode: Literal[LegMode.DRIVE, LegMode.BIKE, LegMode.WALK] = LegMode.DRIVE


class RouteResponse(ResponseSchema):
    distance_m: int
    duration_s: int
    # Longitude and latitude pairs.
    geometry: list[list[float]]


class MapServiceTestResponse(ResponseSchema):
    """What each configured service answered to a small request: "ok", the
    message of its error, or null when it is not set up."""

    search: str | None
    routes: str | None
    places: str | None
