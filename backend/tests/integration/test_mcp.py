"""The MCP surface: authentication, the tool list, reading trips, drafts
that wait for a person, budgets and the agent call log."""

from datetime import UTC
from datetime import datetime
from datetime import timedelta
from typing import Any

import httpx
import pytest

from tests.integration.conftest import CSRF
from tests.integration.conftest import WEB
from tests.integration.conftest import FakeMapServices
from tests.integration.conftest import MakeUser
from tests.integration.conftest import login
from tests.integration.trip_helpers import BERGEN
from tests.integration.trip_helpers import OSLO
from tests.integration.trip_helpers import change
from tests.integration.trip_helpers import make_trip
from tests.integration.trip_helpers import trip_body
from tests.integration.trip_helpers import upload

MCP = "/api/v1/mcp"
_ACCEPT = {"Accept": "application/json, text/event-stream"}
EXPIRES = (datetime.now(UTC) + timedelta(days=7)).isoformat()
ALL_TOOLS = {"list_trips", "get_trip", "search_places", "draft_trip", "draft_item"}
DRAFT = {
    "title": "Fjords",
    "currency": "NOK",
    "start_date": "2027-06-10",
    "stops": [
        {
            "place": OSLO,
            "nights": 2,
            "items": [
                {
                    "kind": "stay",
                    "subtype": "hostel",
                    "title": "Harbour Hostel",
                    "start_date": "2027-06-10",
                    "booking": {"confirmation": "ABC", "price": "900"},
                }
            ],
        },
        {"place": BERGEN},
    ],
}


async def _token(client: httpx.AsyncClient, permissions: list[str]) -> str:
    # Agent tokens need the AI agents consent.
    await client.put(f"{WEB}/users/me/consents/ai_agents", headers=CSRF)
    created = await client.post(
        f"{WEB}/users/me/personal-access-tokens",
        headers=CSRF,
        json={"name": "agent", "permissions": permissions, "expires_at": EXPIRES},
    )
    assert created.status_code == 201, created.text
    return str(created.json()["token"])


async def rpc(
    client: httpx.AsyncClient, token: str | None, method: str, params: dict[str, Any] | None = None
) -> httpx.Response:
    headers = dict(_ACCEPT)
    if token is not None:
        headers["Authorization"] = f"Bearer {token}"
    body: dict[str, Any] = {"jsonrpc": "2.0", "id": 1, "method": method}
    if params is not None:
        body["params"] = params
    return await client.post(MCP, json=body, headers=headers)


async def call(
    client: httpx.AsyncClient, token: str, tool: str, arguments: dict[str, Any]
) -> dict[str, Any]:
    response = await rpc(client, token, "tools/call", {"name": tool, "arguments": arguments})
    assert response.status_code == 200, response.text
    result: dict[str, Any] = response.json()["result"]
    return result


async def _agent(
    make_user: MakeUser, client: httpx.AsyncClient, scope: list[str] | None = None
) -> str:
    """Signs the client in as "paul", who may create trips, and returns the
    token of their agent."""
    await make_user("paul", permissions=["write:trips", "use:mcp", "write:pat"])
    await login(client, "paul@example.com", "user-password-1")
    return await _token(client, scope or ["use:mcp", "write:trips"])


async def _agent_settings(admin: httpx.AsyncClient, **values: Any) -> None:
    settings = (await admin.get(f"{WEB}/settings/agents")).json()
    saved = await admin.put(f"{WEB}/settings/agents", headers=CSRF, json=settings | values)
    assert saved.status_code == 200, saved.text


async def _trips(client: httpx.AsyncClient) -> list[dict[str, Any]]:
    listed: list[dict[str, Any]] = (await client.get(f"{WEB}/trips")).json()
    return listed


async def _trip(client: httpx.AsyncClient, trip_id: str) -> dict[str, Any]:
    trip: dict[str, Any] = (await client.get(f"{WEB}/trips/{trip_id}")).json()
    return trip


async def test_missing_or_wrong_token_is_refused(client: httpx.AsyncClient) -> None:
    missing = await rpc(client, None, "tools/list")
    assert missing.status_code == 401
    assert missing.headers["www-authenticate"].startswith("Bearer")
    assert (await rpc(client, "tm_pat_nope", "tools/list")).status_code == 401


async def test_token_needs_use_mcp(make_user: MakeUser, client: httpx.AsyncClient) -> None:
    token = await _agent(make_user, client, ["write:trips"])
    assert (await rpc(client, token, "tools/list")).status_code == 403


