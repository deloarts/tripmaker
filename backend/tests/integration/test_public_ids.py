"""The instance id stays, and the resolver answers what a public id opens
under the read rule of its kind."""

from uuid import UUID
from uuid import uuid4

import httpx
import pytest

from src.bootstrap.seed import ensure_instance_id
from src.platform.adapters.inbound.api import deps
from src.platform.adapters.outbound.persistence.repositories.settings_repository import (
    SqlAlchemySettingsRepository,
)
from src.platform.adapters.outbound.persistence.session import SessionLocal
from tests.integration.conftest import WEB
from tests.integration.test_admin_area import FakeRedis
from tests.integration.trip_helpers import OSLO
from tests.integration.trip_helpers import change
from tests.integration.trip_helpers import make_trip


async def test_the_instance_id_is_created_once_and_never_changes(
    admin: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    first = await ensure_instance_id()
    assert await ensure_instance_id() == first
    async with SessionLocal() as db:
        assert await SqlAlchemySettingsRepository(db).instance_id() == first
    monkeypatch.setattr(deps, "get_redis", lambda: FakeRedis())
    host = (await admin.get(f"{WEB}/admin/host")).json()
    assert UUID(host["instance_id"]) == first


async def test_the_host_reading_creates_a_missing_instance_id_and_keeps_it(
    admin: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(deps, "get_redis", lambda: FakeRedis())
    first = (await admin.get(f"{WEB}/admin/host")).json()["instance_id"]
    second = (await admin.get(f"{WEB}/admin/host")).json()["instance_id"]
    assert first == second
    assert UUID(first) == await ensure_instance_id()


async def _resolve(client: httpx.AsyncClient, public_id: object) -> httpx.Response:
    return await client.get(f"{WEB}/resolve/{public_id}")


async def test_a_trip_its_stops_and_items_resolve_to_the_trip_page(
    planner: httpx.AsyncClient, admin: httpx.AsyncClient
) -> None:
    trip = await make_trip(planner, stops=((OSLO, 1),))
    trip = await change(planner, trip, "POST", "/items", {"kind": "note", "title": "x"})
    for public_id in (trip["id"], trip["stops"][0]["id"], trip["items"][0]["id"]):
        found = await _resolve(planner, public_id)
        assert found.status_code == 200, found.text
        assert found.json()["route"] == f"/trips/{trip['id']}"
        # Somebody outside the trip gets the answer of an unknown id.
        assert (await _resolve(admin, public_id)).status_code == 404


async def test_resolving_needs_a_session(client: httpx.AsyncClient) -> None:
    assert (await _resolve(client, uuid4())).status_code == 401


async def test_unknown_malformed_and_unregistered_ids_answer_404(
    planner: httpx.AsyncClient,
) -> None:
    for public_id in (uuid4(), "not-a-uuid"):
        response = await _resolve(planner, public_id)
        assert response.status_code == 404, public_id
        assert response.json()["code"] == "PublicIdNotFoundError"
