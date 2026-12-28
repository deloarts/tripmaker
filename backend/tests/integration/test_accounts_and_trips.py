"""Deleting accounts and downloading one's data, and what happens to the
trips; and who acknowledged the privacy statement."""

from typing import Any

import httpx
import pytest

from src.platform.adapters.inbound.api import deps
from src.trips.adapters.inbound.api import deps as trips_deps
from tests.integration.conftest import CSRF
from tests.integration.conftest import WEB
from tests.integration.conftest import MakeUser
from tests.integration.conftest import login
from tests.integration.test_passkeys import FakeVerifier
from tests.integration.trip_helpers import OSLO
from tests.integration.trip_helpers import call
from tests.integration.trip_helpers import change
from tests.integration.trip_helpers import make_trip


@pytest.fixture
async def ben(make_user: MakeUser, visitor: httpx.AsyncClient) -> httpx.AsyncClient:
    await make_user("ben")
    await login(visitor, "ben@example.com", "user-password-1")
    return visitor


async def _shared_trip(
    planner: httpx.AsyncClient, ben: httpx.AsyncClient, title: str, role: str
) -> dict[str, Any]:
    me = (await ben.get(f"{WEB}/users/me")).json()
    trip = await make_trip(planner, title)
    trip = await change(planner, trip, "POST", "/members", {"user_id": me["id"], "role": role})
    accepted = await call(ben, "POST", f"/{trip['id']}/accept")
    assert accepted.status_code == 200, accepted.text
    result: dict[str, Any] = accepted.json()
    return result


async def _delete_me(client: httpx.AsyncClient, **body: Any) -> httpx.Response:
    return await client.request("DELETE", f"{WEB}/users/me", headers=CSRF, json=body)


async def test_self_deletion_passes_trips_to_an_editor(
    planner: httpx.AsyncClient, ben: httpx.AsyncClient
) -> None:
    edited = await _shared_trip(planner, ben, "Edited", "editor")
    watched = await _shared_trip(planner, ben, "Watched", "viewer")
    owned = await _shared_trip(planner, ben, "Owned", "owner")
    impact = (await planner.get(f"{WEB}/users/me/deletion-impact")).json()
    assert impact["trips_handed_over"] == [{"title": "Edited", "new_owner_name": "Ben"}]
    assert (impact["trips_deleted"], impact["refused_reason"]) == (["Watched"], None)

    wrong = await _delete_me(planner, email="anna@example.com", password="nope")
    assert wrong.status_code == 403
    typo = await _delete_me(planner, email="ann@example.com", password="user-password-1")
    assert typo.status_code == 403
    done = await _delete_me(planner, email="anna@example.com", password="user-password-1")
    assert done.status_code == 204, done.text
    assert (await planner.get(f"{WEB}/users/me")).status_code == 401

    kept = (await call(ben, "GET", f"/{edited['id']}")).json()
    assert (kept["role"], [m["name"] for m in kept["members"]]) == ("owner", ["Ben"])
    assert (await call(ben, "GET", f"/{owned['id']}")).json()["role"] == "owner"
    assert (await call(ben, "GET", f"/{watched['id']}")).status_code == 404


async def test_an_administrator_sees_counts_and_deletes_with_handover(
    planner: httpx.AsyncClient, ben: httpx.AsyncClient, admin: httpx.AsyncClient
) -> None:
    trip = await _shared_trip(planner, ben, "Edited", "editor")
    await make_trip(planner, "Alone")
    anna = (await planner.get(f"{WEB}/users/me")).json()["id"]
    impact = (await admin.get(f"{WEB}/users/{anna}/deletion-impact")).json()
    assert (impact["trips_handed_over"], impact["trips_deleted"]) == (1, 1)
    assert "Alone" not in str(impact)
    assert (await admin.delete(f"{WEB}/users/{anna}", headers=CSRF)).status_code == 204
    assert (await call(ben, "GET", f"/{trip['id']}")).json()["role"] == "owner"


async def test_the_system_user_cannot_delete_itself(admin: httpx.AsyncClient) -> None:
    impact = (await admin.get(f"{WEB}/users/me/deletion-impact")).json()
    assert impact["refused_reason"] == "system_user"
    refused = await admin.request(
        "DELETE",
        f"{WEB}/users/me",
        headers=CSRF,
        json={"email": "admin@example.com", "password": "admin-password-1"},
    )
    assert refused.status_code == 403


