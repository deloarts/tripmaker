"""
Loads and saves a trip as one aggregate. Every kind of child row is read
with one query for all requested trips, and a save matches the children by
public id: a known one is updated, a new one added, a missing one deleted.
"""

from collections import defaultdict
from collections.abc import Callable
from collections.abc import Collection
from collections.abc import Sequence
from dataclasses import asdict
from dataclasses import dataclass
from datetime import datetime
from enum import Enum
from enum import auto
from typing import Any
from uuid import UUID

from sqlalchemy import Select
from sqlalchemy import delete
from sqlalchemy import insert
from sqlalchemy import or_
from sqlalchemy import select
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import defer

from src.platform.adapters.outbound.persistence.repositories._common import affected_rows
from src.platform.adapters.outbound.persistence.repositories._common import parse_public_id
from src.platform.domain.value_objects.trip_visibility import TripVisibility
from src.shared_kernel.domain.entities.base import Entity
from src.trips.adapters.outbound.persistence.models.trip_models import BookingModel
from src.trips.adapters.outbound.persistence.models.trip_models import ItemDocumentModel
from src.trips.adapters.outbound.persistence.models.trip_models import LegModel
from src.trips.adapters.outbound.persistence.models.trip_models import PlanItemModel
from src.trips.adapters.outbound.persistence.models.trip_models import StopModel
from src.trips.adapters.outbound.persistence.models.trip_models import TripListEntryModel
from src.trips.adapters.outbound.persistence.models.trip_models import TripListModel
from src.trips.adapters.outbound.persistence.models.trip_models import TripMemberModel
from src.trips.adapters.outbound.persistence.models.trip_models import TripModel
from src.trips.adapters.outbound.persistence.models.trip_models import TripPhotoModel
from src.trips.adapters.outbound.persistence.models.trip_models import TripReminderModel
from src.trips.adapters.outbound.persistence.models.trip_models import TripShareModel
from src.trips.domain.entities.trip import Booking
from src.trips.domain.entities.trip import Leg
from src.trips.domain.entities.trip import ListEntry
from src.trips.domain.entities.trip import PlanItem
from src.trips.domain.entities.trip import Stop
from src.trips.domain.entities.trip import Trip
from src.trips.domain.entities.trip import TripList
from src.trips.domain.entities.trip import TripMember
from src.trips.domain.entities.trip import TripPhoto
from src.trips.domain.entities.trip import TripShare
from src.trips.domain.exceptions import TripChangedError
from src.trips.domain.exceptions import TripNotFoundError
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


def _place(value: dict[str, Any] | None) -> Place | None:
    return Place(**value) if value else None


def _by[R](rows: Sequence[R], key: Callable[[R], int]) -> dict[int, list[R]]:
    grouped: dict[int, list[R]] = defaultdict(list)
    for row in rows:
        grouped[key(row)].append(row)
    return grouped


class _Part(Enum):
    """What a read brings along besides the trip and its members."""

    ITEMS = auto()  # with the stops, the legs and the bookings
    GEOMETRY = auto()
    DOCUMENTS = auto()
    LISTS = auto()
    PHOTOS = auto()
    SHARES = auto()


_COMPLETE = frozenset(_Part)
# A trip in a list, which shows its places, dates and bookings.
_SUMMARY = frozenset({_Part.ITEMS})
# How often a read starts again after somebody changed a trip meanwhile.
_READ_ATTEMPTS = 5


@dataclass(frozen=True)
class _Rows:
    """The rows of the parts of some trips, by the id of what they belong to."""

    members: dict[int, list[TripMemberModel]]
    stops: dict[int, list[StopModel]]
    legs: dict[int, list[LegModel]]
    items: dict[int, list[PlanItemModel]]
    bookings: dict[int, list[BookingModel]]
    documents: dict[int, list[ItemDocumentModel]]
    lists: dict[int, list[TripListModel]]
    entries: dict[int, list[TripListEntryModel]]
    photos: dict[int, list[TripPhotoModel]]
    shares: dict[int, list[TripShareModel]]


class SqlAlchemyTripRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._db = session

    # -- Reading ------------------------------------------------------

    async def _children(
        self, model: Any, trip_ids: list[int], *options: Any, order: Any = None
    ) -> dict[int, list[Any]]:
        stmt = select(model).where(model.trip_id.in_(trip_ids))
        stmt = stmt.order_by(order if order is not None else model.id).options(*options)
        # A row the session already holds may be older than the database.
        rows = await self._db.scalars(stmt.execution_options(populate_existing=True))
        return _by(rows.all(), lambda r: r.trip_id)

    async def _by_parent(
        self, model: Any, column: Any, ids: list[int], order: Any
    ) -> dict[int, list[Any]]:
        if not ids:
            return {}
        rows = await self._db.scalars(
            select(model)
            .where(column.in_(ids))
            .order_by(order)
            .execution_options(populate_existing=True)
        )
        return _by(rows.all(), lambda r: getattr(r, column.key))

    async def _load(self, rows: Sequence[TripModel], parts: Collection[_Part]) -> list[Trip] | None:
        """The trips with the wanted parts, None when one of them was changed
        while its parts were read."""
        ids = [r.id for r in rows]
        if not ids:
            return []

        async def children(part: _Part, model: Any, *options: Any, order: Any = None) -> Any:
            return await self._children(model, ids, *options, order=order) if part in parts else {}

        no_line = [] if _Part.GEOMETRY in parts else [defer(LegModel.geometry)]
        items = await children(_Part.ITEMS, PlanItemModel, order=PlanItemModel.position)
        lists = await children(_Part.LISTS, TripListModel, order=TripListModel.position)
        item_ids = [i.id for group in items.values() for i in group]
        found = _Rows(
            members=await self._children(TripMemberModel, ids),
            stops=await children(_Part.ITEMS, StopModel, order=StopModel.position),
            legs=await children(_Part.ITEMS, LegModel, *no_line),
            items=items,
            bookings=await self._by_parent(
                BookingModel, BookingModel.item_id, item_ids, BookingModel.item_id
            ),
            documents=await self._by_parent(
                ItemDocumentModel,
                ItemDocumentModel.item_id,
                item_ids if _Part.DOCUMENTS in parts else [],
                ItemDocumentModel.position,
            ),
            lists=lists,
            entries=await self._by_parent(
                TripListEntryModel,
                TripListEntryModel.list_id,
                [row.id for group in lists.values() for row in group],
                TripListEntryModel.position,
            ),
            photos=await children(_Part.PHOTOS, TripPhotoModel, order=TripPhotoModel.position),
            shares=await children(_Part.SHARES, TripShareModel),
        )
        # Every table is read by a statement of its own, and each sees what
        # was committed until then. A change counts the version up.
        now = await self._db.execute(
            select(TripModel.id, TripModel.version).where(TripModel.id.in_(ids))
        )
        versions = {trip_id: version for trip_id, version in now.all()}
        if any(versions.get(r.id) != r.version for r in rows):
            return None
        return [_trip(r, found, geometry=_Part.GEOMETRY in parts) for r in rows]

    async def _select(self, *where: Any, parts: Collection[_Part] = _COMPLETE) -> list[Trip]:
        for _ in range(_READ_ATTEMPTS):
            rows = await self._db.scalars(
                select(TripModel)
                .where(*where)
                .order_by(TripModel.changed.desc(), TripModel.id.desc())
                .execution_options(populate_existing=True)
            )
            trips = await self._load(rows.all(), parts)
            if trips is not None:
                return trips
        raise TripChangedError("The trip is being changed right now. Load it again.")

    @staticmethod
    def _trips_of(user_id: int, group_ids: Collection[int]) -> Select[int]:
        return select(TripMemberModel.trip_id).where(
            or_(
                TripMemberModel.user_id == user_id,
                TripMemberModel.group_id.in_(list(group_ids)),
            )
        )

    async def list_for(self, user_id: int, group_ids: Collection[int]) -> list[Trip]:
        return await self._select(
            TripModel.id.in_(self._trips_of(user_id, group_ids)), parts=_SUMMARY
        )

    async def complete_for(self, user_id: int, group_ids: Collection[int]) -> list[Trip]:
        return await self._select(
            TripModel.id.in_(self._trips_of(user_id, group_ids)),
            parts=_COMPLETE - {_Part.GEOMETRY},
        )

    async def list_open(self, user_id: int, group_ids: Collection[int]) -> list[Trip]:
        return await self._select(
            TripModel.visibility == TripVisibility.INSTANCE.value,
            TripModel.archived.is_(False),
            TripModel.draft.is_(False),
            TripModel.id.not_in(self._trips_of(user_id, group_ids)),
            parts=_SUMMARY,
        )

    async def owned_by(self, user_id: int) -> list[Trip]:
        mine = select(TripMemberModel.trip_id).where(
            TripMemberModel.user_id == user_id, TripMemberModel.role == TripRole.OWNER.value
        )
        return await self._select(TripModel.id.in_(mine))

    async def dated(self) -> list[Trip]:
        return await self._select(
            TripModel.archived.is_(False),
            TripModel.draft.is_(False),
            TripModel.status == TripStatus.PLANNED.value,
            parts=_SUMMARY,
        )

    async def get_by_public_id(self, public_id: str) -> Trip | None:
        uid = parse_public_id(public_id)
        if uid is None:
            return None
        found = await self._select(TripModel.public_id == uid)
        return found[0] if found else None

    async def get_for_access(self, public_id: str) -> Trip | None:
        uid = parse_public_id(public_id)
        if uid is None:
            return None
        found = await self._select(TripModel.public_id == uid, parts=())
        return found[0] if found else None

    async def get_by_share_token(self, token: str) -> Trip | None:
        shared = select(TripShareModel.trip_id).where(TripShareModel.token == token)
        found = await self._select(TripModel.id.in_(shared))
        return found[0] if found else None

    async def using_file(self, file_id: int) -> list[Trip]:
        documents = (
            select(PlanItemModel.trip_id)
            .join(ItemDocumentModel, ItemDocumentModel.item_id == PlanItemModel.id)
            .where(ItemDocumentModel.file_id == file_id)
        )
        photos = select(TripPhotoModel.trip_id).where(TripPhotoModel.file_id == file_id)
        return await self._select(
            or_(
                TripModel.cover_file_id == file_id,
                TripModel.id.in_(documents),
                TripModel.id.in_(photos),
            ),
            parts={_Part.PHOTOS},
        )

    async def files_in_use(self, file_ids: Collection[int]) -> set[int]:
        ids = list(file_ids)
        used: set[int] = set()
        for column in (
            TripModel.cover_file_id,
            ItemDocumentModel.file_id,
            TripPhotoModel.file_id,
        ):
            rows = await self._db.scalars(select(column).where(column.in_(ids)).distinct())
            used.update(i for i in rows.all() if i is not None)
        return used

    # -- Writing ------------------------------------------------------

    async def save(self, trip: Trip) -> Trip:
        values = {
            "title": trip.title,
            "description": trip.description,
            "cover_file_id": trip.cover_file_id,
            "start_date": trip.start_date,
            "end_date": trip.end_date,
            "currency": trip.currency,
            "distance_unit": trip.distance_unit.value,
            "daily_drive_limit_minutes": trip.daily_drive_limit_minutes,
            "status": trip.status.value,
            "archived": trip.archived,
            "visibility": trip.visibility.value,
            "draft": trip.draft,
            "changed": trip.changed,
            "version": trip.version + 1,
        }
        if trip.id:
            # The version in the condition makes check and write one step, so
            # of two writers at the same moment only one succeeds.
            result = await self._db.execute(
                update(TripModel)
                .where(TripModel.id == trip.id, TripModel.version == trip.version)
                .values(**values)
                .execution_options(synchronize_session=False)
            )
            if not affected_rows(result):
                raise TripChangedError("The trip was changed in the meantime. Load it again.")
            trip_id = trip.id
        else:
            row = TripModel(public_id=trip.public_id, created=trip.created, **values)
            self._db.add(row)
            await self._db.flush()
            trip_id = row.id
        await self._save_members(trip, trip_id)
        stop_ids = await self._sync(StopModel, {"trip_id": trip_id}, trip.stops, _write_stop)

        def write_leg(row: LegModel, leg: Leg, _position: int) -> None:
            row.from_stop_id = stop_ids[leg.from_stop]
            row.to_stop_id = stop_ids[leg.to_stop]
            row.mode = leg.mode.value
            row.source = leg.source.value
            row.provider = leg.provider
            row.distance_m = leg.distance_m
            row.duration_s = leg.duration_s
            row.days = leg.days
            row.geometry = leg.geometry
            row.via = [asdict(p) for p in leg.via]
            row.note = leg.note

        await self._sync(LegModel, {"trip_id": trip_id}, trip.legs, write_leg)

        def write_item(row: PlanItemModel, item: PlanItem, position: int) -> None:
            row.stop_id = stop_ids.get(item.stop) if item.stop is not None else None
            _write_item(row, item, position)

        item_ids = await self._sync(PlanItemModel, {"trip_id": trip_id}, trip.items, write_item)
        await self._save_bookings(trip, item_ids)
        list_ids = await self._sync(TripListModel, {"trip_id": trip_id}, trip.lists, _write_list)
        for entry_list in trip.lists:
            await self._sync(
                TripListEntryModel,
                {"list_id": list_ids[entry_list.public_id]},
                entry_list.entries,
                _write_entry,
            )
        await self._sync(TripPhotoModel, {"trip_id": trip_id}, trip.photos, _write_photo)
        await self._sync(TripShareModel, {"trip_id": trip_id}, trip.shares, _write_share)
        saved = await self.get_by_public_id(str(trip.public_id))
        if saved is None:
            raise TripNotFoundError("Trip not found.")
        return saved

    async def _sync[E: Entity](
        self,
        model: Any,
        parent: dict[str, int],
        entities: list[E],
        write: Callable[[Any, E, int], None],
    ) -> dict[UUID, int]:
        """Matches the parent's rows to the entities and returns the row id
        of every entity by its public id."""
        ((column, parent_id),) = parent.items()
        existing = {
            r.public_id: r
            for r in (
                await self._db.scalars(select(model).where(getattr(model, column) == parent_id))
            ).all()
        }
        wanted = {e.public_id for e in entities}
        gone = [r.id for uid, r in existing.items() if uid not in wanted]
        if gone:
            await self._db.execute(delete(model).where(model.id.in_(gone)))
        rows: dict[UUID, Any] = {}
        for position, entity in enumerate(entities):
            row = existing.get(entity.public_id)
            if row is None:
                row = model(public_id=entity.public_id, **parent)
                write(row, entity, position)
                self._db.add(row)
            else:
                write(row, entity, position)
            rows[entity.public_id] = row
        await self._db.flush()
        return {uid: row.id for uid, row in rows.items()}

    async def _save_members(self, trip: Trip, trip_id: int) -> None:
        def write(row: TripMemberModel, member: TripMember, _position: int) -> None:
            row.user_id = member.user_id
            row.group_id = member.group_id
            row.role = member.role.value
            row.accepted = member.accepted
            row.invited_by_id = member.invited_by_id
            row.created = member.created

        await self._sync(TripMemberModel, {"trip_id": trip_id}, trip.members, write)

    async def _save_bookings(self, trip: Trip, item_ids: dict[UUID, int]) -> None:
        ids = list(item_ids.values())
        if not ids:
            return
        known = {
            b.item_id: b
            for b in (
                await self._db.scalars(select(BookingModel).where(BookingModel.item_id.in_(ids)))
            ).all()
        }
        await self._db.execute(delete(ItemDocumentModel).where(ItemDocumentModel.item_id.in_(ids)))
        for item in trip.items:
            item_id = item_ids[item.public_id]
            row = known.get(item_id)
            booking = item.booking
            if booking is None:
                if row is not None:
                    await self._db.delete(row)
            else:
                if row is None:
                    row = BookingModel(item_id=item_id)
                    self._db.add(row)
                row.status = booking.status.value
                row.booked_with = booking.booked_with
                row.confirmation = booking.confirmation
                row.price = booking.price
                row.currency = booking.currency
                row.paid = booking.paid.value
                row.cancel_until = booking.cancel_until
                row.contact = booking.contact
            if item.document_ids:
                await self._db.execute(
                    insert(ItemDocumentModel),
                    [
                        {"item_id": item_id, "file_id": file_id, "position": position}
                        for position, file_id in enumerate(item.document_ids)
                    ],
                )
        await self._db.flush()

    async def delete(self, trip: Trip) -> None:
        await self._db.execute(delete(TripModel).where(TripModel.id == trip.id))

    async def claim_reminder(self, trip_id: int, key: str, now: datetime) -> bool:
        if await self._db.get(TripReminderModel, (trip_id, key)) is not None:
            return False
        try:
            async with self._db.begin_nested():
                self._db.add(TripReminderModel(trip_id=trip_id, key=key, sent=now))
        except IntegrityError:
            # Another worker sent it a moment ago.
            return False
        return True

    async def purge_reminders(self, before: datetime) -> int:
        result = await self._db.execute(
            delete(TripReminderModel).where(TripReminderModel.sent < before)
        )
        return affected_rows(result)


