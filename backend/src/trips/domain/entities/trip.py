"""
A trip and everything it holds. The trip is one aggregate: it is loaded and
saved as a whole, and its version counts every change, so two people editing
at once never overwrite each other unnoticed.

Times are local wall time at the place they belong to, never UTC: a check-in
at 15:00 stays 15:00 wherever the reader is.
"""

from dataclasses import dataclass
from dataclasses import field
from datetime import date
from datetime import datetime
from datetime import time
from decimal import Decimal
from typing import Any
from uuid import UUID

from src.platform.domain.value_objects.trip_visibility import TripVisibility
from src.shared_kernel.domain.entities.base import Entity
from src.trips.domain.exceptions import TripElementNotFoundError
from src.trips.domain.value_objects.enums import BookingStatus
from src.trips.domain.value_objects.enums import DistanceUnit
from src.trips.domain.value_objects.enums import ItemKind
from src.trips.domain.value_objects.enums import LegMode
from src.trips.domain.value_objects.enums import LegSource
from src.trips.domain.value_objects.enums import ListKind
from src.trips.domain.value_objects.enums import PaidState
from src.trips.domain.value_objects.enums import TripRole
from src.trips.domain.value_objects.enums import TripStatus
from src.trips.domain.value_objects.place import Place


@dataclass(kw_only=True)
class TripMember(Entity):
    """One person or one group; exactly one of the two ids is set."""

    user_id: int | None = None
    group_id: int | None = None
    role: TripRole
    # An invited person sees the trip only after accepting. A group needs no
    # acceptance.
    accepted: bool = True
    invited_by_id: int | None = None
    created: datetime


@dataclass(kw_only=True)
class Stop(Entity):
    place: Place
    # 0 is a stop on the way through.
    nights: int = 0
    # A fixed arrival, such as a booked ferry. Without it the date follows
    # from the start of the trip and the nights before.
    arrival_date: date | None = None
    arrival_time: time | None = None
    departure_time: time | None = None
    note: str = ""


@dataclass(kw_only=True)
class Leg(Entity):
    """The way between two consecutive stops, named by their public ids."""

    from_stop: UUID
    to_stop: UUID
    mode: LegMode = LegMode.DRIVE
    source: LegSource = LegSource.STRAIGHT
    # The service that computed a routed leg, for its credit.
    provider: str = ""
    distance_m: int | None = None
    duration_s: int | None = None
    # Calendar days between leaving and arriving, such as 1 for a night ferry.
    days: int = 0
    # Longitude and latitude pairs of the line on the map.
    geometry: list[list[float]] = field(default_factory=list)
    via: list[Place] = field(default_factory=list)
    note: str = ""


@dataclass(kw_only=True)
class Booking:
    status: BookingStatus = BookingStatus.TO_BOOK
    booked_with: str = ""
    confirmation: str = ""
    price: Decimal | None = None
    currency: str = ""
    paid: PaidState = PaidState.UNPAID
    # Free cancellation ends at this local time.
    cancel_until: datetime | None = None
    contact: str = ""


@dataclass(kw_only=True)
class PlanItem(Entity):
    kind: ItemKind
    # A finer type of the kind, such as hostel or ferry; empty when open.
    subtype: str = ""
    title: str
    # The stop it is planned at, None when it belongs to the whole trip.
    stop: UUID | None = None
    place: Place | None = None
    # Where a rental is returned or a ferry arrives.
    end_place: Place | None = None
    # Without a start date the item is an idea.
    start_date: date | None = None
    start_time: time | None = None
    end_date: date | None = None
    end_time: time | None = None
    # Where it stands on the day it starts and on a later one it ends, once
    # somebody ordered that day. None leaves it to the app.
    day_position: int | None = None
    end_day_position: int | None = None
    note: str = ""
    url: str = ""
    # The fields only one kind has, validated by item_details.
    details: dict[str, Any] = field(default_factory=dict)
    booking: Booking | None = None
    # Ids of stored files, in display order.
    document_ids: list[int] = field(default_factory=list)
    # Proposed by an AI agent and not yet confirmed by a person.
    draft: bool = False


@dataclass(kw_only=True)
class ListEntry(Entity):
    text: str
    done: bool = False


@dataclass(kw_only=True)
class TripList(Entity):
    title: str
    kind: ListKind = ListKind.TODO
    entries: list[ListEntry] = field(default_factory=list)


@dataclass(kw_only=True)
class TripPhoto(Entity):
    file_id: int
    day: date | None = None
    caption: str = ""


@dataclass(kw_only=True)
class TripShare(Entity):
    """A public read-only link. Bookings and costs are left out unless the
    owner includes them; confirmation numbers and documents never appear."""

    token: str
    created: datetime
    expires_at: datetime | None = None
    include_bookings: bool = False
    include_costs: bool = False

    def is_live(self, now: datetime) -> bool:
        return self.expires_at is None or now < self.expires_at


@dataclass(kw_only=True)
class Trip(Entity):
    title: str
    description: str = ""
    cover_file_id: int | None = None
    # Without a start date the stops only show their number of nights.
    start_date: date | None = None
    # The planned last day. Without one the trip ends with what is in it.
    end_date: date | None = None
    currency: str
    distance_unit: DistanceUnit = DistanceUnit.KM
    # A leg longer than this shows a hint; None switches the check off.
    daily_drive_limit_minutes: int | None = None
    status: TripStatus = TripStatus.IDEA
    archived: bool = False
    # Who sees the trip besides its members.
    visibility: TripVisibility = TripVisibility.PRIVATE
    # Proposed by an AI agent and not yet confirmed by a person.
    draft: bool = False
    # 0 until the first save.
    version: int = 0
    created: datetime
    changed: datetime
    members: list[TripMember] = field(default_factory=list)
    stops: list[Stop] = field(default_factory=list)
    legs: list[Leg] = field(default_factory=list)
    items: list[PlanItem] = field(default_factory=list)
    lists: list[TripList] = field(default_factory=list)
    photos: list[TripPhoto] = field(default_factory=list)
    shares: list[TripShare] = field(default_factory=list)

    def stop(self, public_id: str) -> Stop:
        return find(self.stops, public_id, "stop")

    def leg(self, public_id: str) -> Leg:
        return find(self.legs, public_id, "leg")

    def item(self, public_id: str) -> PlanItem:
        return find(self.items, public_id, "item")

    def leg_after(self, stop: Stop) -> Leg | None:
        return next((leg for leg in self.legs if leg.from_stop == stop.public_id), None)

    def file_ids(self) -> set[int]:
        """Every stored file the trip refers to."""
        ids = {p.file_id for p in self.photos}
        ids.update(d for i in self.items for d in i.document_ids)
        if self.cover_file_id is not None:
            ids.add(self.cover_file_id)
        return ids


def find[E: Entity](elements: list[E], public_id: str, name: str) -> E:
    """The element with this public id, else a TripElementNotFoundError."""
    for element in elements:
        if str(element.public_id) == str(public_id):
            return element
    raise TripElementNotFoundError(f"The trip has no such {name}.")
