"""Map types and the map services behind the API: limits, cache and usage."""

from dataclasses import replace
from datetime import date
from datetime import timedelta
from typing import Any
from uuid import uuid4

import httpx
import pytest
from sqlalchemy import update

from src.bootstrap.map_seed import default_map_sources
from src.bootstrap.map_seed import ensure_map_sources
from src.platform.adapters.outbound.persistence.repositories.settings_repository import (
    SqlAlchemySettingsRepository,
)
from src.platform.adapters.outbound.persistence.session import SessionLocal
from src.shared_kernel.domain.services.clock import now_utc
from src.trips.adapters.outbound.persistence.models.map_models import MapAnswerModel
from src.trips.adapters.outbound.persistence.repositories.map_repository import (
    SqlAlchemyMapAnswerCache,
)
from src.trips.adapters.outbound.persistence.repositories.map_repository import SqlAlchemyMapUsage
from src.trips.domain.exceptions import MapServiceError
from src.trips.domain.exceptions import NoRouteError
from tests.integration.conftest import CSRF
from tests.integration.conftest import WEB
from tests.integration.conftest import FakeMapServices
from tests.integration.conftest import MakeUser
from tests.integration.conftest import login
from tests.integration.trip_helpers import BERGEN
from tests.integration.trip_helpers import OSLO
from tests.integration.trip_helpers import make_trip

ADMIN = f"{WEB}/maps/admin"
RASTER = {
    "name": "Topo",
    "kind": "raster",
    "url": "https://tiles.example.com/{z}/{x}/{y}.png?key={key}",
    "attribution": "© Example",
    "api_key": "k1",
}


async def test_the_seed_runs_once(admin: httpx.AsyncClient, planner: httpx.AsyncClient) -> None:
    assert await ensure_map_sources() == len(default_map_sources())
    assert await ensure_map_sources() == 0
    sources = (await planner.get(f"{WEB}/maps/sources")).json()
    assert sources[0]["url_dark"].endswith("/dark")
    assert "OpenStreetMap" in sources[-1]["attribution"]


async def test_an_administrator_manages_map_types(
    admin: httpx.AsyncClient, planner: httpx.AsyncClient
) -> None:
    await ensure_map_sources()
    created = await admin.post(f"{ADMIN}/sources", headers=CSRF, json=RASTER)
    assert created.status_code == 201, created.text
    assert created.json()["url"] == RASTER["url"]
    seen = (await planner.get(f"{WEB}/maps/sources")).json()[-1]
    assert seen["url"].endswith("?key=k1")
    assert "enabled" not in seen

    ids = [s["id"] for s in (await admin.get(f"{ADMIN}/sources")).json()]
    ordered = await admin.put(f"{ADMIN}/sources/order", headers=CSRF, json={"ids": ids[::-1]})
    assert [s["id"] for s in ordered.json()] == ids[::-1]
    wrong = await admin.put(f"{ADMIN}/sources/order", headers=CSRF, json={"ids": ids[1:]})
    assert wrong.status_code == 422

    path = f"{ADMIN}/sources/{created.json()['id']}"
    assert (await planner.put(path, headers=CSRF, json=RASTER)).status_code == 403
    assert (await planner.get(f"{ADMIN}/sources")).status_code == 403
    off = await admin.put(path, headers=CSRF, json=RASTER | {"enabled": False})
    assert off.status_code == 200
    names = [s["name"] for s in (await planner.get(f"{WEB}/maps/sources")).json()]
    assert "Topo" not in names
    assert (await admin.delete(path, headers=CSRF)).status_code == 204
    assert (await admin.delete(path, headers=CSRF)).status_code == 404


async def test_the_last_base_map_stays(admin: httpx.AsyncClient) -> None:
    created = await admin.post(f"{ADMIN}/sources", headers=CSRF, json=RASTER)
    path = f"{ADMIN}/sources/{created.json()['id']}"
    for refused in (
        await admin.delete(path, headers=CSRF),
        await admin.put(path, headers=CSRF, json=RASTER | {"role": "overlay"}),
    ):
        assert (refused.status_code, refused.json()["code"]) == (409, "LastBaseMapError")
    assert (await admin.get(f"{ADMIN}/sources")).json()[0]["role"] == "base"


