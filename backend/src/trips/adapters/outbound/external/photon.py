"""Photon, a place search over OpenStreetMap. Its public server is meant for
occasional searches, so a busy instance should host its own."""

from typing import Any

import httpx

from src.trips.adapters.outbound.external.map_http import RejectedRequestError
from src.trips.adapters.outbound.external.map_http import fetch_json
from src.trips.adapters.outbound.external.map_http import reading_answer
from src.trips.domain.exceptions import MapServiceError
from src.trips.domain.services.geo import Point
from src.trips.ports.outbound.map_services import FoundPlace

PROVIDER = "photon"
# The languages a standard Photon index holds.
_LANGUAGES = ("en", "de", "fr")


class Photon:
    def __init__(self, *, base_url: str, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self._base = base_url.rstrip("/")
        self._transport = transport

    async def _call(self, path: str, params: dict[str, Any], language: str) -> list[FoundPlace]:
        short = language.split("-")[0]
        if short in _LANGUAGES:
            params["lang"] = short
        try:
            body = await fetch_json(
                "GET", f"{self._base}{path}", params=params, transport=self._transport
            )
        except RejectedRequestError as exc:
            raise MapServiceError("The map service did not accept the search.") from exc
        with reading_answer():
            places = [_place(f) for f in body["features"]]
        # OpenStreetMap holds a long street in pieces and a building once for
        # every business in it. What reads the same is offered once.
        distinct: dict[tuple[str, str], FoundPlace] = {}
        for place in places:
            distinct.setdefault((place.name, place.address), place)
        return list(distinct.values())

    async def search(
        self, text: str, *, limit: int, language: str, near: Point | None
    ) -> list[FoundPlace]:
        params: dict[str, Any] = {"q": text, "limit": limit}
        if near is not None:
            params["lon"], params["lat"] = near
        return await self._call("/api", params, language)

    async def reverse(self, point: Point, *, language: str) -> FoundPlace | None:
        places = await self._call("/reverse", {"lon": point[0], "lat": point[1]}, language)
        return places[0] if places else None


def _place(feature: Any) -> FoundPlace:
    found = feature.get("properties", {})
    lon, lat = feature["geometry"]["coordinates"][:2]
    street = " ".join(str(found[k]) for k in ("street", "housenumber") if found.get(k))
    town = " ".join(str(found[k]) for k in ("postcode", "city") if found.get(k))
    parts = [p for p in (street, town, found.get("state"), found.get("country")) if p]
    osm_id = found.get("osm_id")
    return FoundPlace(
        name=str(found.get("name") or street or town),
        lat=float(lat),
        lon=float(lon),
        address=", ".join(str(p) for p in parts),
        country_code=str(found.get("countrycode") or "").upper()[:2],
        provider=PROVIDER,
        provider_id=f"{found.get('osm_type', '')}{osm_id}" if osm_id else "",
    )
