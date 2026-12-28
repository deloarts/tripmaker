"""Who gets into a trip: every route for strangers and viewers, ids of
another trip, its files, its live stream and its public links."""

import asyncio
import re
from collections.abc import AsyncIterator
from typing import Any
from uuid import uuid4

import httpx
import pytest

from src.bootstrap.main import create_app
from src.platform.adapters.outbound.persistence.session import SessionLocal
from src.trips.adapters.outbound.external.live_updates import InMemoryLivePublisher
from src.trips.adapters.outbound.persistence.models.trip_models import LegModel
from src.trips.adapters.outbound.persistence.repositories.trip_repository import (
    SqlAlchemyTripRepository,
)
from tests.integration.conftest import CSRF
from tests.integration.conftest import WEB
from tests.integration.conftest import MakeUser
from tests.integration.conftest import login
from tests.integration.trip_helpers import BERGEN
from tests.integration.trip_helpers import LONDON
from tests.integration.trip_helpers import OSLO
from tests.integration.trip_helpers import call
from tests.integration.trip_helpers import change
from tests.integration.trip_helpers import join
from tests.integration.trip_helpers import make_trip
from tests.integration.trip_helpers import trip_body
from tests.integration.trip_helpers import upload

GPX = b'<gpx><wpt lat="60" lon="10"><name>Cabin</name></wpt></gpx>'
STAY = {"kind": "stay", "title": "Hostel"}


@pytest.fixture
async def ben(make_user: MakeUser, visitor: httpx.AsyncClient) -> httpx.AsyncClient:
    """A third browser, signed in as somebody who may create trips but is in
    none of anna's."""
    await make_user("ben", permissions=["write:trips"])
    await login(visitor, "ben@example.com", "user-password-1")
    return visitor


async def _full_trip(client: httpx.AsyncClient, title: str = "Norway") -> dict[str, Any]:
    """A trip with one element of every kind."""
    trip = await make_trip(client, title, stops=((OSLO, 1), (BERGEN, 1)))
    trip = await change(client, trip, "POST", "/items", STAY)
    trip = await change(client, trip, "POST", "/lists", {"title": "To do"})
    return await change(client, trip, "POST", "/photos", {"file_id": await upload(client)})


# The routes that name a trip and need more than being a viewer, with a body
# they accept.
type Route = tuple[str, str, dict[str, Any] | None]
_EDITOR: list[Route] = [
    ("PUT", "", trip_body()),
    ("POST", "/move", {"start_date": "2027-06-10"}),
    ("POST", "/confirm", None),
    ("DELETE", "/drafts", None),
    ("POST", "/stops", {"place": LONDON}),
    ("PUT", "/stops/order", {"ids": []}),
    ("PUT", "/stops/{stops}", {"place": LONDON}),
    ("DELETE", "/stops/{stops}", None),
    ("PUT", "/legs/{legs}", {"mode": "train"}),
    ("POST", "/route", None),
    ("POST", "/items", STAY),
    ("PUT", "/items/order", {"ids": []}),
    ("PUT", "/days/2027-06-10/order", {"entries": []}),
    ("PUT", "/items/{items}", STAY),
    ("POST", "/items/{items}/confirm", None),
    ("DELETE", "/items/{items}", None),
    ("POST", "/lists", {"title": "x"}),
    ("PUT", "/lists/{lists}", {"title": "x"}),
    ("DELETE", "/lists/{lists}", None),
    ("POST", "/photos", {"file_id": str(uuid4())}),
    ("PUT", "/photos/{photos}", {"caption": "x"}),
    ("DELETE", "/photos/{photos}", None),
]
_OWNER: list[Route] = [
    ("DELETE", "", None),
    ("POST", "/members", {"user_id": str(uuid4())}),
    ("PUT", "/members/{members}", {"role": "viewer"}),
    ("DELETE", "/members/{members}", None),
    ("POST", "/shares", {}),
    ("DELETE", "/shares/{shares}", None),
]
_MEMBER: list[Route] = [
    ("GET", "", None),
    ("GET", "/events", None),
    ("GET", "/export.json", None),
    ("GET", "/export.tri", None),
    ("GET", "/export.gpx", None),
    ("GET", "/export.ics", None),
    ("POST", "/duplicate", {}),
    ("POST", "/leave", None),
]
_INVITED: list[Route] = [("POST", "/accept", None), ("POST", "/decline", None)]