@pytest.mark.parametrize(
    "extra",
    [
        {"url": "http://tiles.example.com/{z}/{x}/{y}.png"},
        {"url": "javascript:alert('{z}{x}{y}')"},
        {"url": "data:image/png;base64,{z}{x}{y}"},
        {"url": "//tiles.example.com/{z}/{x}/{y}.png"},
        {"url_dark": "javascript:alert('{z}{x}{y}')"},
        {"kind": "style", "url": "data:application/json,{}"},
        {"kind": "pmtiles", "url": "file:///etc/passwd"},
        {"url": "https://tiles.example.com/{z}/{x}.png"},
        {"attribution": " "},
        {"api_key": ""},
        {"kind": "style", "url": "https://example.com/style", "role": "overlay"},
        {"kind": "wms", "url": "https://example.com/wms"},
    ],
)
async def test_an_unusable_map_type_is_refused(
    admin: httpx.AsyncClient, extra: dict[str, Any]
) -> None:
    refused = await admin.post(f"{ADMIN}/sources", headers=CSRF, json=RASTER | extra)
    assert (refused.status_code, refused.json()["code"]) == (422, "InvalidMapSourceError")


async def _search(client: httpx.AsyncClient, text: str) -> httpx.Response:
    return await client.get(f"{WEB}/maps/search", params={"q": text})


async def test_the_same_search_is_asked_once(
    planner: httpx.AsyncClient, admin: httpx.AsyncClient, maps: FakeMapServices
) -> None:
    first = await _search(planner, "Oslo")
    assert [p["country_code"] for p in first.json()] == ["NO"]
    assert (await _search(planner, " oslo ")).json() == first.json()
    assert maps.calls == ["search"]
    assert (await admin.get(f"{ADMIN}/usage")).json() == {"search": 1, "routes": 0, "places": 0}
    assert (await _search(planner, "Os")).status_code == 422


async def _limit(admin: httpx.AsyncClient, **limits: int) -> None:
    settings = (await admin.get(f"{WEB}/settings/map-services")).json()
    settings.pop("ors_api_key_set")
    saved = await admin.put(f"{WEB}/settings/map-services", headers=CSRF, json=settings | limits)
    assert saved.status_code == 200, saved.text


async def test_the_key_never_follows_a_new_address(admin: httpx.AsyncClient) -> None:
    where = f"{WEB}/settings/map-services"
    settings = (await admin.get(where)).json()
    settings.pop("ors_api_key_set")
    stored = await admin.put(where, headers=CSRF, json=settings | {"ors_api_key": "a-key"})
    assert stored.status_code == 200, stored.text
    moved = settings | {"ors_base_url": "https://elsewhere.example.com"}
    refused = await admin.put(where, headers=CSRF, json=moved)
    assert (refused.status_code, refused.json()["code"]) == (422, "InvalidSettingsError")
    again = await admin.put(where, headers=CSRF, json=moved | {"ors_api_key": "another-key"})
    assert again.status_code == 200, again.text


async def test_routes_places_and_points_are_asked_once_too(
    planner: httpx.AsyncClient, admin: httpx.AsyncClient, maps: FakeMapServices
) -> None:
    near: dict[str, Any] = {"lat": 59.9, "lon": 10.7, "category": ["fuel", "hostel"]}
    turned = near | {"category": ["hostel", "fuel"]}
    for params in (near, turned):
        assert (await planner.get(f"{WEB}/maps/places", params=params)).status_code == 200
    for _ in range(2):
        found = await planner.get(f"{WEB}/maps/reverse", params={"lat": 59.9, "lon": 10.7})
        assert found.status_code == 200
    # Two trips along the same road.
    for title in ("One", "Two"):
        await make_trip(planner, title, stops=((OSLO, 1), (BERGEN, 1)))
    assert maps.calls == ["near", "reverse", "route"]
    assert (await admin.get(f"{ADMIN}/usage")).json() == {"search": 1, "routes": 1, "places": 1}


async def test_a_cached_answer_expires_and_is_purged(
    planner: httpx.AsyncClient, maps: FakeMapServices
) -> None:
    await _search(planner, "Oslo")
    async with SessionLocal() as db:
        await db.execute(update(MapAnswerModel).values(expires_at=now_utc()))
        await db.commit()
    await _search(planner, "Oslo")
    assert maps.calls == ["search", "search"]
    async with SessionLocal() as db:
        cache = SqlAlchemyMapAnswerCache(db)
        assert await cache.purge(now_utc()) == 0
        assert await cache.purge(now_utc() + timedelta(days=2)) == 1


async def test_a_failed_request_counts_and_is_not_cached(
    planner: httpx.AsyncClient, admin: httpx.AsyncClient, maps: FakeMapServices
) -> None:
    maps.error = MapServiceError("The map service did not answer.")
    failed = await _search(planner, "Oslo")
    assert (failed.status_code, failed.json()["code"]) == (503, "MapServiceError")
    maps.error = None
    assert (await _search(planner, "Oslo")).json()[0]["name"] == "Oslo"
    assert (await admin.get(f"{ADMIN}/usage")).json()["search"] == 2


