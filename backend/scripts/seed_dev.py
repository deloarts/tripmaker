"""
Fills the development database with sample data, so the app can be tried in a
browser right away: anna, who is in the default group Planners and may create
trips, ben, who is in no group and only sees what others share with him, and
a planned trip through Norway that anna owns and ben edits. The group is
created again if an administrator deleted it.

The dates follow from today, so a deadline and a few reminders are always
ahead. The trip needs no network: its places are typed in, its drives are
typed or straight lines and the map services are left alone.

It refuses to run outside debug mode. Running it again changes nothing: the
accounts are created only when neither exists, the trip only when anna owns
no trip yet. The database must be migrated first (the dev server does that on
start with MIGRATE_ON_STARTUP).

Usage (from backend/, or `make seed-dev` from the repo root):
    ENV_FILE=../.env.dev poetry run python scripts/seed_dev.py
"""

import asyncio
import sys
from datetime import date
from datetime import datetime
from datetime import time
from datetime import timedelta
from decimal import Decimal
from typing import Any

from src.bootstrap.seed import DEFAULT_GROUPS
from src.bootstrap.seed import PLANNERS
from src.bootstrap.seed import ensure_default_groups
from src.bootstrap.seed import ensure_system_user
from src.platform.adapters.inbound.api.deps import Platform
from src.platform.adapters.inbound.api.deps import get_manage_groups
from src.platform.adapters.inbound.api.deps import get_manage_users
from src.platform.adapters.inbound.api.deps import get_request_rate_limiter
from src.platform.adapters.outbound.persistence.session import SessionLocal
from src.platform.application.dto.context import RequestContext
from src.platform.application.use_cases.admin.groups import GroupCommand
from src.platform.application.use_cases.admin.users import CreateUserCommand
from src.platform.domain.entities.settings import MapServiceSettings
from src.platform.domain.entities.user import User
from src.platform.infrastructure.config.settings import cfg
from src.shared_kernel.domain.services.clock import now_utc
from src.trips.adapters.inbound.api import deps as trips_deps
from src.trips.adapters.outbound.external.live_updates import InMemoryLivePublisher
from src.trips.application.dto.trip_commands import BookingCommand
from src.trips.application.dto.trip_commands import EntryCommand
from src.trips.application.dto.trip_commands import ItemCommand
from src.trips.application.dto.trip_commands import LegCommand
from src.trips.application.dto.trip_commands import ListCommand
from src.trips.application.dto.trip_commands import PlaceCommand
from src.trips.application.dto.trip_commands import StopCommand
from src.trips.application.dto.trip_commands import TripCommand
from src.trips.application.use_cases.trips.manage_trips import ManageTrips
from src.trips.application.use_cases.trips.plan_items import PlanItems
from src.trips.application.use_cases.trips.plan_route import PlanRoute
from src.trips.domain.entities.trip import Trip
from src.trips.domain.value_objects.enums import BookingStatus
from src.trips.domain.value_objects.enums import ItemKind
from src.trips.domain.value_objects.enums import LegMode
from src.trips.domain.value_objects.enums import ListKind
from src.trips.domain.value_objects.enums import PaidState
from src.trips.domain.value_objects.enums import TripRole
from src.trips.domain.value_objects.enums import TripStatus

# Development-only passwords, printed at the end; the script refuses to run
# outside debug mode.
ANNA = ("anna@example.com", "anna-dev-password")
BEN = ("ben@example.com", "ben-dev-password")
CONTEXT = RequestContext(client_ip="127.0.0.1", user_agent="seed_dev")


async def _user(
    p: Platform, admin: User, account: tuple[str, str], full_name: str, groups: list[str]
) -> None:
    email, password = account
    await get_manage_users(p).create(
        admin,
        CreateUserCommand(
            full_name=full_name,
            email=email,
            password=password,
            permissions=[],
            group_ids=groups,
        ),
        context=CONTEXT,
    )


async def _seed_accounts(p: Platform) -> None:
    admin = next(u for u in await p.users.list_all() if u.is_systemuser)
    manage_groups = get_manage_groups(p)
    planners = next((g for g in await manage_groups.list_all() if g.name == PLANNERS), None)
    if planners is None:
        default = next(g for g in DEFAULT_GROUPS if g.name == PLANNERS)
        planners = await manage_groups.create(
            admin,
            GroupCommand(
                name=default.name,
                description=default.description,
                permissions=list(default.permissions),
            ),
            context=CONTEXT,
        )
    await _user(p, admin, ANNA, "Anna Beispiel", [str(planners.public_id)])
    await _user(p, admin, BEN, "Ben Beispiel", [])


class NoMapServices:
    """No service at all, whatever the settings name, so seeding never uses
    up a quota."""

    def geocoder(self, settings: MapServiceSettings) -> None:
        return None

    router = place_finder = geocoder