def _fill(path: str, trip: dict[str, Any]) -> str:
    """The path with the ids of the trip's own elements."""
    return re.sub(
        r"\{(\w+)\}", lambda m: trip[m[1]][0]["id"] if trip.get(m[1]) else str(uuid4()), path
    )


async def _allow_links(admin: httpx.AsyncClient, *, on: bool = True) -> None:
    features = (await admin.get(f"{WEB}/settings/features")).json()
    saved = await admin.put(
        f"{WEB}/settings/features", headers=CSRF, json=features | {"public_links": on}
    )
    assert saved.status_code == 200, saved.text


async def _import(client: httpx.AsyncClient, trip: dict[str, Any], data: bytes) -> httpx.Response:
    return await client.post(
        f"{WEB}/trips/{trip['id']}/import-gpx",
        headers=CSRF,
        params={"version": trip["version"]},
        files={"file": ("trip.gpx", data, "application/gpx+xml")},
    )


def test_every_route_of_a_trip_is_covered_here() -> None:
    known = {(m, p) for m, p, _ in _EDITOR + _OWNER + _MEMBER + _INVITED}
    known.add(("POST", "/import-gpx"))
    prefix = f"{WEB}/trips/{{trip_id}}"
    paths = create_app().openapi()["paths"]
    found = {
        (method.upper(), re.sub(r"\{.*?\}", "*", path.removeprefix(prefix)))
        for path, methods in paths.items()
        if path.startswith(prefix)
        for method in methods
    }
    parameter = r"\{.*?\}|\d{4}-\d\d-\d\d"
    assert found == {(m, re.sub(parameter, "*", p)) for m, p in known}


async def test_a_stranger_gets_the_answer_of_an_unknown_trip(
    planner: httpx.AsyncClient, ben: httpx.AsyncClient, admin: httpx.AsyncClient
) -> None:
    await _allow_links(admin)
    trip = await _full_trip(planner)
    for method, path, body in _EDITOR + _OWNER + _MEMBER + _INVITED:
        where = f"/{trip['id']}{_fill(path, trip)}"
        refused = await call(ben, method, where, body, version=trip["version"])
        assert (refused.status_code, refused.json()["code"]) == (404, "TripNotFoundError"), where
    assert (await _import(ben, trip, GPX)).status_code == 404
    leg = {"trip_id": trip["id"], "leg_id": trip["legs"][0]["id"], "category": "fuel"}
    assert (await ben.get(f"{WEB}/maps/places", params=leg)).status_code == 404
    assert (await call(planner, "GET", f"/{trip['id']}")).json() == trip


async def test_a_viewer_reads_and_changes_nothing(
    planner: httpx.AsyncClient, ben: httpx.AsyncClient, admin: httpx.AsyncClient
) -> None:
    await _allow_links(admin)
    trip = await join(planner, await _full_trip(planner), ben, "viewer")
    for method, path, body in _EDITOR + _OWNER:
        where = f"/{trip['id']}{_fill(path, trip)}"
        refused = await call(ben, method, where, body, version=trip["version"])
        assert (refused.status_code, refused.json()["code"]) == (403, "TripRoleError"), where
    assert (await _import(ben, trip, GPX)).status_code == 403
    for path in ("", "/export.tri", "/export.gpx", "/export.ics"):
        assert (await call(ben, "GET", f"/{trip['id']}{path}")).status_code == 200
    assert (await call(ben, "GET", f"/{trip['id']}")).json() == trip