async def test_the_hourly_limit_is_personal_and_the_daily_one_shared(
    planner: httpx.AsyncClient, client: httpx.AsyncClient, admin: httpx.AsyncClient
) -> None:
    # The app of the other client counts in its own limiter, so both people
    # sign in through the same one here.
    await _limit(admin, user_requests_per_hour=1, requests_per_day=3)
    cookies = httpx.Cookies(client.cookies)
    assert (await _search(client, "Oslo")).status_code == 200
    assert (await _search(client, "Bergen")).status_code == 429
    await login(client, "anna@example.com", "user-password-1")
    assert (await _search(client, "Bergen")).status_code == 200
    client.cookies = cookies
    await _limit(client, user_requests_per_hour=0, requests_per_day=3)
    near = {"lat": 59.9, "lon": 10.7}
    assert (await client.get(f"{WEB}/maps/reverse", params=near)).status_code == 200
    # Search, routes and places share the instance's daily limit.
    places = await client.get(f"{WEB}/maps/places", params=near | {"category": "fuel"})
    assert places.status_code == 429


async def test_the_first_requests_of_a_day_may_come_at_once() -> None:
    today = now_utc().date()
    async with SessionLocal() as db:
        await SqlAlchemyMapUsage(db).add(today, "search")
        await db.commit()

    async def nothing_yet(self: SqlAlchemyMapUsage, day: date, service: str) -> bool:
        """What the slower of two requests sees before the other commits."""
        self._count_up = original.__get__(self)  # type: ignore[method-assign]
        return False

    original = SqlAlchemyMapUsage._count_up
    async with SessionLocal() as db:
        usage = SqlAlchemyMapUsage(db)
        usage._count_up = nothing_yet.__get__(usage)  # type: ignore[method-assign]
        await usage.add(today, "search")
        await db.commit()
        assert await usage.of_day(today) == {"search": 2}


@pytest.mark.parametrize("limit", ["user_requests_per_hour", "requests_per_day"])
async def test_a_used_up_limit_answers_429_but_the_cache_still_helps(
    planner: httpx.AsyncClient, admin: httpx.AsyncClient, limit: str
) -> None:
    await _limit(admin, **{limit: 1})
    assert (await _search(planner, "Oslo")).status_code == 200
    refused = await _search(planner, "Bergen")
    assert refused.status_code == 429
    assert int(refused.headers["Retry-After"]) > 0
    assert (await _search(planner, "Oslo")).status_code == 200


async def test_without_a_service_the_app_says_so(
    planner: httpx.AsyncClient, maps: FakeMapServices
) -> None:
    assert (await planner.get(f"{WEB}/maps/capabilities")).json()["search"] is True
    maps.configured = False
    capabilities = (await planner.get(f"{WEB}/maps/capabilities")).json()
    assert capabilities == {"search": False, "routes": False, "places": False, "credit": ""}
    refused = await _search(planner, "Oslo")
    assert (refused.status_code, refused.json()["code"]) == (400, "MapServiceMissingError")


async def test_places_near_a_point_and_along_a_leg(
    planner: httpx.AsyncClient, make_user: Any, visitor: httpx.AsyncClient
) -> None:
    trip = await make_trip(planner, stops=((OSLO, 1), (BERGEN, 1)))
    here = await planner.get(
        f"{WEB}/maps/places", params={"lat": 59.9, "lon": 10.7, "category": "hostel"}
    )
    assert [(p["name"], p["category"]) for p in here.json()] == [("Harbour Hostel", "hostel")]
    params = {"trip_id": trip["id"], "leg_id": trip["legs"][0]["id"], "category": ["fuel"]}
    along = await planner.get(f"{WEB}/maps/places", params=params)
    assert along.status_code == 200, along.text
    assert along.json()[0]["category"] == "fuel"
    reverse = await planner.get(f"{WEB}/maps/reverse", params={"lat": 59.9, "lon": 10.7})
    assert reverse.json()["name"] == "Oslo"


async def test_the_admin_test_reports_each_service(
    admin: httpx.AsyncClient, maps: FakeMapServices
) -> None:
    working = await admin.post(f"{ADMIN}/test", headers=CSRF)
    assert working.json() == {"search": "ok", "routes": "ok", "places": "ok"}
    maps.error = MapServiceError("The map service refused the key.")
    # Not hidden by the cached answers of the first test.
    failing = await admin.post(f"{ADMIN}/test", headers=CSRF)
    assert failing.json()["routes"] == "The map service refused the key."