@pytest.mark.parametrize(
    ("scope", "tools"),
    [
        (["use:mcp", "write:trips"], ALL_TOOLS),
        (["use:mcp"], {"list_trips", "get_trip", "search_places"}),
    ],
)
async def test_tool_list_follows_the_tokens_permissions(
    make_user: MakeUser, client: httpx.AsyncClient, scope: list[str], tools: set[str]
) -> None:
    token = await _agent(make_user, client, scope)
    listed = await rpc(client, token, "tools/list")
    assert {t["name"] for t in listed.json()["result"]["tools"]} == tools


async def test_a_token_without_write_trips_changes_nothing(
    make_user: MakeUser, client: httpx.AsyncClient
) -> None:
    token = await _agent(make_user, client, ["use:mcp"])
    trip = await make_trip(client)
    item = {"trip_id": trip["id"], "item": {"kind": "note", "title": "x"}}
    assert (await call(client, token, "draft_item", item))["isError"] is True
    assert (await call(client, token, "draft_trip", DRAFT))["isError"] is True
    assert (await _trip(client, trip["id"]))["version"] == trip["version"]
    assert len(await _trips(client)) == 1


async def test_an_agent_reads_the_trips_of_its_person_only(
    planner: httpx.AsyncClient,
    admin: httpx.AsyncClient,
    make_user: MakeUser,
    maps: FakeMapServices,
) -> None:
    foreign = await make_trip(planner, "Secret")
    token = await _agent(make_user, admin)
    trip = await make_trip(admin, "Norway", stops=((OSLO, 1), (BERGEN, 1)))
    trip = await change(admin, trip, "POST", "/photos", {"file_id": await upload(admin)})
    old = await make_trip(admin, "Old")
    await change(admin, old, "PUT", "", trip_body("Old", archived=True))

    listed = (await call(admin, token, "list_trips", {}))["structuredContent"]["items"]
    assert [(t["title"], t["stops"], t["role"]) for t in listed] == [
        ("Norway", ["Oslo", "Bergen"], "owner")
    ]
    everything = await call(admin, token, "list_trips", {"include_archived": True})
    titles = {t["title"] for t in everything["structuredContent"]["items"]}
    assert titles == {"Norway", "Old"}

    read = (await call(admin, token, "get_trip", {"trip_id": trip["id"]}))["structuredContent"]
    assert [s["place"]["name"] for s in read["stops"]] == ["Oslo", "Bergen"]
    assert not {"shares", "photos"} & read.keys()
    assert "geometry" not in read["legs"][0]
    refused = await call(admin, token, "get_trip", {"trip_id": foreign["id"]})
    assert refused["isError"] is True
    assert "Secret" not in refused["content"][0]["text"]
    item = {"trip_id": foreign["id"], "item": {"kind": "note", "title": "x"}}
    assert (await call(admin, token, "draft_item", item))["isError"] is True

    maps.calls.clear()
    found = await call(admin, token, "search_places", {"query": "Bergen"})
    assert found["structuredContent"]["items"][0]["lat"] == BERGEN["lat"]
    assert maps.calls == ["search"]


async def test_a_drafted_trip_waits_for_a_person(
    make_user: MakeUser, client: httpx.AsyncClient
) -> None:
    token = await _agent(make_user, client)
    result = await call(client, token, "draft_trip", DRAFT | {"idempotency_key": "fjords-1"})
    assert result["isError"] is False, result
    trip_id = result["structuredContent"]["trip_id"]
    assert result["structuredContent"]["path"] == f"/trips/{trip_id}"
    trip = await _trip(client, trip_id)
    assert (trip["draft"], trip["items"][0]["draft"]) == (True, True)
    assert [s["arrives_on"] for s in trip["stops"]] == ["2027-06-10", "2027-06-12"]
    assert trip["items"][0]["stop_id"] == trip["stops"][0]["id"]
    assert trip["items"][0]["booking"]["confirmation"] == "ABC"

    again = await call(client, token, "draft_trip", DRAFT | {"idempotency_key": "fjords-1"})
    assert again["structuredContent"]["replayed"] is True
    assert again["structuredContent"]["trip_id"] == trip_id
    assert len(await _trips(client)) == 1
    calls = (await client.get(f"{WEB}/users/me/agent-calls")).json()
    assert calls["total"] == 2
    assert calls["items"][-1]["created_refs"] == [f"trip:{trip_id}"]

    confirmed = await change(client, trip, "POST", "/confirm")
    assert (confirmed["draft"], confirmed["items"][0]["draft"]) == (False, False)


