"""Trips through the API: stops and legs, items, members, versions, links."""

import json
import zipfile
from io import BytesIO
from typing import Any

import httpx
import pytest

from src.platform.domain.exceptions import RateLimitedError
from src.trips.adapters.outbound.external.live_updates import InMemoryLivePublisher
from src.trips.domain.exceptions import MapServiceError
from src.trips.domain.exceptions import NoRouteError
from tests.integration.conftest import CSRF
from tests.integration.conftest import WEB
from tests.integration.conftest import FakeMapServices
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


@pytest.fixture
async def friend(make_user: MakeUser, visitor: httpx.AsyncClient) -> httpx.AsyncClient:
    """A third browser, signed in as "ben", who may not create trips."""
    await make_user("ben")
    await login(visitor, "ben@example.com", "user-password-1")
    return visitor


async def _user_id(client: httpx.AsyncClient) -> str:
    return str((await client.get(f"{WEB}/users/me")).json()["id"])


# -- The trip ----------------------------------------------------------


async def test_creating_needs_the_permission_and_the_api_a_session(
    friend: httpx.AsyncClient, client: httpx.AsyncClient
) -> None:
    refused = await call(friend, "POST", "", trip_body())
    assert (refused.status_code, refused.json()["code"]) == (403, "PermissionDeniedError")
    client.cookies.clear()
    assert (await call(client, "GET", "")).status_code == 401


async def test_a_trip_is_edited_under_a_growing_version(
    planner: httpx.AsyncClient, live: InMemoryLivePublisher
) -> None:
    trip = await make_trip(planner, start_date="2027-06-10")
    assert (trip["version"], trip["role"], trip["first_day"]) == (1, "owner", "2027-06-10")
    body = trip_body("Fjords", start_date="2027-06-11", status="planned", currency="nok")
    saved = await change(planner, trip, "PUT", "", body)
    assert (saved["title"], saved["version"], saved["currency"]) == ("Fjords", 2, "NOK")
    assert live.published[-1] == (f"tripmaker:trip:{trip['id']}", {"version": 2})

    stale = await call(planner, "PUT", f"/{trip['id']}", body, version=1)
    assert (stale.status_code, stale.json()["code"]) == (409, "TripChangedError")
    listed = (await call(planner, "GET", "")).json()
    assert [t["title"] for t in listed] == ["Fjords"]


@pytest.mark.parametrize(
    "extra", [{"title": " "}, {"currency": "E1R"}, {"cover_file_id": "0" * 32}]
)
async def test_unusable_values_are_refused(
    planner: httpx.AsyncClient, extra: dict[str, Any]
) -> None:
    refused = await call(planner, "POST", "", trip_body() | extra)
    assert refused.status_code in (404, 422), refused.text


async def test_moving_the_start_moves_everything_dated(planner: httpx.AsyncClient) -> None:
    trip = await make_trip(planner, stops=((OSLO, 2),), start_date="2027-06-10")
    item = {"kind": "activity", "title": "Hike", "start_date": "2027-06-11"}
    trip = await change(planner, trip, "POST", "/items", item)
    moved = await change(planner, trip, "POST", "/move", {"start_date": "2027-06-20"})
    assert moved["stops"][0]["arrives_on"] == "2027-06-20"
    assert moved["items"][0]["start_date"] == "2027-06-21"


async def test_a_location_stays_hidden_on_the_map(planner: httpx.AsyncClient) -> None:
    trip = await make_trip(planner)
    home = {"name": "Vienna Airport", "lat": 48.11, "lon": 16.57, "hidden": True}
    away = {"name": "Rennes Airport", "lat": 48.07, "lon": -1.73}
    ride = {"kind": "transport", "title": "Flight", "place": home, "end_place": away}
    trip = await change(planner, trip, "POST", "/items", ride)
    item = trip["items"][0]
    assert (item["place"]["hidden"], item["end_place"]["hidden"]) == (True, False)


async def test_the_planned_end_needs_a_start_and_moves_with_it(planner: httpx.AsyncClient) -> None:
    for extra in (
        {"end_date": "2027-06-10"},
        {"start_date": "2027-06-10", "end_date": "2027-06-09"},
    ):
        refused = await call(planner, "POST", "", trip_body(**extra))
        assert (refused.status_code, refused.json()["code"]) == (422, "InvalidTripError")
    trip = await make_trip(planner, start_date="2027-06-10", end_date="2027-06-14")
    assert (trip["first_day"], trip["last_day"]) == ("2027-06-10", "2027-06-14")
    moved = await change(planner, trip, "POST", "/move", {"start_date": "2027-07-01"})
    assert moved["end_date"] == "2027-07-05"


async def test_a_copy_leaves_bookings_and_people_behind(planner: httpx.AsyncClient) -> None:
    trip = await make_trip(planner, stops=((OSLO, 1), (BERGEN, 0)), start_date="2027-06-10")
    item = {
        "kind": "stay",
        "title": "Hostel",
        "stop_id": trip["stops"][0]["id"],
        "start_date": "2027-06-10",
        "booking": {"price": "80", "confirmation": "X1"},
    }
    trip = await change(planner, trip, "POST", "/items", item)
    copied = await call(
        planner, "POST", f"/{trip['id']}/duplicate", {"title": "Again", "start_date": "2028-06-10"}
    )
    assert copied.status_code == 201, copied.text
    copy = copied.json()
    assert (copy["title"], copy["status"], len(copy["legs"])) == ("Again", "idea", 1)
    assert copy["items"][0]["booking"] is None
    assert copy["items"][0]["start_date"] == "2028-06-10"
    assert copy["items"][0]["stop_id"] == copy["stops"][0]["id"] != trip["stops"][0]["id"]
    original = (await call(planner, "GET", f"/{trip['id']}")).json()
    assert original["items"][0]["booking"]["confirmation"] == "X1"


