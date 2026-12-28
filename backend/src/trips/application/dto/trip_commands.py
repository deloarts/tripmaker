"""What the use cases take to change a trip."""

from dataclasses import dataclass
from dataclasses import field
from datetime import date
from datetime import datetime
from datetime import time
from decimal import Decimal
from typing import Any

from src.platform.domain.value_objects.trip_visibility import TripVisibility
from src.trips.domain.value_objects.enums import BookingStatus
from src.trips.domain.value_objects.enums import DistanceUnit
from src.trips.domain.value_objects.enums import ItemKind
from src.trips.domain.value_objects.enums import LegMode
from src.trips.domain.value_objects.enums import LegSource
from src.trips.domain.value_objects.enums import ListKind
from src.trips.domain.value_objects.enums import PaidState
from src.trips.domain.value_objects.enums import TripStatus


@dataclass(frozen=True)
class PlaceCommand:
    name: str
    lat: float
    lon: float
    address: str = ""
    country_code: str = ""
    provider: str = ""
    provider_id: str = ""
    hidden: bool = False


@dataclass(frozen=True)
class TripCommand:
    title: str
    currency: str
    description: str = ""
    start_date: date | None = None
    end_date: date | None = None
    distance_unit: DistanceUnit = DistanceUnit.KM
    daily_drive_limit_minutes: int | None = None
    status: TripStatus = TripStatus.IDEA
    archived: bool = False
    # None leaves it as it is, and gives a new trip the instance's default.
    visibility: TripVisibility | None = None
    # The public id of an uploaded image.
    cover_file_id: str | None = None


@dataclass(frozen=True)
class StopCommand:
    place: PlaceCommand
    nights: int = 0
    arrival_date: date | None = None
    arrival_time: time | None = None
    departure_time: time | None = None
    note: str = ""


@dataclass(frozen=True)
class LegCommand:
    mode: LegMode
    # Typed values; without them the leg is routed or drawn straight.
    distance_m: int | None = None
    duration_s: int | None = None
    days: int = 0
    via: list[PlaceCommand] = field(default_factory=list)
    note: str = ""


@dataclass(frozen=True)
class BookingCommand:
    status: BookingStatus = BookingStatus.TO_BOOK
    booked_with: str = ""
    confirmation: str = ""
    price: Decimal | None = None
    currency: str = ""
    paid: PaidState = PaidState.UNPAID
    cancel_until: datetime | None = None
    contact: str = ""


@dataclass(frozen=True)
class ItemCommand:
    kind: ItemKind
    title: str
    subtype: str = ""
    stop_id: str | None = None
    place: PlaceCommand | None = None
    end_place: PlaceCommand | None = None
    start_date: date | None = None
    start_time: time | None = None
    end_date: date | None = None
    end_time: time | None = None
    note: str = ""
    url: str = ""
    details: dict[str, Any] = field(default_factory=dict)
    booking: BookingCommand | None = None
    document_ids: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class EntryCommand:
    text: str
    done: bool = False
    # The entry's public id, None for a new one.
    id: str | None = None


@dataclass(frozen=True)
class ListCommand:
    title: str
    kind: ListKind = ListKind.TODO
    entries: list[EntryCommand] = field(default_factory=list)


@dataclass(frozen=True)
class ImportedLeg:
    leg: LegCommand
    source: LegSource = LegSource.STRAIGHT
    provider: str = ""
    # The line of a routed leg, so an import asks no routing service.
    geometry: list[list[float]] = field(default_factory=list)


@dataclass(frozen=True)
class DayEntryCommand:
    """An item on the day it starts, or on the later one it ends."""

    item_id: str
    end: bool = False


@dataclass(frozen=True)
class ImportedItem:
    item: ItemCommand
    # The position of its stop among the imported ones, counted from 0.
    stop: int | None = None
    day_position: int | None = None
    end_day_position: int | None = None
    # Names of files, as in ImportTripCommand.files.
    documents: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class ImportedPhoto:
    file: str
    day: date | None = None
    caption: str = ""


@dataclass(frozen=True)
class ImportedFile:
    name: str
    content_type: str


@dataclass(frozen=True)
class ImportTripCommand:
    """A whole trip from a trip file. The first leg connects the first two
    stops, the next one the second and third, and so on."""

    trip: TripCommand
    stops: list[StopCommand] = field(default_factory=list)
    legs: list[ImportedLeg] = field(default_factory=list)
    items: list[ImportedItem] = field(default_factory=list)
    lists: list[ListCommand] = field(default_factory=list)
    cover: str | None = None
    photos: list[ImportedPhoto] = field(default_factory=list)
    # The pictures and documents that came along, by how the rest names them.
    files: dict[str, ImportedFile] = field(default_factory=dict)