async def test_a_drafted_item_waits_and_changes_nothing_else(
    make_user: MakeUser, client: httpx.AsyncClient
) -> None:
    token = await _agent(make_user, client)
    trip = await make_trip(client, stops=((OSLO, 1),))
    trip = await change(client, trip, "POST", "/items", {"kind": "note", "title": "Mine"})
    drafted = await call(
        client,
        token,
        "draft_item",
        {
            "trip_id": trip["id"],
            "stop_id": trip["stops"][0]["id"],
            "item": {"kind": "food", "title": "Fish market"},
        },
    )
    assert drafted["isError"] is False, drafted
    after = await _trip(client, trip["id"])
    assert after["draft"] is False
    assert [(i["title"], i["draft"]) for i in after["items"]] == [
        ("Mine", False),
        ("Fish market", True),
    ]
    # Saving it in the web app confirms it.
    path = f"/items/{drafted['structuredContent']['item_id']}"
    saved = await change(client, after, "PUT", path, {"kind": "food", "title": "Fish market"})
    assert [i["draft"] for i in saved["items"]] == [False, False]


async def test_drafts_are_accepted_one_by_one_and_discarded_together(
    make_user: MakeUser, client: httpx.AsyncClient
) -> None:
    token = await _agent(make_user, client)
    trip = await make_trip(client, stops=((OSLO, 1),))
    trip = await change(client, trip, "POST", "/items", {"kind": "note", "title": "Mine"})
    for title in ("Fish market", "Opera", "Sauna"):
        item = {"trip_id": trip["id"], "item": {"kind": "activity", "title": title}}
        assert (await call(client, token, "draft_item", item))["isError"] is False
    trip = await _trip(client, trip["id"])

    opera = next(i for i in trip["items"] if i["title"] == "Opera")
    trip = await change(client, trip, "POST", f"/items/{opera['id']}/confirm")
    drafts = {i["title"]: i["draft"] for i in trip["items"]}
    assert drafts == {"Mine": False, "Fish market": True, "Opera": False, "Sauna": True}

    trip = await change(client, trip, "DELETE", "/drafts")
    assert [i["title"] for i in trip["items"]] == ["Mine", "Opera"]


async def test_agent_errors_are_results_not_protocol_errors(
    make_user: MakeUser, client: httpx.AsyncClient
) -> None:
    token = await _agent(make_user, client)
    bad = await call(client, token, "draft_trip", DRAFT | {"currency": "KRONER"})
    assert bad["isError"] is True
    assert "currency" in bad["content"][0]["text"]
    unknown = await call(client, token, "no_such_tool", {})
    assert unknown["isError"] is True


async def test_a_failing_draft_leaves_no_half_trip_behind(
    make_user: MakeUser, client: httpx.AsyncClient
) -> None:
    token = await _agent(make_user, client)
    wrong_item = {"kind": "stay", "title": "x", "details": {"seat": "12A"}}
    stops = [{"place": OSLO}, {"place": BERGEN, "items": [wrong_item]}]
    failed = await call(client, token, "draft_trip", DRAFT | {"stops": stops})
    assert failed["isError"] is True
    assert "seat" in failed["content"][0]["text"]
    assert await _trips(client) == []


async def test_draft_budget(make_user: MakeUser, client: httpx.AsyncClient) -> None:
    await _agent_settings(client, drafts_per_hour=1)
    token = await _agent(make_user, client)
    assert (await call(client, token, "draft_trip", DRAFT))["isError"] is False
    second = await call(client, token, "draft_trip", DRAFT)
    assert second["isError"] is True
    assert "drafts" in second["content"][0]["text"]
    # Reading goes on.
    assert (await call(client, token, "list_trips", {}))["isError"] is False


async def test_call_budget(make_user: MakeUser, client: httpx.AsyncClient) -> None:
    await _agent_settings(client, calls_per_minute=1)
    token = await _agent(make_user, client)
    assert (await call(client, token, "list_trips", {}))["isError"] is False
    second = await call(client, token, "list_trips", {})
    assert second["isError"] is True
    assert "last minute" in second["content"][0]["text"]


async def test_agent_tokens_have_a_shorter_lifetime(
    make_user: MakeUser, client: httpx.AsyncClient
) -> None:
    await make_user("paul", permissions=["use:mcp", "write:pat"])
    await login(client, "paul@example.com", "user-password-1")
    await client.put(f"{WEB}/users/me/consents/ai_agents", headers=CSRF)
    too_long = await client.post(
        f"{WEB}/users/me/personal-access-tokens",
        headers=CSRF,
        json={
            "name": "agent",
            "permissions": ["use:mcp"],
            "expires_at": (datetime.now(UTC) + timedelta(days=90)).isoformat(),
        },
    )
    assert too_long.status_code == 422


async def test_agent_access_can_be_switched_off(
    make_user: MakeUser, client: httpx.AsyncClient
) -> None:
    await _agent_settings(client, enabled=False)
    token = await _agent(make_user, client)
    assert (await rpc(client, token, "tools/list")).status_code == 403