async def test_the_security_log_names_who_changed_a_map_type(admin: httpx.AsyncClient) -> None:
    path = "/api/v1/web/maps/admin/sources"
    body = {
        "name": "Satellite",
        "kind": "raster",
        "url": "https://tiles.example.com/{z}/{x}/{y}.png?key={key}",
        "attribution": "Example",
        "api_key": "a-secret-key",
    }
    # The last base map cannot be deleted, so another one stays.
    other = await admin.post(path, headers=CSRF, json=body | {"name": "Streets"})
    assert other.status_code == 201, other.text
    created = await admin.post(path, headers=CSRF, json=body)
    assert created.status_code == 201, created.text
    deleted = await admin.delete(f"{path}/{created.json()['id']}", headers=CSRF)
    assert deleted.status_code == 204
    events = (await admin.get("/api/v1/web/security-events")).json()["items"]
    changes = [e["detail"] for e in events if e["detail"].get("section") == "map_sources"]
    assert [(c["action"], c["map_source"]) for c in changes] == [
        ("deleted", "Satellite"),
        ("created", "Satellite"),
        ("created", "Streets"),
    ]
    assert "a-secret-key" not in str(events)


async def test_the_round_of_a_day_is_computed_once_and_not_stored(
    planner: httpx.AsyncClient, maps: FakeMapServices
) -> None:
    oslo, bergen = ({"lat": p["lat"], "lon": p["lon"]} for p in (OSLO, BERGEN))
    body = {"points": [oslo, bergen, oslo]}
    for _ in range(2):
        answer = await planner.post(f"{WEB}/maps/route", headers=CSRF, json=body)
        assert answer.status_code == 200, answer.text
    assert answer.json()["distance_m"] > 600_000
    assert len(answer.json()["geometry"]) == 3
    assert maps.calls == ["route"]
    for broken in ({"points": [oslo]}, body | {"mode": "ferry"}):
        refused = await planner.post(f"{WEB}/maps/route", headers=CSRF, json=broken)
        assert refused.status_code == 422


async def test_one_person_leaves_some_of_the_day_to_others(
    client: httpx.AsyncClient, admin: httpx.AsyncClient, make_user: MakeUser
) -> None:
    await _limit(admin, user_requests_per_hour=100, requests_per_day=5)
    for text in ("Oslo", "Bergen", "Molde", "Bodø"):
        assert (await _search(client, text)).status_code == 200
    refused = await _search(client, "Narvik")
    assert (refused.status_code, refused.json()["code"]) == (429, "RateLimitedError")
    await make_user("anna")
    await login(client, "anna@example.com", "user-password-1")
    assert (await _search(client, "Narvik")).status_code == 200


async def test_the_map_administration_is_for_administrators(planner: httpx.AsyncClient) -> None:
    some = f"{ADMIN}/sources/{uuid4()}"
    for method, path, body in (
        ("GET", f"{ADMIN}/sources", None),
        ("POST", f"{ADMIN}/sources", RASTER),
        ("PUT", f"{ADMIN}/sources/order", {"ids": []}),
        ("PUT", some, RASTER),
        ("DELETE", some, None),
        ("GET", f"{ADMIN}/usage", None),
        ("POST", f"{ADMIN}/test", None),
    ):
        refused = await planner.request(method, path, headers=CSRF, json=body)
        assert refused.status_code == 403, path


async def test_what_goes_wrong_with_the_round_of_a_day(
    planner: httpx.AsyncClient, maps: FakeMapServices
) -> None:
    points = [{"lat": p["lat"], "lon": p["lon"]} for p in (OSLO, BERGEN)]
    for error, status in ((NoRouteError("no"), 422), (MapServiceError("no"), 503)):
        maps.error = error
        failed = await planner.post(f"{WEB}/maps/route", headers=CSRF, json={"points": points})
        assert (failed.status_code, failed.json()["code"]) == (status, type(error).__name__)


async def test_a_stored_route_keeps_the_credit_of_its_service(
    planner: httpx.AsyncClient, maps: FakeMapServices
) -> None:
    await _use_router("openrouteservice")
    trip = await make_trip(planner, stops=((OSLO, 1), (BERGEN, 1)))
    assert trip["legs"][0]["source"] == "routed"
    await _use_router("valhalla")
    again = (await planner.get(f"{WEB}/trips/{trip['id']}")).json()
    assert "openrouteservice.org" in again["credit"]


async def _use_router(name: str) -> None:
    async with SessionLocal() as db:
        repo = SqlAlchemySettingsRepository(db)
        await repo.save_map_services(replace(await repo.get_map_services(), router=name))
        await db.commit()