async def test_deleting_a_trip_is_for_owners(
    planner: httpx.AsyncClient, friend: httpx.AsyncClient
) -> None:
    trip = await join(planner, await make_trip(planner), friend, "editor")
    assert (await call(friend, "DELETE", f"/{trip['id']}")).status_code == 403
    assert (await call(planner, "DELETE", f"/{trip['id']}")).status_code == 204
    assert (await call(planner, "GET", f"/{trip['id']}")).status_code == 404


# -- Stops and legs ----------------------------------------------------


async def test_stops_are_connected_by_routed_legs(
    planner: httpx.AsyncClient, maps: FakeMapServices
) -> None:
    trip = await make_trip(
        planner, stops=((OSLO, 2), (BERGEN, 1), (LONDON, 0)), start_date="2027-06-10"
    )
    assert [s["place"]["time_zone"] for s in trip["stops"]] == [
        "Europe/Oslo",
        "Europe/Oslo",
        "Europe/London",
    ]
    assert [s["arrives_on"] for s in trip["stops"]] == ["2027-06-10", "2027-06-12", "2027-06-13"]
    assert [leg["source"] for leg in trip["legs"]] == ["routed", "routed"]
    assert trip["legs"][0]["duration_s"] > 0

    ids = [s["id"] for s in trip["stops"]]
    maps.calls.clear()
    turned = (await change(planner, trip, "PUT", "/stops/order", {"ids": ids[::-1]}))["trip"]
    assert [s["id"] for s in turned["stops"]] == ids[::-1]
    assert maps.calls == ["route", "route"]
    refused = await call(
        planner, "PUT", f"/{trip['id']}/stops/order", {"ids": ids[:2]}, version=turned["version"]
    )
    assert refused.status_code == 422


async def test_a_stop_can_be_inserted_changed_and_deleted(planner: httpx.AsyncClient) -> None:
    trip = await make_trip(planner, stops=((OSLO, 1), (LONDON, 1)))
    body = {"place": BERGEN, "nights": 1, "position": 1}
    trip = (await change(planner, trip, "POST", "/stops", body))["trip"]
    assert [s["place"]["name"] for s in trip["stops"]] == ["Oslo", "Bergen", "London"]
    bergen = trip["stops"][1]["id"]
    item = {"kind": "food", "title": "Fish market", "stop_id": bergen}
    trip = await change(planner, trip, "POST", "/items", item)
    leg = trip["legs"][0]["id"]
    renamed = {"place": BERGEN | {"name": "Bryggen"}, "nights": 4}
    trip = (await change(planner, trip, "PUT", f"/stops/{bergen}", renamed))["trip"]
    assert (trip["stops"][1]["place"]["name"], trip["stops"][1]["nights"]) == ("Bryggen", 4)
    assert trip["legs"][0]["id"] == leg
    trip = (await change(planner, trip, "DELETE", f"/stops/{bergen}"))["trip"]
    assert len(trip["legs"]) == 1
    # What was planned there is not lost.
    assert (trip["items"][0]["title"], trip["items"][0]["stop_id"]) == ("Fish market", None)
    gone = await call(planner, "DELETE", f"/{trip['id']}/stops/{bergen}", version=trip["version"])
    assert (gone.status_code, gone.json()["code"]) == (404, "TripElementNotFoundError")


async def test_a_leg_takes_typed_values_and_another_mode(planner: httpx.AsyncClient) -> None:
    trip = await make_trip(planner, stops=((OSLO, 1), (BERGEN, 1)), start_date="2027-06-10")
    leg = f"/legs/{trip['legs'][0]['id']}"
    ferry = {"mode": "ferry", "distance_m": 400000, "duration_s": 36000, "days": 1}
    trip = (await change(planner, trip, "PUT", leg, ferry))["trip"]
    assert (trip["legs"][0]["source"], trip["legs"][0]["duration_s"]) == ("typed", 36000)
    assert trip["stops"][1]["arrives_on"] == "2027-06-12"
    trip = (await change(planner, trip, "PUT", leg, {"mode": "train"}))["trip"]
    assert (trip["legs"][0]["source"], trip["legs"][0]["duration_s"]) == ("straight", None)
    trip = (await change(planner, trip, "PUT", leg, {"mode": "drive", "via": [LONDON]}))["trip"]
    assert trip["legs"][0]["source"] == "routed"
    assert [-0.1276, 51.5072] in trip["legs"][0]["geometry"]


