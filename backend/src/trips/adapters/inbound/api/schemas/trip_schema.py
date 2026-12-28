"""Trips and everything in them. Dates and times are local to the place they
belong to and carry no offset."""

from datetime import date
from datetime import datetime
from datetime import time
from decimal import Decimal
from typing import Any
from uuid import UUID

from pydantic import Field

from src.platform.adapters.inbound.api.schemas.base import RequestSchema
from src.platform.adapters.inbound.api.schemas.base import ResponseSchema
from src.platform.domain.value_objects.trip_visibility import TripVisibility
from src.trips.domain.services.checks import HintKind
from src.trips.domain.value_objects.enums import BookingStatus
from src.trips.domain.value_objects.enums import DistanceUnit
from src.trips.domain.value_objects.enums import ItemKind
from src.trips.domain.value_objects.enums import LegMode
from src.trips.domain.value_objects.enums import LegSource
from src.trips.domain.value_objects.enums import ListKind
from src.trips.domain.value_objects.enums import PaidState
from src.trips.domain.value_objects.enums import RouteProblem
from src.trips.domain.value_objects.enums import TripRole
from src.trips.domain.value_objects.enums import TripStatus

NOTE_LENGTH = 20_000

# -- Requests ----------------------------------------------------------


class PlaceRequest(RequestSchema):
    name: str = Field(min_length=1, max_length=200)
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    address: str = Field(default="", max_length=500)
    country_code: str = Field(default="", pattern=r"^([A-Za-z]{2})?$")
    provider: str = Field(default="", max_length=50)
    provider_id: str = Field(default="", max_length=200)
    # Left out of the map.
    hidden: bool = False


class TripFields(RequestSchema):
    """What a request and a trip file have in common."""

    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=NOTE_LENGTH)
    start_date: date | None = None
    # The planned last day, which needs a start.
    end_date: date | None = None
    # ISO 4217, such as EUR.
    currency: str = Field(min_length=3, max_length=3)
    distance_unit: DistanceUnit = DistanceUnit.KM
    daily_drive_limit_minutes: int | None = Field(default=None, ge=30, le=1440)
    status: TripStatus = TripStatus.IDEA


class TripRequest(TripFields):
    archived: bool = False
    # Only an owner changes it. Left out, a trip keeps what it has and a new
    # one gets the instance's default.
    visibility: TripVisibility | None = None
    cover_file_id: UUID | None = None


class MoveDatesRequest(RequestSchema):
    start_date: date


class DuplicateTripRequest(RequestSchema):
    title: str = Field(default="", max_length=200)
    start_date: date | None = None


class StopRequest(RequestSchema):
    place: PlaceRequest
    nights: int = Field(default=0, ge=0, le=365)
    arrival_date: date | None = None
    arrival_time: time | None = None
    departure_time: time | None = None
    note: str = Field(default="", max_length=NOTE_LENGTH)


class NewStopRequest(StopRequest):
    # The index the stop is inserted at; the end when left out.
    position: int | None = Field(default=None, ge=0)


class OrderRequest(RequestSchema):
    ids: list[UUID] = Field(max_length=1000)


class DayEntryRequest(RequestSchema):
    item_id: UUID
    # The end of an item that lasts longer than a day, such as a check-out.
    end: bool = False


class DayOrderRequest(RequestSchema):
    entries: list[DayEntryRequest] = Field(max_length=1000)


class LegRequest(RequestSchema):
    mode: LegMode
    # Typed values. Without both of them the leg is routed.
    distance_m: int | None = Field(default=None, ge=0, le=50_000_000)
    duration_s: int | None = Field(default=None, ge=0, le=60 * 60 * 24 * 30)
    days: int = Field(default=0, ge=0, le=30)
    via: list[PlaceRequest] = Field(default_factory=list, max_length=10)
    note: str = Field(default="", max_length=NOTE_LENGTH)


class BookingRequest(RequestSchema):
    status: BookingStatus = BookingStatus.TO_BOOK
    booked_with: str = Field(default="", max_length=200)
    confirmation: str = Field(default="", max_length=200)
    price: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    # The trip's currency when empty.
    currency: str = Field(default="", max_length=3)
    paid: PaidState = PaidState.UNPAID
    cancel_until: datetime | None = None
    contact: str = Field(default="", max_length=2000)


