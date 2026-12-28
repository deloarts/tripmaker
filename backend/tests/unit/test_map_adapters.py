"""The adapters of the map services against recorded answers. Every request
ends in a mock transport, so nothing leaves the machine."""

import json
from collections.abc import Awaitable
from collections.abc import Callable
from collections.abc import Sequence
from typing import Any

import httpx
import pytest

from src.platform.adapters.outbound.external.webhook.target_guard import WebhookTargetGuard
from src.platform.domain.entities.settings import MapServiceSettings
from src.trips.adapters.outbound.external.map_http import GuardedTransport
from src.trips.adapters.outbound.external.map_http import fetch_json
from src.trips.adapters.outbound.external.map_service_factory import MapServiceFactory
from src.trips.adapters.outbound.external.openrouteservice import OpenRouteService
from src.trips.adapters.outbound.external.photon import Photon
from src.trips.adapters.outbound.external.valhalla import Valhalla
from src.trips.domain.exceptions import MapServiceError
from src.trips.domain.exceptions import NoRouteError
from src.trips.domain.value_objects.enums import LegMode
from src.trips.domain.value_objects.enums import PlaceCategory

OSLO = (10.739, 59.9133)
BERGEN = (5.3221, 60.3913)


class Service:
    """Answers every request the same way and remembers what was asked."""

    def __init__(self, answer: Any = None, status: int = 200) -> None:
        self.requests: list[httpx.Request] = []
        self._answer = answer
        self._status = status
        self.transport = httpx.MockTransport(self._respond)

    def _respond(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if isinstance(self._answer, Exception):
            raise self._answer
        if isinstance(self._answer, bytes):
            return httpx.Response(self._status, content=self._answer)
        return httpx.Response(self._status, json=self._answer)

    @property
    def url(self) -> httpx.URL:
        return self.requests[-1].url

    @property
    def body(self) -> Any:
        return json.loads(self.requests[-1].content)


def _ors(service: Service) -> OpenRouteService:
    return OpenRouteService(
        base_url="https://ors.example.com/", api_key="secret-key", transport=service.transport
    )


def _photon(service: Service) -> Photon:
    return Photon(base_url="https://photon.example.com", transport=service.transport)


def _valhalla(service: Service) -> Valhalla:
    return Valhalla(base_url="https://valhalla.example.com", transport=service.transport)


def _collection(*features: Any) -> dict[str, Any]:
    return {"type": "FeatureCollection", "features": list(features)}


# -- openrouteservice --------------------------------------------------

PELIAS = _collection(
    {
        "type": "Feature",
        "geometry": {"type": "Point", "coordinates": [5.32415, 60.39299]},
        "properties": {
            "id": "101748717",
            "gid": "whosonfirst:locality:101748717",
            "layer": "locality",
            "source": "whosonfirst",
            "name": "Bergen",
            "confidence": 1,
            "country": "Norway",
            "country_code": "NO",
            "region": "Vestland",
            "label": "Bergen, Norway",
        },
        "bbox": [5.15, 60.16, 5.68, 60.53],
    }
)


async def test_ors_searches_with_the_key_in_the_header_only() -> None:
    service = Service(PELIAS)
    found = await _ors(service).search("berg", limit=5, language="en-GB", near=OSLO)
    assert [(p.name, p.lat, p.lon, p.country_code) for p in found] == [
        ("Bergen", 60.39299, 5.32415, "NO")
    ]
    assert found[0].address == "Bergen, Norway"
    assert found[0].provider_id == "whosonfirst:locality:101748717"
    assert service.url.path == "/pelias/v1/autocomplete"
    assert dict(service.url.params) == {
        "text": "berg",
        "size": "5",
        "lang": "en-GB",
        "focus.point.lon": "10.739",
        "focus.point.lat": "59.9133",
    }
    assert service.requests[0].headers["Authorization"] == "secret-key"
    assert "secret-key" not in str(service.url)


async def test_ors_names_a_point_or_nothing() -> None:
    service = Service(PELIAS)
    found = await _ors(service).reverse(BERGEN, language="en-GB")
    assert found is not None and found.name == "Bergen"
    assert service.url.path == "/pelias/v1/reverse"
    assert await _ors(Service(_collection())).reverse(BERGEN, language="en-GB") is None


async def test_ors_routes_between_the_points() -> None:
    service = Service(
        _collection(
            {
                "type": "Feature",
                "bbox": [5.32, 59.91, 10.74, 60.39],
                "properties": {
                    "transfers": 0,
                    "fare": 0,
                    "summary": {"distance": 462873.4, "duration": 24611.6},
                    "way_points": [0, 2],
                },
                "geometry": {
                    "type": "LineString",
                    # The third number is the height, sent on request.
                    "coordinates": [[10.739, 59.913], [8.1, 60.1, 812.0], [5.322, 60.391]],
                },
            }
        )
    )
    route = await _ors(service).route([OSLO, BERGEN], LegMode.DRIVE)
    assert (route.distance_m, route.duration_s) == (462873, 24612)
    assert route.geometry == [[10.739, 59.913], [8.1, 60.1], [5.322, 60.391]]
    assert service.url.path == "/openrouteservice/v2/directions/driving-car/geojson"
    assert service.body["coordinates"] == [list(OSLO), list(BERGEN)]
    assert len(service.body["radiuses"]) == 2


async def test_ors_leaves_zeros_out_of_the_summary() -> None:
    feature = {"properties": {"summary": {}}, "geometry": {"coordinates": [[1, 2], [1, 2]]}}
    route = await _ors(Service(_collection(feature))).route([OSLO, OSLO], LegMode.WALK)
    assert (route.distance_m, route.duration_s) == (0, 0)


async def test_ors_finds_places_along_a_line_without_unsafe_links() -> None:
    def poi(osm_id: int, category: str, tags: dict[str, str]) -> dict[str, Any]:
        return {
            "type": "Feature",
            "geometry": {"type": "Point", "coordinates": [10.74, 59.91]},
            "properties": {
                "osm_id": osm_id,
                "osm_type": 1,
                "distance": 211.4,
                "category_ids": {
                    category: {"category_name": "hostel", "category_group": "accomodation"}
                },
                "osm_tags": tags,
            },
        }

    hostel = {
        "name": "Anker Hostel",
        "website": "https://ankerhostel.no",
        "phone": "+47 22 99 72 00",
        "addr:street": "Storgata",
        "addr:housenumber": "55",
    }
    service = Service(
        _collection(poi(7, "107", hostel), poi(8, "627", {"website": "javascript:x"}))
    )
    categories = [PlaceCategory.HOSTEL, PlaceCategory.VIEWPOINT]
    found = await _ors(service).near([OSLO, BERGEN], radius_m=9000, categories=categories, limit=20)
    assert [(p.name, p.category, p.address, p.website) for p in found] == [
        ("Anker Hostel", "hostel", "Storgata 55", "https://ankerhostel.no"),
        ("", "viewpoint", "", ""),
    ]
    assert service.body["geometry"]["geojson"]["type"] == "LineString"
    assert service.body["geometry"]["buffer"] == 2000
    assert service.body["filters"] == {"category_ids": [107, 627]}
    await _ors(service).near([OSLO], radius_m=500, categories=categories, limit=20)
    assert service.body["geometry"] == {
        "geojson": {"type": "Point", "coordinates": list(OSLO)},
        "buffer": 500,
    }


async def test_ors_without_a_road_nearby_has_no_route() -> None:
    message = "Could not find routable point within a radius of 5000.0 meters of coordinate 1"
    service = Service({"error": {"code": 2010, "message": message}}, status=404)
    with pytest.raises(NoRouteError):
        await _ors(service).route([OSLO, BERGEN], LegMode.DRIVE)


# -- Photon ------------------------------------------------------------

PHOTON = _collection(
    {
        "type": "Feature",
        "geometry": {"type": "Point", "coordinates": [10.7469, 59.9127]},
        "properties": {
            "osm_type": "N",
            "osm_id": 4300,
            "osm_key": "tourism",
            "osm_value": "hotel",
            "name": "Hotel Bristol",
            "housenumber": "7",
            "street": "Kristian IVs gate",
            "postcode": "0164",
            "city": "Oslo",
            "state": "Oslo",
            "country": "Norway",
            "countrycode": "no",
        },
    },
    {
        "type": "Feature",
        "geometry": {"type": "Point", "coordinates": [10.7, 59.9]},
        "properties": {"street": "Storgata", "housenumber": "1", "city": "Oslo"},
    },
)


async def test_photon_searches_and_builds_the_address() -> None:
    service = Service(PHOTON)
    found = await _photon(service).search("bristol", limit=3, language="en-GB", near=OSLO)
    assert found[0].name == "Hotel Bristol"
    assert found[0].address == "Kristian IVs gate 7, 0164 Oslo, Oslo, Norway"
    assert (found[0].country_code, found[0].provider_id) == ("NO", "N4300")
    # An address without a name of its own is named by its street.
    assert (found[1].name, found[1].provider_id) == ("Storgata 1", "")
    assert service.url.path == "/api"
    assert dict(service.url.params) == {
        "q": "bristol",
        "limit": "3",
        "lon": "10.739",
        "lat": "59.9133",
        "lang": "en",
    }


async def test_photon_offers_what_reads_the_same_only_once() -> None:
    def piece(osm_id: int, city: str) -> dict[str, Any]:
        return {
            "type": "Feature",
            "geometry": {"type": "Point", "coordinates": [16.3, 48.2]},
            "properties": {"osm_type": "W", "osm_id": osm_id, "name": "Ringstrasse", "city": city},
        }

    service = Service(_collection(piece(1, "Wien"), piece(2, "Wien"), piece(3, "Graz")))
    found = await _photon(service).search("ringstrasse", limit=6, language="en-GB", near=None)
    assert [p.provider_id for p in found] == ["W1", "W3"]


def test_the_place_search_works_without_any_setup() -> None:
    settings = MapServiceSettings()
    factory = MapServiceFactory()
    assert isinstance(factory.geocoder(settings), Photon)
    assert factory.router(settings) is None
    assert factory.place_finder(settings) is None


async def test_photon_reverse_and_a_language_it_lacks() -> None:
    service = Service(PHOTON)
    found = await _photon(service).reverse(OSLO, language="nb-NO")
    assert found is not None and found.name == "Hotel Bristol"
    assert service.url.path == "/reverse"
    assert "lang" not in service.url.params
    assert await _photon(Service(_collection())).reverse(OSLO, language="en-GB") is None


# -- Valhalla ----------------------------------------------------------


async def test_valhalla_joins_the_legs_of_a_route() -> None:
    # Two shapes with six decimals: (0, 0) to (0.00001, 0.00002) and on to
    # (0.00002, 0.00004), as latitude and longitude.
    service = Service(
        {
            "trip": {
                "locations": [{"type": "break", "lat": 0.0, "lon": 0.0}],
                "legs": [{"shape": "??Sg@"}, {"shape": "Sg@Sg@"}],
                "summary": {"length": 12.3456, "time": 678.9},
                "status": 0,
                "units": "kilometers",
            }
        }
    )
    route = await _valhalla(service).route([OSLO, BERGEN], LegMode.BIKE)
    assert (route.distance_m, route.duration_s) == (12346, 679)
    assert route.geometry == [[0.0, 0.0], [0.00002, 0.00001], [0.00004, 0.00002]]
    assert service.url.path == "/route"
    assert service.body["costing"] == "bicycle"
    assert service.body["locations"][0] == {"lon": OSLO[0], "lat": OSLO[1]}


async def test_valhalla_without_a_path_has_no_route() -> None:
    answer = {
        "error_code": 442,
        "error": "No path could be found for input",
        "status_code": 400,
        "status": "Bad Request",
    }
    with pytest.raises(NoRouteError):
        await _valhalla(Service(answer, status=400)).route([OSLO, BERGEN], LegMode.DRIVE)


@pytest.mark.parametrize("body", [{"error_code": 154}, {}, [], "no"])
async def test_a_refused_request_is_not_mistaken_for_a_missing_way(body: Any) -> None:
    for provider in (_valhalla, _ors):
        with pytest.raises(MapServiceError):
            await provider(Service(body, status=400)).route([OSLO, BERGEN], LegMode.DRIVE)
    too_long = Service({"error": {"code": 2004, "message": "too long"}}, status=400)
    with pytest.raises(MapServiceError):
        await _ors(too_long).route([OSLO, BERGEN], LegMode.DRIVE)


async def test_every_request_names_the_software_and_its_page() -> None:
    service = Service(_collection())
    await _ors(service).search("x", limit=1, language="en-GB", near=None)
    agent = service.requests[0].headers["User-Agent"]
    assert agent.startswith("Tripmaker ")
    assert "+https://github.com/deloarts/tripmaker" in agent


# -- What goes wrong everywhere ----------------------------------------

type Ask = Callable[[Service], Awaitable[Any]]
ASKS: dict[str, Ask] = {
    "ors search": lambda s: _ors(s).search("x", limit=1, language="en-GB", near=None),
    "ors reverse": lambda s: _ors(s).reverse(OSLO, language="en-GB"),
    "ors route": lambda s: _ors(s).route([OSLO, BERGEN], LegMode.DRIVE),
    "ors places": lambda s: _ors(s).near(
        [OSLO], radius_m=100, categories=[PlaceCategory.FUEL], limit=1
    ),
    "photon": lambda s: _photon(s).search("x", limit=1, language="en-GB", near=None),
    "valhalla": lambda s: _valhalla(s).route([OSLO, BERGEN], LegMode.DRIVE),
}
every_ask = pytest.mark.parametrize("ask", ASKS.values(), ids=ASKS.keys())


@every_ask
@pytest.mark.parametrize(
    ("service", "message"),
    [
        (Service({"error": "Daily quota reached or API key unauthorized"}, 403), "quota"),
        (Service({"error": "Rate Limit Exceeded"}, 429), "quota"),
        (Service({"error": "Access to this API has been disallowed"}, 401), "refused the key"),
        (Service(b"<html>502 Bad Gateway</html>", 502), "has a problem"),
        (Service(httpx.ReadTimeout("slow")), "did not answer"),
        (Service(httpx.ConnectError("down")), "did not answer"),
        (Service(b'{"features": ['), "nobody can read"),
        (Service(b"\xff\xfe\x00"), "nobody can read"),
    ],
    ids=["403", "429", "401", "502", "timeout", "down", "broken json", "binary"],
)
async def test_a_failing_service_is_one_kind_of_error(
    ask: Ask, service: Service, message: str
) -> None:
    with pytest.raises(MapServiceError, match=message):
        await ask(service)


@every_ask
@pytest.mark.parametrize(
    "answer",
    [
        None,
        [],
        "text",
        {},
        {"features": None, "trip": None},
        {"features": ["x"], "trip": {"legs": [{"shape": "?"}], "summary": {}}},
        {"features": [{"geometry": {"coordinates": [1]}, "properties": {}}]},
        {"features": [{"geometry": {"coordinates": ["a", "b"]}, "properties": None}]},
    ],
)
async def test_an_answer_of_another_shape_is_a_failure_too(ask: Ask, answer: Any) -> None:
    with pytest.raises(MapServiceError):
        await ask(Service(answer))


async def test_a_redirect_is_not_followed() -> None:
    def respond(request: httpx.Request) -> httpx.Response:
        assert request.url.host == "photon.example.com"
        return httpx.Response(302, headers={"Location": "http://169.254.169.254/"})

    service = Photon(base_url="https://photon.example.com", transport=httpx.MockTransport(respond))
    with pytest.raises(MapServiceError, match="has a problem"):
        await service.reverse(OSLO, language="en-GB")


# -- Where requests may go ---------------------------------------------


def _guard(*addresses: str) -> WebhookTargetGuard:
    async def resolve(_host: str, _port: int) -> Sequence[str]:
        return addresses

    return WebhookTargetGuard(resolver=resolve)


@pytest.mark.parametrize(
    ("url", "address"),
    [
        ("http://redis:6379/api", "172.18.0.3"),
        ("http://postgres/api", "172.18.0.2"),
        ("http://localhost:8000/api", "127.0.0.1"),
        ("http://metadata.example.com/api", "169.254.169.254"),
        ("http://169.254.169.254/latest", ""),
        ("http://[::ffff:127.0.0.1]/api", ""),
    ],
)
async def test_the_stack_and_metadata_addresses_are_never_asked(url: str, address: str) -> None:
    service = Service({})
    transport = GuardedTransport(_guard(address), service.transport)
    with pytest.raises(MapServiceError, match="cannot be used") as refused:
        await fetch_json("GET", url, transport=transport)
    assert service.requests == []
    # People without access to the settings read this message as well.
    assert "169.254" not in str(refused.value) and "redis" not in str(refused.value)


async def test_a_service_on_the_home_network_is_asked_at_the_checked_address() -> None:
    service = Service({"ok": True})
    transport = GuardedTransport(_guard("192.168.1.20"), service.transport)
    answer = await fetch_json("GET", "http://photon.lan:2322/api", transport=transport)
    assert answer == {"ok": True}
    request = service.requests[0]
    assert (request.url.host, request.url.port) == ("192.168.1.20", 2322)
    assert request.headers["Host"] == "photon.lan:2322"
    assert request.extensions["sni_hostname"] == "photon.lan"


async def test_the_next_address_is_tried_when_one_does_not_connect() -> None:
    asked: list[str] = []

    def respond(request: httpx.Request) -> httpx.Response:
        asked.append(request.url.host)
        if len(asked) == 1:
            raise httpx.ConnectError("no IPv6 here")
        return httpx.Response(200, json=[json.loads(request.content)])

    guard = _guard("2001:4860:4860::8888", "8.8.8.8")
    transport = GuardedTransport(guard, httpx.MockTransport(respond))
    answer = await fetch_json("POST", "https://ors.example.com", json={"a": 1}, transport=transport)
    assert answer == [{"a": 1}]
    assert asked == ["2001:4860:4860::8888", "8.8.8.8"]


async def test_an_address_that_is_no_url_is_a_failure_of_the_service() -> None:
    with pytest.raises(MapServiceError):
        await fetch_json("GET", "http://[::1/api", transport=Service({}).transport)


# -- Which adapter the settings name -----------------------------------


def test_a_named_service_without_its_key_or_address_is_not_set_up() -> None:
    factory = MapServiceFactory()
    lacking = MapServiceSettings(
        geocoder="photon",
        photon_base_url="",
        router="valhalla",
        place_finder="openrouteservice",
    )
    assert factory.geocoder(lacking) is None
    assert factory.router(lacking) is None
    assert factory.place_finder(lacking) is None
    ready = MapServiceSettings(
        geocoder="photon",
        router="valhalla",
        place_finder="openrouteservice",
        ors_api_key="k",
        photon_base_url="https://photon.example.com",
        valhalla_base_url="https://valhalla.example.com",
    )
    assert isinstance(factory.geocoder(ready), Photon)
    assert isinstance(factory.router(ready), Valhalla)
    assert isinstance(factory.place_finder(ready), OpenRouteService)
