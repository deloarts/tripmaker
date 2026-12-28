"""Builds the API answers from trips: names of members, public ids of files
and everything derived from the plan."""

from dataclasses import asdict
from dataclasses import replace
from datetime import date
from typing import TypedDict
from uuid import UUID

from src.platform.adapters.inbound.api.deps import Platform
from src.platform.domain.entities.stored_file import StoredFile
from src.platform.domain.entities.user import User
from src.platform.domain.entities.user_group import UserGroup
from src.shared_kernel.domain.services.clock import now_utc
from src.trips.adapters.inbound.api.schemas import trip_schema as s
from src.trips.application.services.map_credit import credit_of_trip
from src.trips.domain.entities.trip import Booking
from src.trips.domain.entities.trip import Leg
from src.trips.domain.entities.trip import PlanItem
from src.trips.domain.entities.trip import Trip
from src.trips.domain.entities.trip import TripMember
from src.trips.domain.entities.trip import TripShare
from src.trips.domain.services.access import invitation_for
from src.trips.domain.services.access import role_of
from src.trips.domain.services.checks import hints
from src.trips.domain.services.costs import cost_totals
from src.trips.domain.services.schedule import item_zone
from src.trips.domain.services.schedule import local_time
from src.trips.domain.services.schedule import stop_dates
from src.trips.domain.services.schedule import trip_span
from src.trips.domain.value_objects.enums import BookingStatus
from src.trips.domain.value_objects.enums import DistanceUnit
from src.trips.domain.value_objects.enums import TripRole
from src.trips.domain.value_objects.enums import TripStatus
from src.trips.domain.value_objects.place import Place


def place_response(place: Place) -> s.PlaceResponse:
    return s.PlaceResponse(**asdict(place))


def booking_response(booking: Booking) -> s.BookingResponse:
    return s.BookingResponse(**vars(booking))


def _stops(trip: Trip, *, notes: bool = True) -> list[s.StopResponse]:
    return [
        s.StopResponse(
            id=stop.public_id,
            place=place_response(stop.place),
            nights=stop.nights,
            arrival_date=stop.arrival_date,
            arrival_time=stop.arrival_time,
            departure_time=stop.departure_time,
            note=stop.note if notes else "",
            arrives_on=dates.arrival,
            departs_on=dates.departure,
        )
        for stop, dates in zip(trip.stops, stop_dates(trip), strict=True)
    ]


def _leg(leg: Leg, *, notes: bool = True) -> s.LegResponse:
    return s.LegResponse(
        id=leg.public_id,
        from_stop_id=leg.from_stop,
        to_stop_id=leg.to_stop,
        mode=leg.mode,
        source=leg.source,
        distance_m=leg.distance_m,
        duration_s=leg.duration_s,
        days=leg.days,
        geometry=leg.geometry,
        via=[place_response(p) for p in leg.via],
        note=leg.note if notes else "",
    )


def _costs(trip: Trip) -> list[s.CostResponse]:
    return [s.CostResponse(**vars(t)) for t in cost_totals(trip)]


class _Base(TypedDict):
    """What the whole trip and its line in a list have in common."""

    id: UUID
    title: str
    description: str
    cover_file_id: UUID | None
    start_date: date | None
    end_date: date | None
    first_day: date | None
    last_day: date | None
    currency: str
    distance_unit: DistanceUnit
    status: TripStatus


