"""Plan items with their bookings and documents, and the lists and photos of
a trip."""

from datetime import date

from src.platform.domain.entities.user import User
from src.platform.ports.outbound.repositories.stored_file_repository import IStoredFileRepository
from src.trips.application.dto.trip_commands import DayEntryCommand
from src.trips.application.dto.trip_commands import ItemCommand
from src.trips.application.dto.trip_commands import ListCommand
from src.trips.application.services.files import attachable
from src.trips.application.services.trip_builder import MAX_ITEMS
from src.trips.application.services.trip_builder import MAX_LISTS
from src.trips.application.services.trip_builder import TripBuilder
from src.trips.application.services.trip_editor import TripEditor
from src.trips.domain.entities.trip import PlanItem
from src.trips.domain.entities.trip import Trip
from src.trips.domain.entities.trip import TripList
from src.trips.domain.entities.trip import TripPhoto
from src.trips.domain.entities.trip import find
from src.trips.domain.exceptions import InvalidTripError

MAX_PHOTOS = 1000
MAX_DOCUMENTS = 20


class PlanItems:
    def __init__(
        self, *, editor: TripEditor, builder: TripBuilder, file_repo: IStoredFileRepository
    ) -> None:
        self._editor = editor
        self._builder = builder
        self._files = file_repo

    # -- Items --------------------------------------------------------

    async def _fill(self, user: User, trip: Trip, item: PlanItem, cmd: ItemCommand) -> None:
        self._builder.fill_item(trip, item, cmd)
        if len(cmd.document_ids) > MAX_DOCUMENTS:
            raise InvalidTripError("The item has too many documents.")
        known = trip.file_ids()
        ids = [await attachable(self._files, user, i, known=known) for i in cmd.document_ids]
        item.document_ids = list(dict.fromkeys(ids))

    async def add_item(
        self, user: User, trip_id: str, version: int, cmd: ItemCommand, *, draft: bool = False
    ) -> tuple[Trip, PlanItem]:
        trip = await self._editor.open(user, trip_id, version)
        if len(trip.items) >= MAX_ITEMS:
            raise InvalidTripError("The trip has too many items.")
        item = PlanItem(kind=cmd.kind, title="", draft=draft)
        await self._fill(user, trip, item, cmd)
        trip.items.append(item)
        saved = await self._editor.save(trip)
        return saved, saved.item(str(item.public_id))

    async def update_item(
        self, user: User, trip_id: str, version: int, item_id: str, cmd: ItemCommand
    ) -> Trip:
        """Saving an agent's draft confirms it, since a person looked at it."""
        trip = await self._editor.open(user, trip_id, version)
        item = trip.item(item_id)
        await self._fill(user, trip, item, cmd)
        item.draft = False
        return await self._editor.save(trip)

    async def confirm_item(self, user: User, trip_id: str, version: int, item_id: str) -> Trip:
        """Takes over one item an AI agent proposed, just as it is."""
        trip = await self._editor.open(user, trip_id, version)
        trip.item(item_id).draft = False
        return await self._editor.save(trip)

    async def delete_item(self, user: User, trip_id: str, version: int, item_id: str) -> Trip:
        trip = await self._editor.open(user, trip_id, version)
        trip.items.remove(trip.item(item_id))
        return await self._editor.save(trip)

    async def reorder_items(
        self, user: User, trip_id: str, version: int, item_ids: list[str]
    ) -> Trip:
        """Orders the named items among the places they hold together; every
        other item stays where it is. On their days the named ones follow this
        order again instead of the one they were dragged into."""
        trip = await self._editor.open(user, trip_id, version)
        if len(set(item_ids)) != len(item_ids):
            raise InvalidTripError("The new order names an item twice.")
        ordered = [trip.item(i) for i in item_ids]
        named = {i.public_id for i in ordered}
        for item in ordered:
            item.day_position = item.end_day_position = None
        following = iter(ordered)
        trip.items = [next(following) if i.public_id in named else i for i in trip.items]
        return await self._editor.save(trip)

    async def order_day(
        self, user: User, trip_id: str, version: int, day: date, entries: list[DayEntryCommand]
    ) -> Trip:
        """Remembers the order of a day. Entries of the day that are not named
        go back to the place the app gives them."""
        trip = await self._editor.open(user, trip_id, version)
        places = {(e.item_id, e.end): n for n, e in enumerate(entries)}
        if len(places) != len(entries):
            raise InvalidTripError("The new order names an entry twice.")
        for entry in entries:
            item = trip.item(entry.item_id)
            ends_later = item.end_date is not None and item.end_date != item.start_date
            if (item.end_date if entry.end else item.start_date) != day or (
                entry.end and not ends_later
            ):
                raise InvalidTripError("An entry is not on this day.")
        for item in trip.items:
            key = str(item.public_id)
            if item.start_date == day:
                item.day_position = places.get((key, False))
            if item.end_date == day:
                item.end_day_position = places.get((key, True))
        return await self._editor.save(trip)

    # -- Lists --------------------------------------------------------

    async def add_list(self, user: User, trip_id: str, version: int, cmd: ListCommand) -> Trip:
        trip = await self._editor.open(user, trip_id, version)
        if len(trip.lists) >= MAX_LISTS:
            raise InvalidTripError("The trip has too many lists.")
        trip_list = TripList(title="")
        self._builder.fill_list(trip_list, cmd)
        trip.lists.append(trip_list)
        return await self._editor.save(trip)

    async def update_list(
        self, user: User, trip_id: str, version: int, list_id: str, cmd: ListCommand
    ) -> Trip:
        trip = await self._editor.open(user, trip_id, version)
        self._builder.fill_list(find(trip.lists, list_id, "list"), cmd)
        return await self._editor.save(trip)

    async def delete_list(self, user: User, trip_id: str, version: int, list_id: str) -> Trip:
        trip = await self._editor.open(user, trip_id, version)
        trip.lists.remove(find(trip.lists, list_id, "list"))
        return await self._editor.save(trip)

    # -- Photos -------------------------------------------------------

    async def add_photo(
        self,
        user: User,
        trip_id: str,
        version: int,
        *,
        file_id: str,
        day: date | None,
        caption: str,
    ) -> Trip:
        trip = await self._editor.open(user, trip_id, version)
        if len(trip.photos) >= MAX_PHOTOS:
            raise InvalidTripError("The trip has too many photos.")
        stored = await attachable(self._files, user, file_id, known=trip.file_ids(), image=True)
        trip.photos.append(TripPhoto(file_id=stored, day=day, caption=caption.strip()))
        return await self._editor.save(trip)

    async def update_photo(
        self,
        user: User,
        trip_id: str,
        version: int,
        photo_id: str,
        *,
        day: date | None,
        caption: str,
    ) -> Trip:
        trip = await self._editor.open(user, trip_id, version)
        photo = find(trip.photos, photo_id, "photo")
        photo.day, photo.caption = day, caption.strip()
        return await self._editor.save(trip)

    async def delete_photo(self, user: User, trip_id: str, version: int, photo_id: str) -> Trip:
        trip = await self._editor.open(user, trip_id, version)
        trip.photos.remove(find(trip.photos, photo_id, "photo"))
        return await self._editor.save(trip)
