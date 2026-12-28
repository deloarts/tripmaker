"""Valhalla, a routing engine an administrator hosts themselves."""

import httpx

from src.trips.adapters.outbound.external.map_http import RejectedRequestError
from src.trips.adapters.outbound.external.map_http import fetch_json
from src.trips.adapters.outbound.external.map_http import reading_answer
from src.trips.domain.exceptions import MapServiceError
from src.trips.domain.exceptions import NoRouteError
from src.trips.domain.services.geo import Point
from src.trips.domain.value_objects.enums import LegMode
from src.trips.ports.outbound.map_services import Route

_COSTINGS = {LegMode.DRIVE: "auto", LegMode.BIKE: "bicycle", LegMode.WALK: "pedestrian"}


# No road near a point, points in unconnected regions, a point out of reach
# and no path at all. Any other refusal is about the request or the server.
_NO_ROUTE = frozenset({170, 171, 441, 442})


class Valhalla:
    def __init__(self, *, base_url: str, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self._base = base_url.rstrip("/")
        self._transport = transport

    async def route(self, points: list[Point], mode: LegMode) -> Route:
        try:
            body = await fetch_json(
                "POST",
                f"{self._base}/route",
                json={
                    "locations": [{"lon": lon, "lat": lat} for lon, lat in points],
                    "costing": _COSTINGS[mode],
                    "units": "kilometers",
                    "directions_type": "none",
                },
                transport=self._transport,
            )
        except RejectedRequestError as exc:
            code = exc.body.get("error_code") if isinstance(exc.body, dict) else None
            if code in _NO_ROUTE:
                raise NoRouteError("There is no way between these points.") from exc
            raise MapServiceError("The map service did not accept the route.") from exc
        with reading_answer():
            trip = body["trip"]
            geometry: list[list[float]] = []
            for leg in trip["legs"]:
                line = decode_polyline(leg["shape"])
                # The end of one leg is the start of the next.
                geometry.extend(line[1:] if geometry else line)
            return Route(
                distance_m=round(trip["summary"]["length"] * 1000),
                duration_s=round(trip["summary"]["time"]),
                geometry=geometry,
            )


def decode_polyline(text: str, precision: int = 6) -> list[list[float]]:
    """Google's encoded polyline with Valhalla's six decimals, as longitude
    and latitude pairs."""
    factor = 10**precision
    values: list[int] = []
    current = shift = 0
    for char in text:
        chunk = ord(char) - 63
        current |= (chunk & 0x1F) << shift
        shift += 5
        if chunk < 0x20:
            values.append(~(current >> 1) if current & 1 else current >> 1)
            current = shift = 0
    lat = lon = 0
    points: list[list[float]] = []
    for d_lat, d_lon in zip(values[::2], values[1::2], strict=True):
        lat += d_lat
        lon += d_lon
        points.append([lon / factor, lat / factor])
    return points