def _use_cases(p: Platform) -> tuple[ManageTrips, PlanRoute, PlanItems]:
    """The use cases as the web routes build them, but without Redis and
    without map services."""
    t = trips_deps.get_trips(p)
    editor = trips_deps.get_trip_editor(p, t, InMemoryLivePublisher())
    builder = trips_deps.get_trip_builder(trips_deps.get_time_zones())
    maps = trips_deps.get_map_services(p, t, NoMapServices(), get_request_rate_limiter())
    return (
        trips_deps.get_manage_trips(p, t, editor),
        trips_deps.get_plan_route(editor, builder, maps),
        trips_deps.get_plan_items(p, editor, builder),
    )


def _place(name: str, lat: float, lon: float, address: str = "") -> PlaceCommand:
    return PlaceCommand(name=name, lat=lat, lon=lon, address=address, country_code="NO")


# The stops with their nights.
STOPS = [
    (_place("Oslo", 59.9139, 10.7522), 2),
    (_place("Lillehammer", 61.1153, 10.4662), 1),
    (_place("Geiranger", 62.1008, 7.2059), 2),
    (_place("Ålesund", 62.4722, 6.1495), 1),
    (_place("Bergen", 60.3913, 5.3221), 2),
    (_place("Stavanger", 58.97, 5.7331), 0),
]
OSLO, LILLEHAMMER, GEIRANGER, ALESUND, BERGEN, STAVANGER = range(len(STOPS))

# The way out of each stop but the last: metres and minutes as typed in, or
# nothing for a straight line that knows no duration.
LEGS = [
    LegCommand(mode=LegMode.DRIVE, distance_m=183_000, duration_s=135 * 60),
    LegCommand(
        mode=LegMode.DRIVE,
        distance_m=271_000,
        duration_s=270 * 60,
        via=[_place("Dombås", 62.0747, 9.1281)],
        note="Fuel in Dombås, the next station is far.",
    ),
    LegCommand(mode=LegMode.DRIVE, distance_m=107_000, duration_s=150 * 60),
    LegCommand(
        mode=LegMode.FERRY, distance_m=330_000, duration_s=14 * 3600, days=1, note="Night boat."
    ),
    LegCommand(mode=LegMode.DRIVE),
]


def _items(day: date, today: date) -> list[tuple[int | None, dict[str, Any]]]:
    """Every kind of item with the stop it belongs to. `day` is the first day
    of the trip."""

    def on(days: int) -> date:
        return day + timedelta(days=days)

    def until(days: int) -> datetime:
        return datetime.combine(today + timedelta(days=days), time(18))

    return [
        (
            None,
            {
                "kind": ItemKind.RENTAL,
                "subtype": "car",
                "title": "Rental car",
                "place": _place("Oslo Airport", 60.1976, 11.1004),
                "end_place": _place("Stavanger Airport", 58.8767, 5.6378),
                "start_date": on(0),
                "start_time": time(11, 30),
                "end_date": on(9),
                "end_time": time(16),
                "details": {"company": "Fjord Cars", "vehicle": "Estate, automatic"},
                "booking": BookingCommand(
                    status=BookingStatus.BOOKED,
                    booked_with="Fjord Cars",
                    confirmation="FC-48213",
                    price=Decimal("6890"),
                    paid=PaidState.DEPOSIT,
                    cancel_until=until(10),
                ),
            },
        ),
        (
            OSLO,
            {
                "kind": ItemKind.STAY,
                "subtype": "hostel",
                "title": "City hostel",
                "place": _place("City hostel", 59.9176, 10.7587, "Storgata 55, Oslo"),
                "start_date": on(0),
                "start_time": time(15),
                "end_date": on(2),
                "end_time": time(10),
                "details": {"check_in_from": "15:00", "check_out_until": "10:00", "guests": 2},
                "booking": BookingCommand(
                    status=BookingStatus.BOOKED,
                    confirmation="HB-7731",
                    price=Decimal("1780"),
                    paid=PaidState.PAID,
                ),
            },
        ),
        (
            OSLO,
            {
                "kind": ItemKind.ACTIVITY,
                "subtype": "museum",
                "title": "Fram Museum",
                "place": _place("Fram Museum", 59.9035, 10.6997),
                "start_date": on(1),
                "start_time": time(10),
                "details": {"opening_hours": "10:00 to 18:00", "duration_minutes": 150},
            },
        ),
        (
            LILLEHAMMER,
            {
                "kind": ItemKind.STAY,
                "subtype": "guest_house",
                "title": "Guest house by the lake",
                "start_date": on(2),
                "end_date": on(3),
                # The deadline the home page and the reminders point out.
                "booking": BookingCommand(
                    status=BookingStatus.BOOKED,
                    confirmation="LH-2209",
                    price=Decimal("1150"),
                    cancel_until=until(2),
                ),
            },
        ),
        (
            GEIRANGER,
            {
                "kind": ItemKind.STAY,
                "subtype": "campsite",
                "title": "Campsite at the fjord",
                "place": _place("Campsite at the fjord", 62.0997, 7.2036),
                "start_date": on(3),
                "end_date": on(5),
                "details": {"check_in_until": "21:00"},
                "booking": BookingCommand(status=BookingStatus.TO_BOOK, price=Decimal("840")),
            },
        ),
        (
            GEIRANGER,
            {
                "kind": ItemKind.STAY,
                "subtype": "hotel",
                "title": "Hotel above the fjord",
                "note": "Cancelled, the campsite has the better view.",
                "start_date": on(3),
                "end_date": on(5),
                "booking": BookingCommand(status=BookingStatus.CANCELLED, price=Decimal("4200")),
            },
        ),
        (
            GEIRANGER,
            {
                "kind": ItemKind.AREA,
                "title": "Hiking around Geiranger",
                "place": _place("Geiranger", 62.1008, 7.2059),
                "details": {"radius_m": 8000},
            },
        ),
        (
            ALESUND,
            {
                "kind": ItemKind.FOOD,
                "subtype": "restaurant",
                "title": "Fish by the harbour",
                "place": _place("Harbour", 62.4716, 6.1549),
                "start_date": on(5),
                "start_time": time(19),
            },
        ),
        (
            ALESUND,
            {
                "kind": ItemKind.TRANSPORT,
                "subtype": "ferry",
                "title": "Coastal boat to Bergen",
                "place": _place("Ålesund quay", 62.4736, 6.1511),
                "end_place": _place("Bergen quay", 60.3894, 5.3136),
                "start_date": on(6),
                "start_time": time(23, 30),
                "end_date": on(7),
                "end_time": time(14, 30),
                "details": {"number": "NB 214"},
                "booking": BookingCommand(status=BookingStatus.TO_BOOK, price=Decimal("2350")),
            },
        ),
        (BERGEN, {"kind": ItemKind.ACTIVITY, "subtype": "sight", "title": "Bryggen"}),
        (
            None,
            {
                "kind": ItemKind.NOTE,
                "title": "Road tolls",
                "note": "Tolls are charged by number plate; the rental company passes them on.",
            },
        ),
    ]


