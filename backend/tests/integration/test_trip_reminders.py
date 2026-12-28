"""The daily reminders: what is sent, to whom, and that nothing is sent
twice."""

from datetime import UTC
from datetime import datetime
from datetime import timedelta
from typing import Any

import httpx
import pytest

from src.bootstrap.trips_hooks import trip_reminders
from src.platform.adapters.inbound.api.deps import Platform
from src.platform.adapters.outbound.persistence.session import SessionLocal
from src.platform.domain.exceptions import MailDeliveryError
from tests.integration.conftest import CSRF
from tests.integration.conftest import WEB
from tests.integration.conftest import MakeUser
from tests.integration.conftest import login
from tests.integration.test_admin_area import FakeSender
from tests.integration.test_admin_area import sender as sender
from tests.integration.test_platform_additions import FakeMail
from tests.integration.test_platform_additions import enable_mail
from tests.integration.test_platform_additions import mail as mail
from tests.integration.trip_helpers import call
from tests.integration.trip_helpers import change
from tests.integration.trip_helpers import join
from tests.integration.trip_helpers import make_trip
from tests.integration.trip_helpers import trip_body

NOW = datetime(2027, 6, 1, 5, 0, tzinfo=UTC)
ANNA = "anna@example.com"
BEN = "ben@example.com"

ITEMS: list[dict[str, Any]] = [
    {
        "kind": "stay",
        "title": "Fjord Hotel",
        "start_date": "2027-07-20",
        "booking": {"status": "booked", "cancel_until": "2027-06-04T18:00:00"},
    },
    {
        "kind": "rental",
        "title": "Car",
        "start_date": "2027-06-10",
        "booking": {"status": "to_book"},
    },
    {
        "kind": "stay",
        "title": "Hostel",
        "start_date": "2027-06-02",
        "booking": {"status": "booked"},
    },
    {"kind": "activity", "title": "Later", "start_date": "2027-08-01", "booking": {}},
]


@pytest.fixture
async def ben(make_user: MakeUser, visitor: httpx.AsyncClient) -> httpx.AsyncClient:
    await make_user("ben")
    await login(visitor, BEN, "user-password-1")
    return visitor


async def _planned(client: httpx.AsyncClient, title: str = "Norway") -> dict[str, Any]:
    trip = await make_trip(client, title, status="planned")
    for item in ITEMS:
        trip = await change(client, trip, "POST", "/items", item)
    return trip


async def _send(now: datetime = NOW) -> int:
    async with SessionLocal() as db:
        return await trip_reminders(Platform(db)).run(now)


async def test_each_reminder_goes_out_once(
    planner: httpx.AsyncClient, admin: httpx.AsyncClient, mail: FakeMail
) -> None:
    trip = await _planned(planner, "Fish & Chips")
    await enable_mail(admin)
    assert await _send() == 3
    # One mail names everything due in the trip.
    assert [m["to"] for m in mail.sent] == [ANNA]
    sent = mail.sent[0]
    assert sent["subject"] == "Fish & Chips: something needs your attention"
    assert "Fjord Hotel: free cancellation ends on 2027-06-04." in sent["text"]
    assert "Car: not booked yet, and it starts on 2027-06-10." in sent["text"]
    assert "Hostel: check-in is tomorrow, 2027-06-02." in sent["text"]
    assert "Later" not in sent["text"]
    assert f"/trips/{trip['id']}" in sent["html"]

    assert await _send() == 0
    assert await _send(NOW + timedelta(days=1)) == 0
    assert len(mail.sent) == 1


async def test_a_moved_date_is_reminded_of_again(
    planner: httpx.AsyncClient, admin: httpx.AsyncClient, mail: FakeMail
) -> None:
    trip = await _planned(planner)
    await enable_mail(admin)
    assert await _send() == 3
    car = trip["items"][1]
    body = ITEMS[1] | {"start_date": "2027-06-12"}
    await change(planner, trip, "PUT", f"/items/{car['id']}", body)
    assert await _send() == 1
    assert "2027-06-12" in mail.sent[-1]["text"]


@pytest.mark.parametrize("extra", [{"status": "idea"}, {"status": "planned", "archived": True}])
async def test_ideas_and_archived_trips_stay_quiet(
    planner: httpx.AsyncClient, extra: dict[str, Any]
) -> None:
    await change(planner, await _planned(planner), "PUT", "", trip_body(**extra))
    assert await _send() == 0


async def test_who_gets_the_mail(
    planner: httpx.AsyncClient, ben: httpx.AsyncClient, admin: httpx.AsyncClient, mail: FakeMail
) -> None:
    await enable_mail(admin)
    await join(planner, await _planned(planner, "Watched"), ben, "viewer")
    await _send()
    assert [m["to"] for m in mail.sent] == [ANNA]

    mail.sent.clear()
    invited = await _planned(planner, "Invited")
    me = (await ben.get(f"{WEB}/users/me")).json()["id"]
    await change(planner, invited, "POST", "/members", {"user_id": me, "role": "editor"})
    await _send()
    assert [m["to"] for m in mail.sent] == [ANNA]

    mail.sent.clear()
    await join(planner, await _planned(planner, "Shared"), ben, "editor")
    await _send()
    assert sorted(m["to"] for m in mail.sent) == [ANNA, BEN]

    mail.sent.clear()
    off = await planner.patch(f"{WEB}/users/me", headers=CSRF, json={"reminders_by_mail": False})
    assert off.status_code == 200, off.text
    await join(planner, await _planned(planner, "Quiet"), ben, "editor")
    assert await _send() == 3
    assert [m["to"] for m in mail.sent] == [BEN]


async def test_a_mail_that_fails_stops_no_other(
    planner: httpx.AsyncClient,
    ben: httpx.AsyncClient,
    admin: httpx.AsyncClient,
    mail: FakeMail,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await enable_mail(admin)
    await join(planner, await _planned(planner), ben, "editor")
    deliver = mail.send

    async def refuse_anna(*args: Any, to: str, **kwargs: Any) -> None:
        if to == ANNA:
            raise MailDeliveryError("refused")
        await deliver(*args, to=to, **kwargs)

    monkeypatch.setattr(mail, "send", refuse_anna)
    assert await _send() == 3
    assert [m["to"] for m in mail.sent] == [BEN]


async def test_every_reminder_is_a_webhook_event_even_without_mail(
    planner: httpx.AsyncClient, admin: httpx.AsyncClient, sender: FakeSender
) -> None:
    created = await admin.post(
        f"{WEB}/admin/webhooks",
        headers=CSRF,
        json={"name": "Home", "url": "https://hooks.example.com/x", "events": ["trip.reminder"]},
    )
    assert created.status_code == 201, created.text
    trip = await _planned(planner)
    assert await _send() == 3
    path = f"{WEB}/admin/webhooks/{created.json()['id']}/deliveries"
    items = (await admin.get(path)).json()["items"]
    data = {d["payload"]["data"]["kind"]: d["payload"]["data"] for d in items}
    assert data.keys() == {"cancel", "to_book", "check_in"}
    assert data["cancel"] == {
        "trip_id": trip["id"],
        "trip_title": "Norway",
        "kind": "cancel",
        "item_id": trip["items"][0]["id"],
        "item_title": "Fjord Hotel",
        "day": "2027-06-04",
    }
    assert (await call(planner, "GET", f"/{trip['id']}")).json()["version"] == trip["version"]