# -- Rows to entities -------------------------------------------------


def _trip(r: TripModel, found: _Rows, *, geometry: bool) -> Trip:
    stops = found.stops.get(r.id, [])
    stop_ids = {s.id: s.public_id for s in stops}
    # A leg has no position of its own: it follows its first stop.
    stop_order = {s.id: s.position for s in stops}
    legs = sorted(found.legs.get(r.id, []), key=lambda leg: stop_order[leg.from_stop_id])
    return Trip(
        id=r.id,
        public_id=r.public_id,
        title=r.title,
        description=r.description,
        cover_file_id=r.cover_file_id,
        start_date=r.start_date,
        end_date=r.end_date,
        currency=r.currency,
        distance_unit=DistanceUnit(r.distance_unit),
        daily_drive_limit_minutes=r.daily_drive_limit_minutes,
        status=TripStatus(r.status),
        archived=r.archived,
        visibility=TripVisibility(r.visibility),
        draft=r.draft,
        version=r.version,
        created=r.created,
        changed=r.changed,
        members=[_member(m) for m in found.members.get(r.id, [])],
        stops=[_stop(s) for s in stops],
        legs=[_leg(leg, stop_ids, geometry) for leg in legs],
        items=[
            _item(
                i,
                stop_ids,
                next(iter(found.bookings.get(i.id, [])), None),
                found.documents.get(i.id, []),
            )
            for i in found.items.get(r.id, [])
        ],
        lists=[_list(row, found.entries.get(row.id, [])) for row in found.lists.get(r.id, [])],
        photos=[
            TripPhoto(
                id=p.id, public_id=p.public_id, file_id=p.file_id, day=p.day, caption=p.caption
            )
            for p in found.photos.get(r.id, [])
        ],
        shares=[_share(s) for s in found.shares.get(r.id, [])],
    )


