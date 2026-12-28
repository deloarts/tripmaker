"""Builders the trips tests share."""

from io import BytesIO
from typing import Any

import httpx
from PIL import Image

from tests.integration.conftest import CSRF
from tests.integration.conftest import WEB

OSLO = {"name": "Oslo", "lat": 59.9133, "lon": 10.739, "country_code": "NO"}
BERGEN = {"name": "Bergen", "lat": 60.3913, "lon": 5.3221, "country_code": "NO"}
LONDON = {"name": "London", "lat": 51.5072, "lon": -0.1276, "country_code": "GB"}


def png() -> bytes:
    out = BytesIO()
    Image.new("RGB", (64, 64), (90, 160, 60)).save(out, format="PNG")
    return out.getvalue()


async def upload(client: httpx.AsyncClient) -> str:
    uploaded = await client.post(
        f"{WEB}/files", headers=CSRF, files={"file": ("photo.png", png(), "image/png")}
    )
    assert uploaded.status_code == 201, uploaded.text
    return str(uploaded.json()["id"])


async def call(
    client: httpx.AsyncClient, method: str, path: str, json: Any = None, **params: Any
) -> httpx.Response:
    return await client.request(
        method, f"{WEB}/trips{path}", headers=CSRF, json=json, params=params
    )


def trip_body(title: str = "Norway", **extra: Any) -> dict[str, Any]:
    return {"title": title, "currency": "EUR", **extra}


async def make_trip(
    client: httpx.AsyncClient,
    title: str = "Norway",
    stops: tuple[tuple[dict[str, Any], int], ...] = (),
    **extra: Any,
) -> dict[str, Any]:
    """A trip with the stops given as (place, nights)."""
    created = await call(client, "POST", "", trip_body(title, **extra))
    assert created.status_code == 201, created.text
    trip: dict[str, Any] = created.json()
    for place, nights in stops:
        added = await change(client, trip, "POST", "/stops", {"place": place, "nights": nights})
        trip = added["trip"]
    return trip


async def change(
    client: httpx.AsyncClient, trip: dict[str, Any], method: str, path: str, json: Any = None
) -> dict[str, Any]:
    """A change based on the version of `trip`, which must succeed."""
    response = await call(client, method, f"/{trip['id']}{path}", json, version=trip["version"])
    assert response.status_code == 200, response.text
    body: dict[str, Any] = response.json()
    return body


async def join(
    owner: httpx.AsyncClient, trip: dict[str, Any], guest: httpx.AsyncClient, role: str
) -> dict[str, Any]:
    """Invites the guest, who accepts, and returns the trip as they see it."""
    user_id = (await guest.get(f"{WEB}/users/me")).json()["id"]
    invited = await change(owner, trip, "POST", "/members", {"user_id": user_id, "role": role})
    accepted = await call(guest, "POST", f"/{invited['id']}/accept")
    assert accepted.status_code == 200, accepted.text
    result: dict[str, Any] = accepted.json()
    return result