async def test_an_editor_neither_manages_members_nor_sees_links(
    planner: httpx.AsyncClient, ben: httpx.AsyncClient, admin: httpx.AsyncClient
) -> None:
    await _allow_links(admin)
    trip = await change(planner, await _full_trip(planner), "POST", "/shares", {})
    token = trip["shares"][0]["token"]
    trip = await join(planner, trip, ben, "editor")
    assert trip["shares"] == []
    assert token not in (await call(ben, "GET", f"/{trip['id']}")).text
    for method, path, body in _OWNER:
        where = f"/{trip['id']}{_fill(path, trip)}"
        refused = await call(ben, method, where, body, version=trip["version"])
        assert (refused.status_code, refused.json()["code"]) == (403, "TripRoleError"), where


async def test_ids_of_another_trip_do_not_work_in_an_own_one(
    planner: httpx.AsyncClient, ben: httpx.AsyncClient, admin: httpx.AsyncClient
) -> None:
    await _allow_links(admin)
    foreign = await change(planner, await _full_trip(planner), "POST", "/shares", {})
    own = await make_trip(ben, "Mine")
    for method, path, body in _EDITOR + _OWNER:
        if "{" not in path:
            continue
        where = f"/{own['id']}{_fill(path, foreign)}"
        refused = await call(ben, method, where, body, version=own["version"])
        assert (refused.status_code, refused.json()["code"]) == (
            404,
            "TripElementNotFoundError",
        ), where
    item = STAY | {"stop_id": foreign["stops"][0]["id"]}
    refused = await call(ben, "POST", f"/{own['id']}/items", item, version=own["version"])
    assert refused.status_code == 404
    order = {"ids": [foreign["items"][0]["id"]]}
    refused = await call(ben, "PUT", f"/{own['id']}/items/order", order, version=own["version"])
    assert refused.status_code == 404
    entries = {"entries": [{"item_id": foreign["items"][0]["id"]}]}
    where = f"/{own['id']}/days/2027-06-10/order"
    refused = await call(ben, "PUT", where, entries, version=own["version"])
    assert refused.status_code == 404
    leg = {"trip_id": own["id"], "leg_id": foreign["legs"][0]["id"], "category": "fuel"}
    assert (await ben.get(f"{WEB}/maps/places", params=leg)).status_code == 404

    # An unknown entry id only names a new entry, it reaches no other list.
    entry = {"title": "x", "entries": [{"text": "Tent"}]}
    foreign = await change(planner, foreign, "POST", "/lists", entry)
    taken = foreign["lists"][-1]["entries"][0]["id"]
    stolen = {"title": "x", "entries": [{"id": taken, "text": "Mine"}]}
    own = await change(ben, own, "POST", "/lists", stolen)
    assert own["lists"][0]["entries"][0]["id"] != taken
    after = (await call(planner, "GET", f"/{foreign['id']}")).json()
    assert after["lists"][-1]["entries"][0]["text"] == "Tent"


# -- Files -------------------------------------------------------------


async def _status(client: httpx.AsyncClient, file_id: str) -> int:
    return (await client.get(f"{WEB}/files/{file_id}/content")).status_code


async def test_documents_and_photos_open_for_members_only(
    planner: httpx.AsyncClient, ben: httpx.AsyncClient, admin: httpx.AsyncClient
) -> None:
    await _allow_links(admin)
    trip = await make_trip(planner)
    document, photo = await upload(planner), await upload(planner)
    trip = await change(planner, trip, "POST", "/items", STAY | {"document_ids": [document]})
    trip = await change(planner, trip, "POST", "/photos", {"file_id": photo})
    trip = await change(planner, trip, "POST", "/shares", {"include_bookings": True})
    files = (document, photo)
    assert [await _status(ben, f) for f in files] == [404, 404]
    # Administrators are strangers to a trip as well.
    assert [await _status(admin, f) for f in files] == [404, 404]

    public = await ben.get(f"/api/v1/public/trips/{trip['shares'][0]['token']}")
    assert public.status_code == 200
    assert not any(f in public.text for f in files)

    trip = await join(planner, trip, ben, "viewer")
    assert [await _status(ben, f) for f in files] == [200, 200]
    assert (await call(ben, "POST", f"/{trip['id']}/leave")).status_code == 204
    assert [await _status(ben, f) for f in files] == [404, 404]