class ItemFields(RequestSchema):
    """What a request and a trip file have in common."""

    kind: ItemKind
    title: str = Field(min_length=1, max_length=200)
    subtype: str = Field(default="", max_length=32)
    place: PlaceRequest | None = None
    end_place: PlaceRequest | None = None
    start_date: date | None = None
    start_time: time | None = None
    end_date: date | None = None
    end_time: time | None = None
    note: str = Field(default="", max_length=NOTE_LENGTH)
    url: str = Field(default="", max_length=2048)
    # The fields of the kind, such as check_in_from for a stay.
    details: dict[str, Any] = Field(default_factory=dict, max_length=20)
    booking: BookingRequest | None = None


class ItemRequest(ItemFields):
    stop_id: UUID | None = None
    document_ids: list[UUID] = Field(default_factory=list, max_length=20)


class ListEntryRequest(RequestSchema):
    id: UUID | None = None
    text: str = Field(max_length=500)
    done: bool = False


class ListRequest(RequestSchema):
    title: str = Field(min_length=1, max_length=200)
    kind: ListKind = ListKind.TODO
    entries: list[ListEntryRequest] = Field(default_factory=list, max_length=500)


class PhotoUpdateRequest(RequestSchema):
    day: date | None = None
    caption: str = Field(default="", max_length=500)


class PhotoRequest(PhotoUpdateRequest):
    file_id: UUID


class MemberRequest(RequestSchema):
    """Exactly one of the two ids."""

    user_id: UUID | None = None
    group_id: UUID | None = None
    role: TripRole = TripRole.VIEWER


class MemberRoleRequest(RequestSchema):
    role: TripRole


class ShareRequest(RequestSchema):
    expires_at: datetime | None = None
    include_bookings: bool = False
    include_costs: bool = False


# -- Responses ---------------------------------------------------------


class PlaceResponse(ResponseSchema):
    name: str
    lat: float
    lon: float
    address: str
    country_code: str
    time_zone: str
    provider: str
    provider_id: str
    hidden: bool


class StopResponse(ResponseSchema):
    id: UUID
    place: PlaceResponse
    nights: int
    # The fixed arrival, null when the date is derived.
    arrival_date: date | None
    arrival_time: time | None
    departure_time: time | None
    note: str
    # Derived from the trip's start and the nights before.
    arrives_on: date | None
    departs_on: date | None


class LegResponse(ResponseSchema):
    id: UUID
    from_stop_id: UUID
    to_stop_id: UUID
    mode: LegMode
    source: LegSource
    distance_m: int | None
    duration_s: int | None
    days: int
    # Longitude and latitude pairs.
    geometry: list[list[float]]
    via: list[PlaceResponse]
    note: str


class DocumentResponse(ResponseSchema):
    id: UUID
    file_name: str
    content_type: str
    size: int
    has_thumbnail: bool


class BookingResponse(ResponseSchema):
    status: BookingStatus
    booked_with: str
    confirmation: str
    price: Decimal | None
    currency: str
    paid: PaidState
    cancel_until: datetime | None
    contact: str


class ItemResponse(ResponseSchema):
    id: UUID
    kind: ItemKind
    title: str
    subtype: str
    stop_id: UUID | None
    place: PlaceResponse | None
    end_place: PlaceResponse | None
    start_date: date | None
    start_time: time | None
    end_date: date | None
    end_time: time | None
    # The IANA zones the two times are in, empty when unknown.
    start_zone: str
    end_zone: str
    # Its places on the days it starts and ends, null until somebody orders them.
    day_position: int | None
    end_day_position: int | None
    note: str
    url: str
    details: dict[str, Any]
    booking: BookingResponse | None
    documents: list[DocumentResponse]
    draft: bool


class ListEntryResponse(ResponseSchema):
    id: UUID
    text: str
    done: bool


class ListResponse(ResponseSchema):
    id: UUID
    title: str
    kind: ListKind
    entries: list[ListEntryResponse]


class PhotoResponse(ResponseSchema):
    id: UUID
    file_id: UUID
    day: date | None
    caption: str