class TripPresenter:
    def __init__(self, platform: Platform) -> None:
        self._p = platform
        self._files: dict[int, StoredFile] = {}
        self._users: dict[int, User] = {}
        self._groups: dict[int, UserGroup] = {}

    async def _load(self, trips: list[Trip], *, files: bool) -> None:
        """Looks up every person, group and file the answers name."""
        users = {m.user_id for t in trips for m in t.members if m.user_id is not None}
        users |= {m.invited_by_id for t in trips for m in t.members if m.invited_by_id is not None}
        for user in await self._p.users.get_many(users - self._users.keys()):
            self._users[user.id] = user
        groups = {m.group_id for t in trips for m in t.members if m.group_id is not None}
        for group in await self._p.groups.get_many(sorted(groups)):
            self._groups[group.id] = group
        wanted = {i for t in trips for i in (t.file_ids() if files else {t.cover_file_id}) if i}
        wanted |= {u.avatar_file_id for u in self._users.values() if u.avatar_file_id}
        for stored in await self._p.files.get_many(wanted - self._files.keys()):
            self._files[stored.id] = stored

    def _file_id(self, file_id: int | None) -> UUID | None:
        stored = self._files.get(file_id) if file_id is not None else None
        return stored.public_id if stored is not None else None

    def _member(self, member: TripMember) -> s.MemberResponse:
        user = self._users.get(member.user_id) if member.user_id is not None else None
        group = self._groups.get(member.group_id) if member.group_id is not None else None
        return s.MemberResponse(
            id=member.public_id,
            user_id=user.public_id if user else None,
            group_id=group.public_id if group else None,
            name=user.display_name if user else group.name if group else "",
            avatar_file_id=self._file_id(user.avatar_file_id) if user else None,
            role=member.role,
            accepted=member.accepted,
        )

    def _documents(self, item: PlanItem) -> list[s.DocumentResponse]:
        return [
            s.DocumentResponse(
                id=f.public_id,
                file_name=f.file_name,
                content_type=f.content_type,
                size=f.size,
                has_thumbnail=f.thumbnail_hash is not None,
            )
            for f in (self._files.get(i) for i in item.document_ids)
            if f is not None
        ]

    def _item(self, trip: Trip, item: PlanItem) -> s.ItemResponse:
        return s.ItemResponse(
            id=item.public_id,
            kind=item.kind,
            title=item.title,
            subtype=item.subtype,
            stop_id=item.stop,
            place=place_response(item.place) if item.place else None,
            end_place=place_response(item.end_place) if item.end_place else None,
            start_date=item.start_date,
            start_time=item.start_time,
            end_date=item.end_date,
            end_time=item.end_time,
            start_zone=item_zone(trip, item),
            end_zone=item_zone(trip, item, end=True),
            day_position=item.day_position,
            end_day_position=item.end_day_position,
            note=item.note,
            url=item.url,
            details=item.details,
            booking=booking_response(item.booking) if item.booking else None,
            documents=self._documents(item),
            draft=item.draft,
        )

    def _base(self, trip: Trip) -> _Base:
        first, last = trip_span(trip)
        return {
            "id": trip.public_id,
            "title": trip.title,
            "description": trip.description,
            "cover_file_id": self._file_id(trip.cover_file_id),
            "start_date": trip.start_date,
            "end_date": trip.end_date,
            "first_day": first,
            "last_day": last,
            "currency": trip.currency,
            "distance_unit": trip.distance_unit,
            "status": trip.status,
        }

    async def trip(self, trip: Trip, user: User) -> s.TripResponse:
        await self._load([trip], files=True)
        role = role_of(trip, user)
        router = (await self._p.settings.get_map_services()).router
        return s.TripResponse(
            credit=credit_of_trip(trip, router),
            **self._base(trip),
            version=trip.version,
            daily_drive_limit_minutes=trip.daily_drive_limit_minutes,
            visibility=trip.visibility,
            archived=trip.archived,
            draft=trip.draft,
            created=trip.created,
            changed=trip.changed,
            role=role,
            members=[self._member(m) for m in trip.members],
            stops=_stops(trip),
            legs=[_leg(leg) for leg in trip.legs],
            items=[self._item(trip, i) for i in trip.items],
            lists=[
                s.ListResponse(
                    id=entry_list.public_id,
                    title=entry_list.title,
                    kind=entry_list.kind,
                    entries=[
                        s.ListEntryResponse(id=e.public_id, text=e.text, done=e.done)
                        for e in entry_list.entries
                    ],
                )
                for entry_list in trip.lists
            ],
            photos=[
                {
                    "id": p.public_id,
                    "file_id": self._file_id(p.file_id),
                    "day": p.day,
                    "caption": p.caption,
                }
                for p in trip.photos
                if p.file_id in self._files
            ],
            shares=(
                [
                    s.ShareResponse(
                        id=share.public_id,
                        token=share.token,
                        created=share.created,
                        expires_at=share.expires_at,
                        include_bookings=share.include_bookings,
                        include_costs=share.include_costs,
                    )
                    for share in trip.shares
                ]
                if role is TripRole.OWNER
                else []
            ),
            costs=_costs(trip),
            hints=[
                s.HintResponse(
                    kind=h.kind,
                    stop_id=h.stop,
                    leg_id=h.leg,
                    item_id=h.item,
                    day=h.day,
                    amount=h.amount,
                )
                for h in hints(trip, now_utc())
            ]
            if role
            else [],
        )

    async def summaries(self, trips: list[Trip], user: User) -> list[s.TripSummaryResponse]:
        await self._load(trips, files=False)
        return [
            s.TripSummaryResponse(
                **self._base(trip),
                visibility=trip.visibility,
                archived=trip.archived,
                draft=trip.draft,
                role=role_of(trip, user),
                countries=list(
                    dict.fromkeys(x.place.country_code for x in trip.stops if x.place.country_code)
                ),
                members=[self._member(m) for m in trip.members if m.accepted],
                stops=[
                    s.SummaryPoint(name=x.place.name, lat=x.place.lat, lon=x.place.lon)
                    for x in trip.stops
                ],
                nights=sum(x.nights for x in trip.stops),
                distance_m=sum(leg.distance_m or 0 for leg in trip.legs),
                open_bookings=_open_items(trip) if role_of(trip, user) else [],
            )
            for trip in trips
        ]

    async def invitations(self, trips: list[Trip], user: User) -> list[s.InvitationResponse]:
        await self._load(trips, files=False)
        result: list[s.InvitationResponse] = []
        for trip in trips:
            invitation = invitation_for(trip, user)
            if invitation is None:
                continue
            inviter = self._users.get(invitation.invited_by_id or 0)
            first, last = trip_span(trip)
            result.append(
                s.InvitationResponse(
                    trip_id=trip.public_id,
                    title=trip.title,
                    first_day=first,
                    last_day=last,
                    role=invitation.role,
                    invited_by=inviter.display_name if inviter else "",
                )
            )
        return result


