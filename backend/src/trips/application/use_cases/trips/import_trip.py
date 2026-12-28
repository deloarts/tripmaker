"""Makes a new trip from a trip file. Everything in the file passes the same
checks as if it had been typed in."""

from collections.abc import Callable

from src.platform.application.use_cases.files.manage_files import ManageFiles
from src.platform.domain.entities.stored_file import StoredFile
from src.platform.domain.entities.user import User
from src.platform.domain.exceptions import PayloadTooLargeError
from src.platform.domain.exceptions import UnsupportedFileTypeError
from src.platform.ports.outbound.privacy_defaults import IPrivacyDefaults
from src.shared_kernel.domain.services.clock import now_utc
from src.trips.application.dto.trip_commands import ImportedItem
from src.trips.application.dto.trip_commands import ImportedLeg
from src.trips.application.dto.trip_commands import ImportTripCommand
from src.trips.application.services.trip_builder import MAX_ITEMS
from src.trips.application.services.trip_builder import MAX_LISTS
from src.trips.application.services.trip_builder import MAX_STOPS
from src.trips.application.services.trip_builder import MAX_VIA
from src.trips.application.services.trip_builder import TripBuilder
from src.trips.application.services.trip_editor import TripEditor
from src.trips.application.services.trip_editor import assert_may_create
from src.trips.application.use_cases.trips.plan_items import MAX_PHOTOS
from src.trips.domain.entities.trip import Leg
from src.trips.domain.entities.trip import PlanItem
from src.trips.domain.entities.trip import Stop
from src.trips.domain.entities.trip import Trip
from src.trips.domain.entities.trip import TripList
from src.trips.domain.entities.trip import TripMember
from src.trips.domain.entities.trip import TripPhoto
from src.trips.domain.exceptions import InvalidTripError
from src.trips.domain.exceptions import InvalidTripFileError
from src.trips.domain.services.legs import straighten
from src.trips.domain.services.legs import sync_legs
from src.trips.domain.value_objects.enums import LegSource
from src.trips.domain.value_objects.enums import TripRole


class ImportTrip:
    def __init__(
        self,
        *,
        editor: TripEditor,
        builder: TripBuilder,
        privacy: IPrivacyDefaults,
        uploads: ManageFiles,
    ) -> None:
        self._editor = editor
        self._privacy = privacy
        self._builder = builder
        self._uploads = uploads

    async def execute(
        self,
        user: User,
        cmd: ImportTripCommand,
        content: Callable[[str], bytes] | None = None,
    ) -> Trip:
        """The importing person becomes the only member and the owner.
        `content` reads one of the files that came along."""
        assert_may_create(user)
        now = now_utc()
        trip = Trip(title="", currency="", created=now, changed=now)
        trip.members = [TripMember(user_id=user.id, role=TripRole.OWNER, created=now)]
        trip.visibility = (await self._privacy.get_privacy()).visibility_for(None)
        try:
            self._fill(trip, cmd)
            # Last, so a file that is refused for its plan stores nothing.
            await self._attach_files(user, trip, cmd, content)
            return await self._editor.save(trip)
        except InvalidTripError as exc:
            raise InvalidTripFileError(str(exc)) from exc

    async def _attach_files(
        self,
        user: User,
        trip: Trip,
        cmd: ImportTripCommand,
        content: Callable[[str], bytes] | None,
    ) -> None:
        """Every file is stored like an upload of the person, once however
        often the trip names it. When a later one is refused, the nightly
        sweep removes the earlier ones as unused."""
        stored: dict[str, StoredFile] = {}

        async def store(name: str, *, image: bool) -> int:
            if name not in stored:
                file = cmd.files.get(name)
                if file is None or content is None:
                    raise InvalidTripError("The trip names a file that did not come along.")
                try:
                    stored[name] = await self._uploads.upload(
                        user,
                        data=content(name),
                        file_name=file.name,
                        content_type=file.content_type,
                    )
                except (PayloadTooLargeError, UnsupportedFileTypeError) as exc:
                    raise InvalidTripError(f"{file.name}: {exc}") from exc
            if image and stored[name].thumbnail_hash is None:
                raise InvalidTripError("A photo of the trip is not an image.")
            return stored[name].id

        if len(cmd.photos) > MAX_PHOTOS:
            raise InvalidTripError("The trip has too many photos.")
        if cmd.cover is not None:
            trip.cover_file_id = await store(cmd.cover, image=True)
        for photo in cmd.photos:
            file_id = await store(photo.file, image=True)
            caption = photo.caption.strip()
            trip.photos.append(TripPhoto(file_id=file_id, day=photo.day, caption=caption))
        for item, item_cmd in zip(trip.items, cmd.items, strict=True):
            item.document_ids = [await store(name, image=False) for name in item_cmd.documents]

    def _fill(self, trip: Trip, cmd: ImportTripCommand) -> None:
        if len(cmd.stops) > MAX_STOPS:
            raise InvalidTripError("The trip has too many places.")
        if len(cmd.items) > MAX_ITEMS:
            raise InvalidTripError("The trip has too many items.")
        if len(cmd.lists) > MAX_LISTS:
            raise InvalidTripError("The trip has too many lists.")
        self._builder.fill_trip(trip, cmd.trip)
        for stop_cmd in cmd.stops:
            stop = Stop(place=self._builder.place(stop_cmd.place))
            self._builder.fill_stop(stop, stop_cmd)
            trip.stops.append(stop)
        sync_legs(trip)
        if len(cmd.legs) > len(trip.legs):
            raise InvalidTripError("The trip has more legs than ways between its places.")
        for leg, leg_cmd in zip(trip.legs, cmd.legs, strict=False):
            self._fill_leg(trip, leg, leg_cmd)
        trip.items = [self._item(trip, i) for i in cmd.items]
        for list_cmd in cmd.lists:
            trip_list = TripList(title="")
            self._builder.fill_list(trip_list, list_cmd)
            trip.lists.append(trip_list)

    def _fill_leg(self, trip: Trip, leg: Leg, cmd: ImportedLeg) -> None:
        if len(cmd.leg.via) > MAX_VIA:
            raise InvalidTripError("A leg has too many points on its way.")
        leg.mode, leg.days, leg.note = cmd.leg.mode, cmd.leg.days, cmd.leg.note
        leg.via = [self._builder.place(p) for p in cmd.leg.via]
        straighten(trip, leg)
        routed = cmd.source is LegSource.ROUTED and len(cmd.geometry) > 1
        if not routed and cmd.source is not LegSource.TYPED:
            return
        leg.source = cmd.source
        if cmd.leg.distance_m is not None:
            leg.distance_m = cmd.leg.distance_m
        leg.duration_s = cmd.leg.duration_s
        if routed:
            leg.geometry = cmd.geometry
            leg.provider = cmd.provider

    def _item(self, trip: Trip, cmd: ImportedItem) -> PlanItem:
        item = PlanItem(kind=cmd.item.kind, title="")
        self._builder.fill_item(trip, item, cmd.item)
        item.day_position, item.end_day_position = cmd.day_position, cmd.end_day_position
        if cmd.stop is not None:
            if not 0 <= cmd.stop < len(trip.stops):
                raise InvalidTripError("An item belongs to a place that is not in the file.")
            item.stop = trip.stops[cmd.stop].public_id
        return item