def _list(row: TripListModel, entries: list[TripListEntryModel]) -> TripList:
    return TripList(
        id=row.id,
        public_id=row.public_id,
        title=row.title,
        kind=ListKind(row.kind),
        entries=[
            ListEntry(id=e.id, public_id=e.public_id, text=e.text, done=e.done) for e in entries
        ],
    )


def _share(row: TripShareModel) -> TripShare:
    return TripShare(
        id=row.id,
        public_id=row.public_id,
        token=row.token,
        created=row.created,
        expires_at=row.expires_at,
        include_bookings=row.include_bookings,
        include_costs=row.include_costs,
    )


def _member(row: TripMemberModel) -> TripMember:
    return TripMember(
        id=row.id,
        public_id=row.public_id,
        user_id=row.user_id,
        group_id=row.group_id,
        role=TripRole(row.role),
        accepted=row.accepted,
        invited_by_id=row.invited_by_id,
        created=row.created,
    )


def _stop(row: StopModel) -> Stop:
    return Stop(
        id=row.id,
        public_id=row.public_id,
        place=Place(**row.place),
        nights=row.nights,
        arrival_date=row.arrival_date,
        arrival_time=row.arrival_time,
        departure_time=row.departure_time,
        note=row.note,
    )


def _leg(row: LegModel, stops: dict[int, UUID], geometry: bool) -> Leg:
    return Leg(
        id=row.id,
        public_id=row.public_id,
        from_stop=stops[row.from_stop_id],
        to_stop=stops[row.to_stop_id],
        mode=LegMode(row.mode),
        source=LegSource(row.source),
        provider=row.provider,
        distance_m=row.distance_m,
        duration_s=row.duration_s,
        days=row.days,
        geometry=row.geometry if geometry else [],
        via=[Place(**p) for p in row.via],
        note=row.note,
    )