@pytest.mark.parametrize(
    ("error", "problem"),
    [
        (NoRouteError("no"), "no_route"),
        (MapServiceError("down"), "unavailable"),
        (RateLimitedError("later"), "limit"),
    ],
)
async def test_a_failing_route_service_never_blocks_the_plan(
    planner: httpx.AsyncClient, maps: FakeMapServices, error: Exception, problem: str
) -> None:
    maps.error = error
    trip = await make_trip(planner, stops=((OSLO, 1),))
    answer = await change(planner, trip, "POST", "/stops", {"place": BERGEN})
    assert answer["problem"] == problem
    assert answer["trip"]["legs"][0]["source"] == "straight"
    maps.error = None
    routed = await change(planner, answer["trip"], "POST", "/route")
    assert routed["problem"] is None
    assert routed["trip"]["legs"][0]["source"] == "routed"


async def test_without_a_service_legs_are_straight_lines(
    planner: httpx.AsyncClient, maps: FakeMapServices
) -> None:
    maps.configured = False
    trip = await make_trip(planner, stops=((OSLO, 1), (BERGEN, 0)))
    assert trip["legs"][0]["source"] == "straight"
    assert trip["legs"][0]["distance_m"] == pytest.approx(305_000, rel=0.01)


# -- Items -------------------------------------------------------------


async def test_an_item_with_booking_and_document(planner: httpx.AsyncClient) -> None:
    trip = await make_trip(planner, stops=((OSLO, 2),), start_date="2027-06-10")
    assert [h["kind"] for h in trip["hints"]] == ["night_without_stay"]
    document = await upload(planner)
    body = {
        "kind": "stay",
        "subtype": "hostel",
        "title": "Harbour Hostel",
        "stop_id": trip["stops"][0]["id"],
        "start_date": "2027-06-10",
        "start_time": "15:00",
        "end_date": "2027-06-12",
        "details": {"check_in_from": "15:00", "guests": 2},
        "booking": {
            "status": "booked",
            "price": "120.50",
            "cancel_until": "2027-06-01T18:00:00",
            "confirmation": "ABC",
        },
        "document_ids": [document],
    }
    trip = await change(planner, trip, "POST", "/items", body)
    item = trip["items"][0]
    assert (item["start_time"], item["start_zone"]) == ("15:00:00", "Europe/Oslo")
    assert item["booking"]["cancel_until"] == "2027-06-01T18:00:00"
    assert [d["id"] for d in item["documents"]] == [document]
    assert trip["hints"] == []
    assert trip["costs"] == [
        {"currency": "EUR", "total": "120.50", "booked": "120.50", "paid": "0"}
    ]
    rows = (await call(planner, "GET", "/bookings")).json()
    assert [(r["title"], r["place_name"]) for r in rows] == [("Harbour Hostel", "Oslo")]

    changed = {"kind": "stay", "title": "Harbour Hostel", "document_ids": []}
    trip = await change(planner, trip, "PUT", f"/items/{item['id']}", changed)
    assert (trip["items"][0]["booking"], trip["items"][0]["documents"]) == (None, [])
    trip = await change(planner, trip, "DELETE", f"/items/{item['id']}")
    assert trip["items"] == []


@pytest.mark.parametrize(
    "extra",
    [
        {"subtype": "ferry"},
        {"details": {"seat": "1"}},
        {"url": "javascript:alert(1)"},
        {"start_time": "10:00"},
        {"stop_id": "00000000-0000-0000-0000-000000000000"},
        {"booking": {"price": "-1"}},
    ],
)
async def test_an_unusable_item_is_refused(
    planner: httpx.AsyncClient, extra: dict[str, Any]
) -> None:
    trip = await make_trip(planner)
    body = {"kind": "stay", "title": "x"} | extra
    refused = await call(planner, "POST", f"/{trip['id']}/items", body, version=1)
    assert refused.status_code in (404, 422), refused.text
    assert (await call(planner, "GET", f"/{trip['id']}")).json()["version"] == 1


async def test_reordering_some_items_leaves_the_others_in_place(
    planner: httpx.AsyncClient,
) -> None:
    trip = await make_trip(planner)
    for title in "abcd":
        trip = await change(planner, trip, "POST", "/items", {"kind": "note", "title": title})
    ids = {i["title"]: i["id"] for i in trip["items"]}
    order = {"ids": [ids["d"], ids["b"]]}
    trip = await change(planner, trip, "PUT", "/items/order", order)
    assert [i["title"] for i in trip["items"]] == ["a", "d", "c", "b"]


async def test_a_day_keeps_the_order_it_was_given(planner: httpx.AsyncClient) -> None:
    trip = await make_trip(planner, start_date="2027-06-10")
    car = {"kind": "rental", "title": "Car", "start_date": "2027-06-10", "end_date": "2027-06-12"}
    sight = {"kind": "activity", "title": "Sight", "start_date": "2027-06-12"}
    trip = await change(planner, trip, "POST", "/items", car)
    trip = await change(planner, trip, "POST", "/items", sight)
    ids = {i["title"]: i["id"] for i in trip["items"]}

    def positions(value: dict[str, Any]) -> dict[str, tuple[int | None, int | None]]:
        return {i["title"]: (i["day_position"], i["end_day_position"]) for i in value["items"]}

    assert positions(trip) == {"Car": (None, None), "Sight": (None, None)}
    order = [{"item_id": ids["Sight"]}, {"item_id": ids["Car"], "end": True}]
    trip = await change(planner, trip, "PUT", "/days/2027-06-12/order", {"entries": order})
    assert positions(trip) == {"Car": (None, 1), "Sight": (0, None)}

    # The start of the car is on another day, and nothing stands twice.
    for wrong in ([{"item_id": ids["Car"]}], [order[0], order[0]]):
        path = f"/{trip['id']}/days/2027-06-12/order"
        refused = await call(planner, "PUT", path, {"entries": wrong}, version=trip["version"])
        assert (refused.status_code, refused.json()["code"]) == (422, "InvalidTripError")

    exported = await call(planner, "GET", f"/{trip['id']}/export.json")
    assert positions((await _import(planner, exported.content)).json()) == positions(trip)
    trip = await change(planner, trip, "POST", "/move", {"start_date": "2027-07-10"})
    assert positions(trip) == {"Car": (None, 1), "Sight": (0, None)}
    later = sight | {"start_date": "2027-07-13"}
    trip = await change(planner, trip, "PUT", f"/items/{ids['Sight']}", later)
    assert positions(trip) == {"Car": (None, 1), "Sight": (None, None)}