def _open_items(trip: Trip) -> list[s.OpenItem]:
    """What still has to be booked, and booked items that can still be
    cancelled for free."""
    now = now_utc()
    result: list[s.OpenItem] = []
    for item in trip.items:
        booking = item.booking
        if booking is None or booking.status is BookingStatus.CANCELLED:
            continue
        cancellable = booking.cancel_until is not None and (
            booking.cancel_until >= local_time(trip, item, now)
        )
        if booking.status is BookingStatus.TO_BOOK or cancellable:
            result.append(
                s.OpenItem(
                    trip_id=trip.public_id,
                    trip_title=trip.title,
                    item_id=item.public_id,
                    title=item.title,
                    kind=item.kind,
                    status=booking.status,
                    start_date=item.start_date,
                    cancel_until=booking.cancel_until,
                )
            )
    return result


def booking_rows(trips: list[Trip]) -> list[s.BookingRow]:
    """Every booking of the trips, the earliest first and undated ones last."""
    rows = [
        s.BookingRow(
            trip_id=trip.public_id,
            trip_title=trip.title,
            item_id=item.public_id,
            title=item.title,
            kind=item.kind,
            place_name=item.place.name if item.place else _stop_name(trip, item),
            start_date=item.start_date,
            end_date=item.end_date,
            booking=booking_response(item.booking),
        )
        for trip in trips
        for item in trip.items
        if item.booking is not None
    ]
    return sorted(rows, key=lambda r: (r.start_date or date.max, r.title))


def _stop_name(trip: Trip, item: PlanItem) -> str:
    return next((x.place.name for x in trip.stops if x.public_id == item.stop), "")


def public_trip(trip: Trip, share: TripShare) -> s.PublicTripResponse:
    # Nobody confirmed a drafted item, so the sums and dates leave it out too.
    trip = replace(trip, items=[i for i in trip.items if not i.draft])
    first, last = trip_span(trip)
    return s.PublicTripResponse(
        id=trip.public_id,
        title=trip.title,
        description=trip.description,
        # Files need a session, so the cover stays inside as well.
        cover_file_id=None,
        start_date=trip.start_date,
        end_date=trip.end_date,
        first_day=first,
        last_day=last,
        currency=trip.currency,
        distance_unit=trip.distance_unit,
        status=trip.status,
        stops=_stops(trip, notes=False),
        legs=[_leg(leg, notes=False) for leg in trip.legs],
        items=[
            s.PublicItemResponse(
                id=i.public_id,
                kind=i.kind,
                title=i.title,
                subtype=i.subtype,
                stop_id=i.stop,
                place=place_response(i.place) if i.place else None,
                end_place=place_response(i.end_place) if i.end_place else None,
                start_date=i.start_date,
                start_time=i.start_time,
                end_date=i.end_date,
                end_time=i.end_time,
                start_zone=item_zone(trip, i),
                end_zone=item_zone(trip, i, end=True),
                day_position=i.day_position,
                end_day_position=i.end_day_position,
                url=i.url,
                booking_status=(i.booking.status if i.booking and share.include_bookings else None),
                price=i.booking.price if i.booking and share.include_costs else None,
                currency=i.booking.currency if i.booking and share.include_costs else None,
            )
            for i in trip.items
        ],
        costs=_costs(trip) if share.include_costs else [],
    )