def _item(
    row: PlanItemModel,
    stops: dict[int, UUID],
    booking: BookingModel | None,
    documents: list[ItemDocumentModel],
) -> PlanItem:
    return PlanItem(
        id=row.id,
        public_id=row.public_id,
        kind=ItemKind(row.kind),
        subtype=row.subtype,
        title=row.title,
        stop=stops.get(row.stop_id) if row.stop_id is not None else None,
        place=_place(row.place),
        end_place=_place(row.end_place),
        start_date=row.start_date,
        start_time=row.start_time,
        end_date=row.end_date,
        end_time=row.end_time,
        day_position=row.day_position,
        end_day_position=row.end_day_position,
        note=row.note,
        url=row.url,
        details=dict(row.details),
        booking=(
            Booking(
                status=BookingStatus(booking.status),
                booked_with=booking.booked_with,
                confirmation=booking.confirmation,
                price=booking.price,
                currency=booking.currency,
                paid=PaidState(booking.paid),
                cancel_until=booking.cancel_until,
                contact=booking.contact,
            )
            if booking is not None
            else None
        ),
        document_ids=[d.file_id for d in documents],
        draft=row.draft,
    )


# -- Entities to rows -------------------------------------------------


def _write_stop(row: StopModel, stop: Stop, position: int) -> None:
    row.position = position
    row.place = asdict(stop.place)
    row.nights = stop.nights
    row.arrival_date = stop.arrival_date
    row.arrival_time = stop.arrival_time
    row.departure_time = stop.departure_time
    row.note = stop.note