class MemberResponse(ResponseSchema):
    id: UUID
    # One of the two is set.
    user_id: UUID | None
    group_id: UUID | None
    name: str
    avatar_file_id: UUID | None
    role: TripRole
    accepted: bool


class ShareResponse(ResponseSchema):
    id: UUID
    token: str
    created: datetime
    expires_at: datetime | None
    include_bookings: bool
    include_costs: bool


class CostResponse(ResponseSchema):
    """The sums of one currency; nothing is converted."""

    currency: str
    total: Decimal
    booked: Decimal
    paid: Decimal


class HintResponse(ResponseSchema):
    """Something in the plan does not add up. The web app words it."""

    kind: HintKind
    stop_id: UUID | None
    leg_id: UUID | None
    item_id: UUID | None
    day: date | None
    amount: int | None


class TripBase(ResponseSchema):
    id: UUID
    title: str
    description: str
    cover_file_id: UUID | None
    start_date: date | None
    end_date: date | None
    # The first and last day including the planned ones and every stop and dated item.
    first_day: date | None
    last_day: date | None
    currency: str
    distance_unit: DistanceUnit
    status: TripStatus


class TripResponse(TripBase):
    visibility: TripVisibility
    # Every change names the version it is based on.
    version: int
    daily_drive_limit_minutes: int | None
    archived: bool
    draft: bool
    created: datetime
    changed: datetime
    # Null for somebody who is no member and sees the trip because it is open
    # to everybody signed in.
    role: TripRole | None
    members: list[MemberResponse]
    stops: list[StopResponse]
    legs: list[LegResponse]
    items: list[ItemResponse]
    lists: list[ListResponse]
    photos: list[PhotoResponse]
    # Who computed the stored routes and found the places, as text with links.
    credit: str
    # Only an owner sees the public links.
    shares: list[ShareResponse]
    costs: list[CostResponse]
    hints: list[HintResponse]


class RoutedTripResponse(ResponseSchema):
    trip: TripResponse
    # Why a leg is still a straight line, null when nothing went wrong.
    problem: RouteProblem | None


class SummaryPoint(ResponseSchema):
    name: str
    lat: float
    lon: float


class OpenItem(ResponseSchema):
    """An item that still has to be booked or can soon no longer be
    cancelled for free."""

    trip_id: UUID
    trip_title: str
    item_id: UUID
    title: str
    kind: ItemKind
    status: BookingStatus
    start_date: date | None
    cancel_until: datetime | None


class TripSummaryResponse(TripBase):
    visibility: TripVisibility
    archived: bool
    draft: bool
    role: TripRole | None
    countries: list[str]
    members: list[MemberResponse]
    stops: list[SummaryPoint]
    nights: int
    distance_m: int
    open_bookings: list[OpenItem]


class InvitationResponse(ResponseSchema):
    trip_id: UUID
    title: str
    first_day: date | None
    last_day: date | None
    role: TripRole
    invited_by: str


class BookingRow(ResponseSchema):
    """One line of the bookings over all trips."""

    trip_id: UUID
    trip_title: str
    item_id: UUID
    title: str
    kind: ItemKind
    place_name: str
    start_date: date | None
    end_date: date | None
    booking: BookingResponse


class PublicTripResponse(TripBase):
    """What a public link shows. Members, notes about people, confirmation
    numbers, contacts and documents never leave the instance this way."""

    stops: list[StopResponse]
    legs: list[LegResponse]
    items: list["PublicItemResponse"]
    costs: list[CostResponse]
    # Who computed the routes, as text with links.
    credit: str = ""


class PublicItemResponse(ResponseSchema):
    id: UUID
    kind: ItemKind
    title: str
    subtype: str
    stop_id: UUID | None
    place: PlaceResponse | None
    end_place: PlaceResponse | None
    start_date: date | None
    start_time: time | None
    end_date: date | None
    end_time: time | None
    start_zone: str
    end_zone: str
    day_position: int | None
    end_day_position: int | None
    url: str
    # Null unless the link includes the bookings.
    booking_status: BookingStatus | None
    price: Decimal | None
    currency: str | None