async def test_lists_and_photos(planner: httpx.AsyncClient) -> None:
    trip = await make_trip(planner)
    packing = {"title": "Packing", "kind": "packing", "entries": [{"text": "Tent"}, {"text": " "}]}
    trip = await change(planner, trip, "POST", "/lists", packing)
    entry = trip["lists"][0]["entries"][0]
    packing["entries"] = [{"text": "Stove"}, {"id": entry["id"], "text": "Tent", "done": True}]
    trip = await change(planner, trip, "PUT", f"/lists/{trip['lists'][0]['id']}", packing)
    entries = trip["lists"][0]["entries"]
    assert [(e["text"], e["done"]) for e in entries] == [("Stove", False), ("Tent", True)]
    assert entries[1]["id"] == entry["id"]
    trip = await change(planner, trip, "DELETE", f"/lists/{trip['lists'][0]['id']}")
    assert trip["lists"] == []

    photo = {"file_id": await upload(planner), "day": "2027-06-10", "caption": "Fjord"}
    trip = await change(planner, trip, "POST", "/photos", photo)
    path = f"/photos/{trip['photos'][0]['id']}"
    trip = await change(planner, trip, "PUT", path, {"caption": "The fjord"})
    assert (trip["photos"][0]["caption"], trip["photos"][0]["day"]) == ("The fjord", None)
    assert (await change(planner, trip, "DELETE", path))["photos"] == []


# -- Members -----------------------------------------------------------


async def test_an_invitation_shows_the_trip_only_after_accepting(
    planner: httpx.AsyncClient, friend: httpx.AsyncClient, admin: httpx.AsyncClient
) -> None:
    trip = await make_trip(planner, start_date="2027-06-10")
    path = f"/{trip['id']}"
    assert (await call(friend, "GET", path)).status_code == 404
    body = {"user_id": await _user_id(friend), "role": "viewer"}
    trip = await change(planner, trip, "POST", "/members", body)
    again = await call(planner, "POST", f"{path}/members", body, version=trip["version"])
    assert (again.status_code, again.json()["code"]) == (409, "MemberExistsError")
    assert (await call(friend, "GET", path)).status_code == 404
    assert (await call(friend, "GET", "")).json() == []
    invited = (await call(friend, "GET", "/invitations")).json()
    assert [(i["title"], i["invited_by"], i["role"]) for i in invited] == [
        ("Norway", "Anna", "viewer")
    ]

    assert (await call(friend, "POST", f"{path}/accept")).json()["role"] == "viewer"
    assert (await call(friend, "GET", "/invitations")).json() == []
    version = trip["version"] + 1
    refused = await call(friend, "PUT", path, trip_body(), version=version)
    assert (refused.status_code, refused.json()["code"]) == (403, "TripRoleError")
    # Private means private, for administrators as well.
    assert (await call(admin, "GET", path)).status_code == 404

    assert (await call(friend, "POST", f"{path}/leave")).status_code == 204
    assert (await call(friend, "GET", path)).status_code == 404


async def test_declining_an_invitation(
    planner: httpx.AsyncClient, friend: httpx.AsyncClient
) -> None:
    trip = await make_trip(planner)
    trip = await change(planner, trip, "POST", "/members", {"user_id": await _user_id(friend)})
    assert (await call(friend, "POST", f"/{trip['id']}/decline")).status_code == 204
    assert (await call(friend, "POST", f"/{trip['id']}/accept")).status_code == 404
    assert len((await call(planner, "GET", f"/{trip['id']}")).json()["members"]) == 1


async def test_a_trip_keeps_an_owner_and_a_group_canjoin(
    planner: httpx.AsyncClient, friend: httpx.AsyncClient, admin: httpx.AsyncClient
) -> None:
    trip = await make_trip(planner)
    own = f"/members/{trip['members'][0]['id']}"
    for method, body in (("PUT", {"role": "editor"}), ("DELETE", None)):
        refused = await call(planner, method, f"/{trip['id']}{own}", body, version=1)
        assert (refused.status_code, refused.json()["code"]) == (409, "LastOwnerError")
    assert (await call(planner, "POST", f"/{trip['id']}/leave")).status_code == 409

    group = await admin.post(
        f"{WEB}/groups",
        headers=CSRF,
        json={"name": "Crew", "description": "", "permissions": []},
    )
    assert group.status_code == 201, group.text
    added = await admin.patch(
        f"{WEB}/groups/{group.json()['id']}",
        headers=CSRF,
        json={"member_ids": [await _user_id(friend)]},
    )
    assert added.status_code == 200, added.text
    body = {"group_id": group.json()["id"], "role": "editor"}
    trip = await change(planner, trip, "POST", "/members", body)
    assert [m["name"] for m in trip["members"]] == ["Anna", "Crew"]
    assert (await call(friend, "GET", f"/{trip['id']}")).json()["role"] == "editor"
    both = body | {"user_id": await _user_id(friend)}
    refused = await call(planner, "POST", f"/{trip['id']}/members", both, version=trip["version"])
    assert refused.status_code == 422