def _write_item(row: PlanItemModel, item: PlanItem, position: int) -> None:
    row.position = position
    row.kind = item.kind.value
    row.subtype = item.subtype
    row.title = item.title
    row.place = asdict(item.place) if item.place else None
    row.end_place = asdict(item.end_place) if item.end_place else None
    row.start_date = item.start_date
    row.start_time = item.start_time
    row.end_date = item.end_date
    row.end_time = item.end_time
    row.day_position = item.day_position
    row.end_day_position = item.end_day_position
    row.note = item.note
    row.url = item.url
    row.details = item.details
    row.draft = item.draft


def _write_list(row: TripListModel, trip_list: TripList, position: int) -> None:
    row.position = position
    row.title = trip_list.title
    row.kind = trip_list.kind.value


def _write_entry(row: TripListEntryModel, entry: ListEntry, position: int) -> None:
    row.position = position
    row.text = entry.text
    row.done = entry.done


def _write_photo(row: TripPhotoModel, photo: TripPhoto, position: int) -> None:
    row.position = position
    row.file_id = photo.file_id
    row.day = photo.day
    row.caption = photo.caption


def _write_share(row: TripShareModel, share: TripShare, _position: int) -> None:
    row.token = share.token
    row.created = share.created
    row.expires_at = share.expires_at
    row.include_bookings = share.include_bookings
    row.include_costs = share.include_costs