async def test_nobody_opens_a_file_by_attaching_it_to_an_own_trip(
    planner: httpx.AsyncClient, ben: httpx.AsyncClient
) -> None:
    secret = await upload(planner)
    own = await make_trip(ben, "Mine")
    for path, body in (
        ("/items", STAY | {"document_ids": [secret]}),
        ("/photos", {"file_id": secret}),
    ):
        refused = await call(ben, "POST", f"/{own['id']}{path}", body, version=own["version"])
        assert (refused.status_code, refused.json()["code"]) == (404, "StoredFileNotFoundError")
    assert await _status(ben, secret) == 404


# -- The live stream ---------------------------------------------------


async def test_a_member_hears_of_a_change(
    planner: httpx.AsyncClient,
    ben: httpx.AsyncClient,
    live: InMemoryLivePublisher,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    trip = await join(planner, await make_trip(planner), ben, "viewer")
    listening = asyncio.Event()

    async def first_change(channel: str) -> AsyncIterator[dict[str, Any]]:
        """Ends after one change, since the test client only returns a
        response that is complete."""
        assert channel == f"tripmaker:trip:{trip['id']}"
        queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue()
        live._queues[channel].append(queue)
        listening.set()
        yield await queue.get()

    monkeypatch.setattr(live, "subscribe", first_change)
    async with asyncio.timeout(60):
        stream = asyncio.create_task(call(ben, "GET", f"/{trip['id']}/events"))
        await listening.wait()
        await change(planner, trip, "PUT", "", trip_body("Fjords"))
        response = await stream
    assert response.headers["content-type"].startswith("text/event-stream")
    assert "event: ready" in response.text
    # Only the version travels; the content comes from the trip's own route.
    assert f'data: {{"version": {trip["version"] + 1}}}' in response.text
    assert "Fjords" not in response.text


async def test_a_removed_member_hears_nothing_more(
    planner: httpx.AsyncClient, ben: httpx.AsyncClient, live: InMemoryLivePublisher
) -> None:
    trip = await join(planner, await make_trip(planner), ben, "viewer")
    channel = f"tripmaker:trip:{trip['id']}"
    async with asyncio.timeout(60):
        stream = asyncio.create_task(call(ben, "GET", f"/{trip['id']}/events"))
        while not live._queues.get(channel):  # noqa: ASYNC110
            await asyncio.sleep(0.01)
        whole = (await call(planner, "GET", f"/{trip['id']}")).json()
        guest = next(m for m in whole["members"] if m["role"] == "viewer")
        await change(planner, whole, "DELETE", f"/members/{guest['id']}")
        # The stream ends by itself instead of passing the change on.
        response = await stream
    assert "event: ready" in response.text
    assert "event: change" not in response.text


async def test_every_change_needs_the_current_version(
    planner: httpx.AsyncClient, admin: httpx.AsyncClient
) -> None:
    await _allow_links(admin)
    trip = await _full_trip(planner)
    stale = trip | {"version": trip["version"] - 1}
    for method, path, body in _EDITOR + _OWNER:
        if (method, path) == ("DELETE", ""):
            continue  # Deleting the whole trip asks for no version.
        where = f"/{trip['id']}{_fill(path, trip)}"
        refused = await call(planner, method, where, body, version=stale["version"])
        assert (refused.status_code, refused.json()["code"]) == (409, "TripChangedError"), where
    assert (await _import(planner, stale, GPX)).status_code == 409
    assert (await call(planner, "GET", f"/{trip['id']}")).json() == trip


async def test_a_change_during_a_read_never_mixes_two_versions(
    planner: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    trip = await make_trip(planner, stops=((OSLO, 1), (BERGEN, 1)))
    original = SqlAlchemyTripRepository._children
    changed = False

    async def meanwhile(self: Any, model: Any, *args: Any, **kwargs: Any) -> Any:
        """Somebody adds a stop after the stops were read and before the legs."""
        nonlocal changed
        if model is LegModel and not changed:
            changed = True
            await change(planner, trip, "POST", "/stops", {"place": LONDON})
        return await original(self, model, *args, **kwargs)

    monkeypatch.setattr(SqlAlchemyTripRepository, "_children", meanwhile)
    async with SessionLocal() as db:
        read = await SqlAlchemyTripRepository(db).get_by_public_id(trip["id"])
    assert read is not None
    assert (read.version, len(read.stops), len(read.legs)) == (trip["version"] + 1, 3, 2)


# -- Public links ------------------------------------------------------


async def test_switching_links_off_closes_the_existing_ones(
    planner: httpx.AsyncClient, client: httpx.AsyncClient, admin: httpx.AsyncClient
) -> None:
    await _allow_links(admin)
    trip = await change(planner, await make_trip(planner), "POST", "/shares", {})
    path = f"/api/v1/public/trips/{trip['shares'][0]['token']}"
    assert (await client.get(path)).status_code == 200
    await _allow_links(admin, on=False)
    for closed in (path, f"{path}/map-sources", "/api/v1/public/trips/unknown"):
        gone = await client.get(closed)
        assert (gone.status_code, gone.json()["code"]) == (404, "ShareNotFoundError")


async def test_a_public_link_is_limited_and_leaves_no_trace(
    planner: httpx.AsyncClient,
    client: httpx.AsyncClient,
    admin: httpx.AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await _allow_links(admin)
    trip = await change(planner, await make_trip(planner), "POST", "/shares", {})
    path = f"/api/v1/public/trips/{trip['shares'][0]['token']}"
    client.cookies.clear()
    seen = await client.get(path)
    assert seen.headers["Cache-Control"] == "no-store"
    assert "set-cookie" not in seen.headers
    monkeypatch.setattr("src.platform.const.ANONYMOUS_REQUEST_LIMIT", 1)
    limited = await client.get(path)
    assert (limited.status_code, limited.json()["code"]) == (429, "RateLimitedError")


async def test_a_public_link_leaves_out_what_an_agent_drafted(
    planner: httpx.AsyncClient, client: httpx.AsyncClient, admin: httpx.AsyncClient
) -> None:
    await _allow_links(admin)
    trip = await make_trip(planner, start_date="2027-06-10")
    dinner = {"kind": "food", "title": "Dinner", "booking": {"price": "80"}}
    trip = await change(planner, trip, "POST", "/items", dinner)
    guess = {"kind": "stay", "title": "Guess", "start_date": "2027-07-01"}
    trip = await change(planner, trip, "POST", "/items", guess | {"booking": {"price": "500"}})
    trip = await change(planner, trip, "POST", "/shares", {"include_costs": True})
    async with SessionLocal() as db:
        repo = SqlAlchemyTripRepository(db)
        stored = await repo.get_by_public_id(trip["id"])
        assert stored is not None
        stored.items[1].draft = True
        await repo.save(stored)
        await db.commit()
    public = (await client.get(f"/api/v1/public/trips/{trip['shares'][0]['token']}")).json()
    assert [i["title"] for i in public["items"]] == ["Dinner"]
    assert public["costs"][0]["total"] == "80.00"
    assert public["last_day"] == "2027-06-10"


# -- Values that could harm others -------------------------------------


@pytest.mark.parametrize(
    ("path", "body"),
    [
        ("", trip_body(start_date="9999-12-31")),
        ("/stops", {"place": OSLO, "nights": 1, "arrival_date": "9999-12-31"}),
        ("/items", STAY | {"start_date": "9999-12-31"}),
        ("/move", {"start_date": "0001-01-01"}),
        ("/move", {"start_date": "9999-12-31"}),
    ],
)
async def test_a_date_at_the_end_of_the_calendar_is_refused(
    planner: httpx.AsyncClient, path: str, body: dict[str, Any]
) -> None:
    """Computing the days after it fails, so everybody who has the trip in
    their list could not open the list any more."""
    trip = await make_trip(planner, stops=((OSLO, 1),), start_date="2027-06-10")
    method = "PUT" if path == "" else "POST"
    refused = await call(planner, method, f"/{trip['id']}{path}", body, version=trip["version"])
    assert (refused.status_code, refused.json()["code"]) == (422, "InvalidTripError")
    assert (await call(planner, "GET", "")).status_code == 200


async def test_a_title_cannot_add_headers_or_calendar_lines(planner: httpx.AsyncClient) -> None:
    title = 'x"\r\nSet-Cookie: a=b\r\nBEGIN:VEVENT/../é'
    trip = await make_trip(planner, title, stops=((OSLO, 1),), start_date="2027-06-10")
    for suffix in ("gpx", "ics"):
        exported = await call(planner, "GET", f"/{trip['id']}/export.{suffix}")
        assert exported.status_code == 200
        assert "set-cookie" not in exported.headers
        disposition = exported.headers["Content-Disposition"]
        assert disposition.startswith("attachment; ")
        assert disposition.count('"') == 2 and "/" not in disposition
        assert exported.headers["X-Content-Type-Options"] == "nosniff"
    lines = (await call(planner, "GET", f"/{trip['id']}/export.ics")).text.split("\r\n")
    assert lines.count("BEGIN:VEVENT") == 1


async def test_the_legs_follow_the_order_of_the_stops(
    planner: httpx.AsyncClient,
) -> None:
    trip = await make_trip(planner, stops=((OSLO, 1), (LONDON, 1)))
    # The first leg is replaced, so it gets a younger row than the second.
    trip = (await change(planner, trip, "POST", "/stops", {"place": BERGEN, "position": 0}))["trip"]
    trip = (await change(planner, trip, "POST", "/stops", {"place": LONDON, "position": 1}))["trip"]
    ids = [s["id"] for s in trip["stops"]]
    assert [leg["from_stop_id"] for leg in trip["legs"]] == ids[:-1]


# -- GPX files ---------------------------------------------------------


_LAUGHS = b"".join(b'<!ENTITY l%d "%s">' % (i, b"&l%d;" % (i - 1) * 10) for i in range(1, 10))
_BOMB = (
    b'<?xml version="1.0"?><!DOCTYPE gpx [<!ENTITY l0 "lol">' + _LAUGHS + b"]>"
    b'<gpx><wpt lat="1" lon="1"><name>&l9;</name></wpt></gpx>'
)
_READS_A_FILE = (
    b'<?xml version="1.0"?><!DOCTYPE gpx [<!ENTITY x SYSTEM "file:///etc/passwd">]>'
    b'<gpx><wpt lat="1" lon="1"><name>&x;</name></wpt></gpx>'
)


@pytest.mark.parametrize(
    "data",
    [
        _BOMB,
        _BOMB.decode().encode("utf-16"),
        _READS_A_FILE,
        b'<gpx><wpt lat="1" lon="1"><name>&x;</name></wpt></gpx>',
        b"<gpx>" + b'<wpt lat="1" lon="1"/>' * 201 + b"</gpx>",
        b"",
    ],
    ids=["bomb", "bomb in utf-16", "external entity", "unknown entity", "too many", "empty"],
)
async def test_a_hostile_gpx_file_is_refused(planner: httpx.AsyncClient, data: bytes) -> None:
    trip = await make_trip(planner)
    async with asyncio.timeout(60):
        refused = await _import(planner, trip, data)
    assert (refused.status_code, refused.json()["code"]) == (422, "InvalidGpxError")
    assert (await call(planner, "GET", f"/{trip['id']}")).json()["stops"] == []


async def test_a_huge_gpx_file_is_refused_unread(planner: httpx.AsyncClient) -> None:
    trip = await make_trip(planner)
    huge = GPX.replace(b"Cabin", b"x" * (10 * 1024 * 1024))
    refused = await _import(planner, trip, huge)
    assert (refused.status_code, refused.json()["code"]) == (413, "FileTooLargeError")
