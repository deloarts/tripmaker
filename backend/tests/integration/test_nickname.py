"""The nickname on the own profile: it is shown to others instead of the full
name only while the user chose to go by it, and an empty nickname falls back
to the full name."""

import httpx

from tests.integration.conftest import CSRF
from tests.integration.conftest import WEB
from tests.integration.trip_helpers import make_trip


async def _names_seen(
    admin: httpx.AsyncClient, planner: httpx.AsyncClient, trip_id: str
) -> tuple[str, str]:
    """The planner's name in the trip and in the people directory."""
    member = (await planner.get(f"{WEB}/trips/{trip_id}")).json()["members"][0]
    directory = (await admin.get(f"{WEB}/users/directory")).json()
    listed = next(u for u in directory if u["id"] == member["user_id"])
    return member["name"], listed["display_name"]


async def test_a_new_account_shows_its_full_name(planner: httpx.AsyncClient) -> None:
    me = (await planner.get(f"{WEB}/users/me")).json()
    assert (me["nickname"], me["show_nickname"], me["display_name"]) == (None, False, "Anna")


async def test_others_see_the_nickname_only_when_chosen(
    planner: httpx.AsyncClient, admin: httpx.AsyncClient
) -> None:
    trip = await make_trip(planner)

    saved = await planner.patch(f"{WEB}/users/me", headers=CSRF, json={"nickname": "  Bubu  "})
    assert saved.status_code == 200, saved.text
    assert (saved.json()["nickname"], saved.json()["display_name"]) == ("Bubu", "Anna")
    assert await _names_seen(admin, planner, trip["id"]) == ("Anna", "Anna")

    await planner.patch(f"{WEB}/users/me", headers=CSRF, json={"show_nickname": True})
    assert await _names_seen(admin, planner, trip["id"]) == ("Bubu", "Bubu")
    # The full name stays on the own profile, where the user can still edit it.
    me = (await planner.get(f"{WEB}/users/me")).json()
    assert (me["full_name"], me["display_name"]) == ("Anna", "Bubu")


async def test_an_empty_nickname_falls_back_to_the_full_name(planner: httpx.AsyncClient) -> None:
    await planner.patch(
        f"{WEB}/users/me", headers=CSRF, json={"nickname": "Bubu", "show_nickname": True}
    )
    cleared = await planner.patch(f"{WEB}/users/me", headers=CSRF, json={"nickname": " "})
    assert cleared.status_code == 200, cleared.text
    body = cleared.json()
    assert (body["nickname"], body["show_nickname"], body["display_name"]) == (None, True, "Anna")