# -- Files -------------------------------------------------------------


async def test_the_files_of_a_trip_open_for_its_members_only(
    planner: httpx.AsyncClient, friend: httpx.AsyncClient
) -> None:
    cover = await upload(planner)
    trip = await make_trip(planner, cover_file_id=cover)
    path = f"{WEB}/files/{cover}/content"
    assert (await friend.get(path)).status_code == 404
    trip = await join(planner, trip, friend, "editor")
    assert (await friend.get(path)).status_code == 200
    # An editor keeps a file the trip already holds, but cannot attach one
    # they may not read.
    trip = await change(friend, trip, "PUT", "", trip_body(cover_file_id=cover))
    secret = await upload(planner)
    refused = await call(
        friend,
        "PUT",
        f"/{trip['id']}",
        trip_body(cover_file_id=secret),
        version=trip["version"],
    )
    assert refused.status_code == 404


# -- Trips open to everybody signed in ---------------------------------


async def test_an_open_trip_shows_its_plan_but_not_its_bookings_to_others(
    planner: httpx.AsyncClient, friend: httpx.AsyncClient
) -> None:
    cover, document = await upload(planner), await upload(planner)
    trip = await make_trip(planner, stops=((OSLO, 1),), cover_file_id=cover)
    booking = {"price": "80", "confirmation": "SECRET", "status": "booked", "contact": "+47 1"}
    item = {"kind": "stay", "title": "Hostel", "booking": booking, "document_ids": [document]}
    trip = await change(planner, trip, "POST", "/items", item)
    path = f"/{trip['id']}"
    assert trip["visibility"] == "private"
    assert (await call(friend, "GET", path)).status_code == 404

    body = trip_body(cover_file_id=cover, visibility="instance")
    trip = await change(planner, trip, "PUT", "", body)
    seen = await call(friend, "GET", path)
    assert seen.status_code == 200, seen.text
    for private in ("SECRET", "+47", "80.00", document):
        assert private not in seen.text
    shown = seen.json()
    assert (shown["role"], shown["costs"], shown["shares"]) == (None, [], [])
    assert shown["items"][0]["booking"]["status"] == "booked"
    assert (await friend.get(f"{WEB}/files/{cover}/content")).status_code == 200
    assert (await friend.get(f"{WEB}/files/{document}/content")).status_code == 404
    exported = await call(friend, "GET", f"{path}/export.json")
    assert exported.status_code == 200 and "SECRET" not in exported.text

    assert [t["id"] for t in (await call(friend, "GET", "/open")).json()] == [trip["id"]]
    assert (await call(friend, "GET", "")).json() == []
    assert (await call(planner, "GET", "/open")).json() == []
    # Nothing a visitor or an invited person does may store their reduced copy.
    refused = await call(friend, "PUT", path, body, version=trip["version"])
    assert (refused.status_code, refused.json()["code"]) == (403, "TripRoleError")
    invitation = {"user_id": await _user_id(friend), "role": "viewer"}
    trip = await change(planner, trip, "POST", "/members", invitation)
    assert (await call(friend, "POST", f"{path}/leave")).status_code == 403
    kept = (await call(planner, "GET", path)).json()["items"][0]
    assert (kept["booking"]["confirmation"], len(kept["documents"])) == ("SECRET", 1)


async def test_only_an_owner_decides_who_sees_a_trip(
    planner: httpx.AsyncClient, friend: httpx.AsyncClient
) -> None:
    trip = await join(planner, await make_trip(planner), friend, "editor")
    body = trip_body(visibility="instance")
    refused = await call(friend, "PUT", f"/{trip['id']}", body, version=trip["version"])
    assert (refused.status_code, refused.json()["code"]) == (403, "TripRoleError")
    trip = await change(planner, trip, "PUT", "", body)
    trip = await change(friend, trip, "PUT", "", trip_body("Renamed"))
    assert (trip["title"], trip["visibility"]) == ("Renamed", "instance")


async def test_the_instance_sets_the_visibility_of_new_trips(
    planner: httpx.AsyncClient, admin: httpx.AsyncClient
) -> None:
    async def privacy(default: str, choice: bool) -> None:
        settings = {"default_trip_visibility": default, "users_may_change_visibility": choice}
        saved = await admin.put(f"{WEB}/settings/privacy", headers=CSRF, json=settings)
        assert saved.status_code == 200, saved.text
        assert (await planner.get(f"{WEB}/settings/privacy")).json() == settings

    before = await make_trip(planner)
    await privacy("instance", True)
    assert (await make_trip(planner))["visibility"] == "instance"
    assert (await make_trip(planner, visibility="private"))["visibility"] == "private"
    kept = (await call(planner, "GET", f"/{before['id']}")).json()
    assert kept["visibility"] == "private"

    await privacy("instance", False)
    assert (await make_trip(planner, visibility="private"))["visibility"] == "instance"
    # A trip its owner wrote for themselves is never opened by a save.
    saved = await change(planner, before, "PUT", "", trip_body(visibility="instance"))
    assert saved["visibility"] == "private"
    opened = await make_trip(planner)
    await privacy("private", False)
    assert (await change(planner, opened, "PUT", "", trip_body()))["visibility"] == "private"
    refused = await planner.put(
        f"{WEB}/settings/privacy",
        headers=CSRF,
        json={"default_trip_visibility": "private", "users_may_change_visibility": True},
    )
    assert refused.status_code == 403


