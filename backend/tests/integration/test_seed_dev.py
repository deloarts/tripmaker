"""The development seed runs through the real use cases, so a changed rule
that breaks it shows here instead of on somebody's first start."""

import httpx
import pytest

from scripts import seed_dev
from src.trips.adapters.inbound.api import deps as trips_deps
from src.trips.domain.value_objects.enums import ItemKind
from tests.integration.conftest import FakeTimeZones
from tests.integration.conftest import login
from tests.integration.trip_helpers import call
from tests.integration.trip_helpers import change


async def test_the_sample_trip_is_created_once(
    client: httpx.AsyncClient, other_client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(trips_deps, "get_time_zones", FakeTimeZones)
    await seed_dev.seed()
    await seed_dev.seed()
    await login(client, *seed_dev.ANNA)
    trips = (await call(client, "GET", "")).json()
    assert [t["title"] for t in trips] == ["Fjords of Norway"]
    trip = (await call(client, "GET", f"/{trips[0]['id']}")).json()
    assert (len(trip["stops"]), len(trip["lists"])) == (6, 2)
    assert [leg["source"] for leg in trip["legs"]] == ["typed"] * 4 + ["straight"]
    assert {i["kind"] for i in trip["items"]} == {k.value for k in ItemKind}
    states = {i["booking"]["status"] for i in trip["items"] if i["booking"]}
    assert states == {"booked", "to_book", "cancelled"}
    # Only what the sample means to show: a long drive, a night on board that
    # no stay covers and nothing by accident.
    assert {h["kind"] for h in trip["hints"]} == {"leg_too_long", "night_without_stay"}

    await login(other_client, *seed_dev.BEN)
    shared = (await call(other_client, "GET", f"/{trip['id']}")).json()
    assert shared["role"] == "editor"
    await change(other_client, shared, "POST", "/items", {"kind": "note", "title": "Hello"})
