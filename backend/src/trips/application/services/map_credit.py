"""Who has to be named beside an answer of the map services, as text with
links. A stored route or place keeps the credit of the service it came from,
whatever service is set up today."""

from collections.abc import Collection

from src.trips.domain.entities.trip import Trip
from src.trips.domain.value_objects.enums import LegSource

_ORS = '© <a href="https://openrouteservice.org/">openrouteservice.org</a> by HeiGIT'
_OSM = 'Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'


def credit_of(providers: Collection[str]) -> str:
    """Empty when no service is among them. Every service so far works with
    the data of OpenStreetMap."""
    if not providers:
        return ""
    return f"{_ORS} | {_OSM}" if "openrouteservice" in providers else _OSM


def credit_of_trip(trip: Trip, router: str) -> str:
    """The credit of the routes and found places a trip holds. A route from
    before its service was stored counts as one of `router`, today's."""
    routes = {leg.provider or router for leg in trip.legs if leg.source is LegSource.ROUTED}
    places = {stop.place.provider for stop in trip.stops}
    places |= {p.provider for i in trip.items for p in (i.place, i.end_place) if p is not None}
    return credit_of((routes | places) - {"", "none"})