async def test_self_deletion_confirms_with_a_passkey(
    make_user: MakeUser, client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    verifier = FakeVerifier()
    # Registering and deleting build their use cases in two packages.
    monkeypatch.setattr(deps, "passkey_verifier", lambda: verifier)
    monkeypatch.setattr(trips_deps, "passkey_verifier", lambda: verifier)
    await make_user("leaver")
    await login(client, "leaver@example.com", "user-password-1")
    options = (await client.post(f"{WEB}/users/me/passkeys/options", headers=CSRF)).json()
    registered = await client.post(
        f"{WEB}/users/me/passkeys",
        headers=CSRF,
        json={
            "challenge_token": options["challenge_token"],
            "credential": {"rawId": "cred-1", "challenge": options["options"]["challenge"]},
            "name": "Laptop",
        },
    )
    assert registered.status_code == 201, registered.text

    async def confirm(**credential: Any) -> httpx.Response:
        prompt = (await client.post("/api/v1/auth/login/passkey/options")).json()
        return await client.request(
            "DELETE",
            f"{WEB}/users/me",
            headers=CSRF,
            json={
                "email": "leaver@example.com",
                "passkey": {
                    "challenge_token": prompt["challenge_token"],
                    "credential": {
                        "rawId": "cred-1",
                        "challenge": prompt["options"]["challenge"],
                        **credential,
                    },
                },
            },
        )

    assert (await confirm(bad=True)).status_code == 403
    deleted = await confirm()
    assert deleted.status_code == 204, deleted.text


async def test_download_my_data_holds_the_own_trips(
    planner: httpx.AsyncClient, ben: httpx.AsyncClient
) -> None:
    trip = await _shared_trip(planner, ben, "Edited", "editor")
    item = {"kind": "stay", "title": "Hostel", "booking": {"price": "80", "confirmation": "X1"}}
    trip = await change(planner, trip, "POST", "/items", item)
    await change(planner, trip, "POST", "/stops", {"place": OSLO, "nights": 1})
    await make_trip(planner, "Alone")
    exported = await ben.get(f"{WEB}/users/me/export")
    assert exported.headers["Content-Disposition"].startswith("attachment")
    data = exported.json()
    assert data["profile"]["email"] == "ben@example.com"
    assert [t["title"] for t in data["trips"]] == ["Edited"]
    only = data["trips"][0]
    assert (only["own_role"], only["items"][0]["booking"]["confirmation"]) == ("editor", "X1")
    assert only["stops"][0]["place"]["name"] == "Oslo"
    assert "anna@example.com" not in exported.text


# -- Privacy statement acknowledgements --------------------------------


async def test_privacy_acknowledgement_overview(
    admin: httpx.AsyncClient, make_user: MakeUser, other_client: httpx.AsyncClient
) -> None:
    empty = (await admin.get(f"{WEB}/admin/legal/privacy/acknowledgements")).json()
    assert empty == {"current_version": None, "acknowledged": [], "pending": []}
    await make_user("reader")
    published = await admin.post(
        f"{WEB}/admin/legal/privacy", headers=CSRF, json={"texts": {"en-GB": "We keep little."}}
    )
    assert published.status_code == 201, published.text
    overview = (await admin.get(f"{WEB}/admin/legal/privacy/acknowledgements")).json()
    assert overview["current_version"] == 1
    assert [e["user"]["display_name"] for e in overview["acknowledged"]] == ["Test Admin"]
    assert overview["acknowledged"][0]["version"] == 1
    assert [(e["user"]["display_name"], e["version"]) for e in overview["pending"]] == [
        ("Reader", None)
    ]

    await login(other_client, "reader@example.com", "user-password-1")
    acknowledged = await other_client.post(
        f"{WEB}/users/me/privacy/acknowledge", headers=CSRF, json={"version": 1}
    )
    assert acknowledged.status_code == 204
    refused = await other_client.get(f"{WEB}/admin/legal/privacy/acknowledgements")
    assert refused.status_code == 403
    overview = (await admin.get(f"{WEB}/admin/legal/privacy/acknowledgements")).json()
    assert overview["pending"] == []
    assert len(overview["acknowledged"]) == 2