# -- Public links ------------------------------------------------------


async def _allow_links(admin: httpx.AsyncClient) -> None:
    features = (await admin.get(f"{WEB}/settings/features")).json()
    saved = await admin.put(
        f"{WEB}/settings/features", headers=CSRF, json=features | {"public_links": True}
    )
    assert saved.status_code == 200, saved.text


async def test_a_public_link_shows_the_plan_without_private_details(
    planner: httpx.AsyncClient, admin: httpx.AsyncClient, friend: httpx.AsyncClient
) -> None:
    trip = await make_trip(planner, stops=((OSLO, 1),))
    stop = trip["stops"][0]
    body = {"place": OSLO, "nights": 1, "note": "Key under the mat"}
    trip = (await change(planner, trip, "PUT", f"/stops/{stop['id']}", body))["trip"]
    booking = {"price": "80", "confirmation": "SECRET", "status": "booked", "contact": "+47 1"}
    item = {"kind": "stay", "title": "Hostel", "note": "Room 7", "booking": booking}
    trip = await change(planner, trip, "POST", "/items", item)
    off = await call(planner, "POST", f"/{trip['id']}/shares", {}, version=trip["version"])
    assert (off.status_code, off.json()["code"]) == (403, "PublicLinksDisabledError")

    await _allow_links(admin)
    trip = await change(planner, trip, "POST", "/shares", {})
    share = trip["shares"][0]
    friend.cookies.clear()
    path = f"/api/v1/public/trips/{share['token']}"
    public = await friend.get(path)
    assert public.status_code == 200, public.text
    assert public.headers["X-Robots-Tag"] == "noindex"
    for private in ("SECRET", "Room 7", "Key under", "+47", "Anna", share["token"]):
        assert private not in public.text
    shown = public.json()["items"][0]
    assert (shown["booking_status"], shown["price"], public.json()["costs"]) == (None, None, [])
    assert (await friend.get(f"{path}/map-sources")).status_code == 200

    trip = await change(planner, trip, "DELETE", f"/shares/{share['id']}")
    gone = await friend.get(path)
    assert (gone.status_code, gone.json()["code"]) == (404, "ShareNotFoundError")


async def test_an_expired_link_is_closed_and_costs_are_a_choice(
    planner: httpx.AsyncClient, admin: httpx.AsyncClient
) -> None:
    await _allow_links(admin)
    trip = await make_trip(planner)
    item = {"kind": "food", "title": "Dinner", "booking": {"price": "80"}}
    trip = await change(planner, trip, "POST", "/items", item)
    old = {"expires_at": "2020-01-01T00:00:00Z"}
    trip = await change(planner, trip, "POST", "/shares", old)
    trip = await change(planner, trip, "POST", "/shares", {"include_costs": True})
    expired, open_link = (f"/api/v1/public/trips/{s['token']}" for s in trip["shares"])
    assert (await planner.get(expired)).status_code == 404
    assert (await planner.get(open_link)).json()["costs"][0]["total"] == "80.00"


# -- Export and import -------------------------------------------------


async def test_gpx_and_ics(planner: httpx.AsyncClient) -> None:
    trip = await make_trip(planner, stops=((OSLO, 1), (BERGEN, 0)), start_date="2027-06-10")
    gpx = await call(planner, "GET", f"/{trip['id']}/export.gpx")
    assert gpx.status_code == 200
    assert "Norway.gpx" in gpx.headers["Content-Disposition"]
    ics = await call(planner, "GET", f"/{trip['id']}/export.ics")
    assert ics.text.startswith("BEGIN:VCALENDAR\r\n")

    other = await make_trip(planner, "Copy")
    imported = await planner.post(
        f"{WEB}/trips/{other['id']}/import-gpx",
        headers=CSRF,
        params={"version": 1},
        files={"file": ("trip.gpx", gpx.content, "application/gpx+xml")},
    )
    assert imported.status_code == 200, imported.text
    assert [s["place"]["name"] for s in imported.json()["trip"]["stops"]] == ["Oslo", "Bergen"]


async def _import(client: httpx.AsyncClient, content: bytes | str) -> httpx.Response:
    return await client.post(
        f"{WEB}/trips/import",
        headers=CSRF,
        files={"file": ("trip.json", content, "application/json")},
    )


def _content(value: Any) -> Any:
    """The content of a trip file without the moment of its export."""
    return {k: v for k, v in value.items() if k != "exported_at"}