async def _seed_trip(p: Platform, anna: User, ben: User) -> Trip:
    manage, route, plan = _use_cases(p)
    today = now_utc().date()
    first_day = today + timedelta(days=12)
    trip = await manage.create(
        anna,
        TripCommand(
            title="Fjords of Norway",
            description="From Oslo to the west coast and down to Stavanger.",
            currency="NOK",
            start_date=first_day,
            daily_drive_limit_minutes=240,
            status=TripStatus.PLANNED,
        ),
    )
    trip_id = str(trip.public_id)
    for place, nights in STOPS:
        command = StopCommand(place=place, nights=nights)
        added = await route.add_stop(anna, trip_id, trip.version, command, position=None)
        trip = added.trip
    for leg_id, leg in zip([str(leg.public_id) for leg in trip.legs], LEGS, strict=True):
        trip = (await route.update_leg(anna, trip_id, trip.version, leg_id, leg)).trip
    for stop, values in _items(first_day, today):
        stop_id = str(trip.stops[stop].public_id) if stop is not None else None
        item = ItemCommand(stop_id=stop_id, **values)
        trip, _item = await plan.add_item(anna, trip_id, trip.version, item)
    for trip_list in (
        ListCommand(
            title="Packing",
            kind=ListKind.PACKING,
            entries=[
                EntryCommand("Rain jackets", done=True),
                EntryCommand("Tent and sleeping bags"),
                EntryCommand("Power bank"),
            ],
        ),
        ListCommand(
            title="Before we leave",
            entries=[EntryCommand("Book the campsite"), EntryCommand("Check the pass is open")],
        ),
    ):
        trip = await plan.add_list(anna, trip_id, trip.version, trip_list)
    await manage.invite_user(anna, trip_id, trip.version, str(ben.public_id), TripRole.EDITOR)
    return await manage.accept(ben, trip_id)


async def _account(p: Platform, email: str) -> User | None:
    return next((u for u in await p.users.list_all() if u.email == email), None)


async def seed() -> None:
    if await ensure_system_user():
        await ensure_default_groups()
    async with SessionLocal() as db:
        p = Platform(db)
        if await _account(p, ANNA[0]) is None and await _account(p, BEN[0]) is None:
            await _seed_accounts(p)
            print(
                f"Seeded the sample accounts: {ANNA[0]} / {ANNA[1]} (group {PLANNERS}) "
                f"and {BEN[0]} / {BEN[1]} (no group)."
            )
        else:
            print("The sample accounts already exist.")
        # Read again, since the group just gave anna her permissions.
        anna, ben = await _account(p, ANNA[0]), await _account(p, BEN[0])
        if anna is None or ben is None:
            print("The sample trip needs both anna and ben; no trip seeded.")
        elif await trips_deps.get_trips(p).trips.owned_by(anna.id):
            print("Anna owns a trip already; no trip seeded.")
        else:
            trip = await _seed_trip(p, anna, ben)
            print(f"Seeded the trip {trip.title!r} of anna, with ben as editor.")


def main() -> int:
    if not cfg.debug:
        print("seed_dev only runs in debug mode (DEBUG=true).", file=sys.stderr)
        return 1
    asyncio.run(seed())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
