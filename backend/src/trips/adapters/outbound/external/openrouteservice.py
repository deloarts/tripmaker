"""
openrouteservice by HeiGIT: place search (Pelias), routes and places from
OpenStreetMap with one free key. The three services sit under different
paths of the same host. The key travels in the Authorization header, so it
never lands in a URL or a log.
"""

from typing import Any

import httpx

from src.trips.adapters.outbound.external.map_http import RejectedRequestError
from src.trips.adapters.outbound.external.map_http import fetch_json
from src.trips.adapters.outbound.external.map_http import reading_answer
from src.trips.domain.exceptions import MapServiceError
from src.trips.domain.exceptions import NoRouteError
from src.trips.domain.services.geo import Point
from src.trips.domain.value_objects.enums import LegMode
from src.trips.domain.value_objects.enums import PlaceCategory
from src.trips.ports.outbound.map_services import FoundPlace
from src.trips.ports.outbound.map_services import Route

PROVIDER = "openrouteservice"

_PROFILES = {
    LegMode.DRIVE: "driving-car",
    LegMode.BIKE: "cycling-regular",
    LegMode.WALK: "foot-hiking",
}

# The category ids of the openpoiservice.
_CATEGORIES: dict[PlaceCategory, tuple[int, ...]] = {
    PlaceCategory.HOTEL: (108,),
    PlaceCategory.MOTEL: (109,),
    PlaceCategory.HOSTEL: (107,),
    PlaceCategory.GUEST_HOUSE: (106,),
    PlaceCategory.APARTMENT: (102, 105),
    PlaceCategory.CAMPSITE: (103, 104),
    PlaceCategory.RESTAURANT: (566, 570),
    PlaceCategory.CAFE: (564,),
    PlaceCategory.GROCERIES: (518,),
    PlaceCategory.FUEL: (596,),
    PlaceCategory.CHARGING: (593,),
    PlaceCategory.PARKING: (601,),
    PlaceCategory.CAR_RENTAL: (589,),
    PlaceCategory.SIGHT: (622,),
    PlaceCategory.VIEWPOINT: (627,),
    PlaceCategory.MUSEUM: (134,),
    PlaceCategory.BEACH: (332,),
    PlaceCategory.ATM: (191,),
}
_CATEGORY_OF = {number: category for category, ids in _CATEGORIES.items() for number in ids}

# The hosted service searches at most this far around a point or line.
MAX_RADIUS_M = 2000
# Snapping a stop to the nearest road: a pin on a beach or a campsite may be
# further away than the default of 350 m.
_SNAP_RADIUS_M = 5000
# No route between the points, and no road near one of them. Any other
# refusal is about the request or the server.
_NO_ROUTE = frozenset({2009, 2010})