async def test_a_trip_file_brings_the_whole_plan_back(planner: httpx.AsyncClient) -> None:
    trip = await make_trip(
        planner, stops=((OSLO, 2), (BERGEN, 1)), start_date="2027-06-10", end_date="2027-06-14"
    )
    leg = {"mode": "train", "distance_m": 460_000, "duration_s": 24_000, "note": "Window seat"}
    routed = await change(planner, trip, "PUT", f"/legs/{trip['legs'][0]['id']}", leg)
    stay = {
        "kind": "stay",
        "title": "Harbour hotel",
        "stop_id": trip["stops"][1]["id"],
        "place": BERGEN,
        "start_date": "2027-06-12",
        "end_date": "2027-06-13",
        "details": {"check_in_from": "15:00"},
        "booking": {"status": "booked", "confirmation": "ABC123", "price": "80.00"},
    }
    trip = await change(planner, routed["trip"], "POST", "/items", stay)
    packing = {"title": "Packing", "kind": "packing", "entries": [{"text": "Tent", "done": True}]}
    trip = await change(planner, trip, "POST", "/lists", packing)

    exported = await call(planner, "GET", f"/{trip['id']}/export.json")
    assert exported.status_code == 200, exported.text
    assert "Norway.trip.json" in exported.headers["Content-Disposition"]
    imported = await _import(planner, exported.content)
    assert imported.status_code == 201, imported.text
    copy = imported.json()

    assert copy["id"] != trip["id"]
    assert copy["items"][0]["stop_id"] == copy["stops"][1]["id"] != trip["stops"][1]["id"]
    assert copy["items"][0]["booking"]["confirmation"] == "ABC123"
    assert (copy["legs"][0]["source"], copy["legs"][0]["duration_s"]) == ("typed", 24_000)
    assert copy["lists"][0]["entries"][0]["done"] is True
    again = await call(planner, "GET", f"/{copy['id']}/export.json")
    assert _content(again.json()) == _content(exported.json())


async def test_an_import_takes_no_endless_routes(planner: httpx.AsyncClient) -> None:
    trip = await make_trip(planner, stops=((OSLO, 1), (BERGEN, 1), (LONDON, 1)))
    content = (await call(planner, "GET", f"/{trip['id']}/export.json")).json()
    for leg in content["legs"]:
        leg |= {"source": "routed", "geometry": [[10.0, 60.0]] * 120_000}
    refused = await _import(planner, json.dumps(content).encode())
    assert (refused.status_code, refused.json()["code"]) == (422, "InvalidTripFileError")


@pytest.mark.parametrize(
    ("limit", "path", "body"),
    [
        ("plan_route.MAX_STOPS", "/stops", {"place": OSLO}),
        ("plan_items.MAX_ITEMS", "/items", {"kind": "note", "title": "x"}),
        ("plan_items.MAX_LISTS", "/lists", {"title": "x"}),
    ],
)
async def test_a_trip_has_limits(
    planner: httpx.AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
    limit: str,
    path: str,
    body: dict[str, Any],
) -> None:
    monkeypatch.setattr(f"src.trips.application.use_cases.trips.{limit}", 1)
    trip = await make_trip(planner)
    first = await call(planner, "POST", f"/{trip['id']}{path}", body, version=trip["version"])
    assert first.status_code == 200, first.text
    trip = (await call(planner, "GET", f"/{trip['id']}")).json()
    refused = await call(planner, "POST", f"/{trip['id']}{path}", body, version=trip["version"])
    assert (refused.status_code, refused.json()["code"]) == (422, "InvalidTripError")


async def test_a_nul_character_is_refused(planner: httpx.AsyncClient) -> None:
    assert (await call(planner, "POST", "", trip_body("a\0b"))).status_code == 422
    trip = await make_trip(planner)
    note = {"kind": "note", "title": "x", "details": {"a": "\0"}}
    refused = await call(planner, "POST", f"/{trip['id']}/items", note, version=trip["version"])
    assert refused.status_code == 422


async def test_importing_needs_the_permission(
    planner: httpx.AsyncClient, friend: httpx.AsyncClient
) -> None:
    trip = await make_trip(planner)
    content = (await call(planner, "GET", f"/{trip['id']}/export.json")).content
    refused = await _import(friend, content)
    assert (refused.status_code, refused.json()["code"]) == (403, "PermissionDeniedError")


@pytest.mark.parametrize(
    "content",
    [
        "not json",
        "[]",
        '{"format": "trip", "version": 2, "trip": {"title": "A", "currency": "EUR"}}',
        '{"format": "trip", "version": 1, "trip": {"title": "A\\u0000", "currency": "EUR"}}',
        '{"format": "trip", "version": 1, "trip": {"title": "A", "currency": "E1R"}}',
        '{"format": "trip", "version": 1, "trip": {"title": "A", "currency": "EUR"},'
        ' "items": [{"kind": "note", "title": "Lost", "stop": 0}]}',
        '{"format": "trip", "version": 1, "trip": {"title": "A", "currency": "EUR"},'
        ' "legs": [{"mode": "drive"}]}',
        '{"format": "trip", "version": 1, "trip": {"title": "A", "currency": "EUR"},'
        ' "items": [{"kind": "area", "title": "B", "details": {"shape": [[1'
        + "0" * 400
        + ", 1], [1, 1], [2, 2]]}}]}",
    ],
)
async def test_a_broken_trip_file_is_refused(planner: httpx.AsyncClient, content: str) -> None:
    refused = await _import(planner, content)
    assert (refused.status_code, refused.json()["code"]) == (422, "InvalidTripFileError")
    assert (await call(planner, "GET", "")).json() == []


# -- The .tri file -----------------------------------------------------


async def _with_files(planner: httpx.AsyncClient) -> dict[str, Any]:
    """A trip with a cover, a photo and an item with a picture and a PDF."""
    cover, photo, ticket = [await upload(planner) for _ in range(3)]
    pdf = await planner.post(
        f"{WEB}/files",
        headers=CSRF,
        files={"file": ("Ticket.pdf", b"%PDF-1.7 ticket", "application/pdf")},
    )
    assert pdf.status_code == 201, pdf.text
    trip = await make_trip(planner, stops=((OSLO, 1),), cover_file_id=cover)
    picture = {"file_id": photo, "day": "2027-06-10", "caption": "Harbour"}
    trip = await change(planner, trip, "POST", "/photos", picture)
    item = {"kind": "stay", "title": "Hostel", "document_ids": [ticket, pdf.json()["id"]]}
    return await change(planner, trip, "POST", "/items", item)


def _zip(entries: dict[str, bytes]) -> bytes:
    target = BytesIO()
    with zipfile.ZipFile(target, "w") as archive:
        for name, data in entries.items():
            archive.writestr(name, data)
    return target.getvalue()


async def test_a_tri_file_brings_photos_and_documents_back(planner: httpx.AsyncClient) -> None:
    trip = await _with_files(planner)
    exported = await call(planner, "GET", f"/{trip['id']}/export.tri")
    assert exported.status_code == 200, exported.text
    assert "Norway.tri" in exported.headers["Content-Disposition"]
    imported = await _import(planner, exported.content)
    assert imported.status_code == 201, imported.text
    copy = imported.json()

    assert (copy["photos"][0]["caption"], copy["photos"][0]["day"]) == ("Harbour", "2027-06-10")
    documents = copy["items"][0]["documents"]
    assert [d["content_type"] for d in documents] == ["image/webp", "application/pdf"]
    assert documents[1]["file_name"] == "Ticket.pdf"
    # The copy has files of its own, so deleting the original takes none.
    originals = {trip["cover_file_id"], trip["photos"][0]["file_id"]}
    originals |= {d["id"] for d in trip["items"][0]["documents"]}
    copies = {copy["cover_file_id"], copy["photos"][0]["file_id"], *(d["id"] for d in documents)}
    assert len(copies) == 4 and not copies & originals
    content = await planner.get(f"{WEB}/files/{documents[1]['id']}/content")
    assert content.content == b"%PDF-1.7 ticket"


async def test_a_visitor_exports_no_document(
    planner: httpx.AsyncClient, friend: httpx.AsyncClient
) -> None:
    trip = await _with_files(planner)
    await change(planner, trip, "PUT", "", trip_body(visibility="instance"))
    exported = await call(friend, "GET", f"/{trip['id']}/export.tri")
    assert exported.status_code == 200, exported.text
    with zipfile.ZipFile(BytesIO(exported.content)) as archive:
        assert not any(name.endswith(".pdf") for name in archive.namelist())
        assert json.loads(archive.read("trip.json"))["items"][0]["documents"] == []


TRI = {"format": "trip", "version": 1, "trip": {"title": "A", "currency": "EUR"}}
LISTED = {"files": {"files/1.pdf": {"name": "1.pdf", "content_type": "application/pdf"}}}


@pytest.mark.parametrize(
    "entries",
    [
        {"other.txt": b"x"},
        {"trip.json": b"no json"},
        # Named, but neither listed nor in the archive.
        {"trip.json": json.dumps(TRI | {"cover": "files/1.pdf"}).encode()},
        {"trip.json": json.dumps(TRI | LISTED | {"cover": "files/1.pdf"}).encode()},
        # No PDF, and a PDF is no photo.
        {
            "trip.json": json.dumps(TRI | LISTED | {"cover": "files/1.pdf"}).encode(),
            "files/1.pdf": b"<html>",
        },
        {
            "trip.json": json.dumps(TRI | LISTED | {"cover": "files/1.pdf"}).encode(),
            "files/1.pdf": b"%PDF-1.7",
        },
    ],
)
async def test_a_broken_tri_file_is_refused(
    planner: httpx.AsyncClient, entries: dict[str, bytes]
) -> None:
    refused = await _import(planner, _zip(entries))
    assert (refused.status_code, refused.json()["code"]) == (422, "InvalidTripFileError")
    assert (await call(planner, "GET", "")).json() == []


async def test_a_tri_file_that_unpacks_to_too_much_is_refused(
    planner: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    trip = await _with_files(planner)
    whole = (await call(planner, "GET", f"/{trip['id']}/export.tri")).content
    assert (await _import(planner, whole[:-200])).status_code == 422
    limits = "src.trips.adapters.inbound.api.trip_archive"
    monkeypatch.setattr(f"{limits}.MAX_IMAGE_UPLOAD_BYTES", 10)
    assert (await _import(planner, whole)).json()["code"] == "InvalidTripFileError"
    monkeypatch.setattr(f"{limits}.MAX_FILES_BYTES", 10)
    refused = await call(planner, "GET", f"/{trip['id']}/export.tri")
    assert (refused.status_code, refused.json()["code"]) == (413, "FileTooLargeError")