class OpenRouteService:
    def __init__(
        self, *, base_url: str, api_key: str, transport: httpx.AsyncBaseTransport | None = None
    ) -> None:
        self._base = base_url.rstrip("/")
        self._headers = {"Authorization": api_key}
        self._transport = transport

    async def _call(self, method: str, path: str, **kwargs: Any) -> Any:
        return await fetch_json(
            method,
            f"{self._base}{path}",
            headers=self._headers,
            transport=self._transport,
            **kwargs,
        )

    # -- IGeocoder ----------------------------------------------------

    async def search(
        self, text: str, *, limit: int, language: str, near: Point | None
    ) -> list[FoundPlace]:
        params: dict[str, Any] = {"text": text, "size": limit, "lang": language}
        if near is not None:
            params["focus.point.lon"], params["focus.point.lat"] = near
        body = await self._geocode("/pelias/v1/autocomplete", params)
        with reading_answer():
            return _pelias_places(body)

    async def reverse(self, point: Point, *, language: str) -> FoundPlace | None:
        params = {"point.lon": point[0], "point.lat": point[1], "size": 1, "lang": language}
        body = await self._geocode("/pelias/v1/reverse", params)
        with reading_answer():
            places = _pelias_places(body)
        return places[0] if places else None

    async def _geocode(self, path: str, params: dict[str, Any]) -> Any:
        try:
            return await self._call("GET", path, params=params)
        except RejectedRequestError as exc:
            raise MapServiceError("The map service did not accept the search.") from exc

    # -- IRouter ------------------------------------------------------

    async def route(self, points: list[Point], mode: LegMode) -> Route:
        try:
            body = await self._call(
                "POST",
                f"/openrouteservice/v2/directions/{_PROFILES[mode]}/geojson",
                json={
                    "coordinates": [list(p) for p in points],
                    "radiuses": [_SNAP_RADIUS_M] * len(points),
                    "instructions": False,
                },
            )
        except RejectedRequestError as exc:
            error = exc.body.get("error") if isinstance(exc.body, dict) else None
            if isinstance(error, dict) and error.get("code") in _NO_ROUTE:
                raise NoRouteError("There is no way between these points.") from exc
            raise MapServiceError("The map service did not accept the route.") from exc
        with reading_answer():
            feature = body["features"][0]
            summary = feature["properties"]["summary"]
            return Route(
                # Both are left out of the answer when they are zero.
                distance_m=round(summary.get("distance", 0)),
                duration_s=round(summary.get("duration", 0)),
                geometry=[[lon, lat] for lon, lat, *_ in feature["geometry"]["coordinates"]],
            )

    # -- IPlaceFinder -------------------------------------------------

    async def near(
        self, line: list[Point], *, radius_m: int, categories: list[PlaceCategory], limit: int
    ) -> list[FoundPlace]:
        geometry: dict[str, Any] = (
            {"type": "Point", "coordinates": list(line[0])}
            if len(line) == 1
            else {"type": "LineString", "coordinates": [list(p) for p in line]}
        )
        try:
            body = await self._call(
                "POST",
                "/openpoiservice/v0/pois",
                json={
                    "request": "pois",
                    "geometry": {"geojson": geometry, "buffer": min(radius_m, MAX_RADIUS_M)},
                    "filters": {"category_ids": [i for c in categories for i in _CATEGORIES[c]]},
                    "limit": limit,
                    "sortby": "distance",
                },
            )
        except RejectedRequestError as exc:
            raise MapServiceError("The map service did not accept the search.") from exc
        with reading_answer():
            return _poi_places(body)


def _pelias_places(body: Any) -> list[FoundPlace]:
    places: list[FoundPlace] = []
    for feature in _features(body):
        found = feature.get("properties", {})
        lon, lat = feature["geometry"]["coordinates"][:2]
        label = str(found.get("label") or found.get("name") or "")
        places.append(
            FoundPlace(
                name=str(found.get("name") or label),
                lat=float(lat),
                lon=float(lon),
                address=label,
                country_code=_country(found.get("country_code")),
                provider=PROVIDER,
                provider_id=str(found.get("gid") or ""),
            )
        )
    return places


def _poi_places(body: Any) -> list[FoundPlace]:
    places: list[FoundPlace] = []
    for feature in _features(body):
        found = feature.get("properties", {})
        tags = found.get("osm_tags") or {}
        ids = [int(i) for i in (found.get("category_ids") or {}) if str(i).isdigit()]
        category = next((_CATEGORY_OF[i] for i in ids if i in _CATEGORY_OF), None)
        lon, lat = feature["geometry"]["coordinates"][:2]
        street = " ".join(str(tags[k]) for k in ("addr:street", "addr:housenumber") if tags.get(k))
        places.append(
            FoundPlace(
                # Often unnamed, such as a viewpoint; the frontend then shows
                # the category.
                name=str(tags.get("name") or ""),
                lat=float(lat),
                lon=float(lon),
                address=street,
                provider=PROVIDER,
                provider_id=str(found.get("osm_id") or ""),
                category=category.value if category else "",
                website=_web_address(tags.get("website")),
                phone=str(tags.get("phone") or ""),
            )
        )
    return places


def _web_address(value: Any) -> str:
    """Anybody can edit OpenStreetMap, so only web addresses pass."""
    text = str(value or "").strip()
    return text if text.startswith(("https://", "http://")) else ""


def _country(value: Any) -> str:
    code = str(value or "").upper()
    return code if len(code) == 2 and code.isalpha() else ""


def _features(body: Any) -> list[Any]:
    return [f for f in body["features"] if (f.get("geometry") or {}).get("coordinates")]
