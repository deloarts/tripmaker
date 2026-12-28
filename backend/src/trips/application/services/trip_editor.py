"""What every change to a trip has in common: load it for the caller, check
their role and the version they saw, save it under the next version and tell
the open views of the other members."""

from datetime import date
from datetime import timedelta

from src.platform.domain.entities.user import User
from src.platform.domain.exceptions import PermissionDeniedError
from src.platform.domain.value_objects.permission import Permission
from src.platform.ports.outbound.unit_of_work import IUnitOfWork
from src.shared_kernel.domain.services.clock import now_utc
from src.trips.domain.entities.trip import Trip
from src.trips.domain.exceptions import InvalidTripError
from src.trips.domain.exceptions import TripChangedError
from src.trips.domain.exceptions import TripNotFoundError
from src.trips.domain.services.access import require_role
from src.trips.domain.services.access import view_of
from src.trips.domain.services.schedule import check_dates
from src.trips.domain.value_objects.enums import TripRole
from src.trips.ports.outbound.live_publisher import ILivePublisher
from src.trips.ports.outbound.live_publisher import trip_channel
from src.trips.ports.outbound.repositories.trip_repository import ITripRepository


class TripEditor:
    def __init__(self, *, trip_repo: ITripRepository, live: ILivePublisher, uow: IUnitOfWork):
        self._trips = trip_repo
        self._live = live
        self._uow = uow

    async def view(self, user: User, trip_id: str) -> Trip:
        """The trip for reading only, for its members and, when it is open to
        everybody signed in, for visitors without its private parts."""
        trip = await self._trips.get_by_public_id(trip_id)
        if trip is None:
            raise TripNotFoundError("Trip not found.")
        return view_of(trip, user)

    async def read(self, user: User, trip_id: str, role: TripRole = TripRole.VIEWER) -> Trip:
        """The whole trip for a member who holds at least `role`."""
        trip = await self._trips.get_by_public_id(trip_id)
        if trip is None:
            raise TripNotFoundError("Trip not found.")
        require_role(trip, user, role)
        return trip

    async def open(
        self, user: User, trip_id: str, version: int, role: TripRole = TripRole.EDITOR
    ) -> Trip:
        """The trip for a change, refused when the caller saw an older one."""
        trip = await self.read(user, trip_id, role)
        if trip.version != version:
            raise TripChangedError("The trip was changed in the meantime. Load it again.")
        return trip

    async def save(self, trip: Trip) -> Trip:
        check_dates(trip)
        trip.changed = now_utc()
        saved = await self._trips.save(trip)
        await self._uow.commit()
        await self.announce(saved)
        return saved

    async def announce(self, trip: Trip) -> None:
        await self._live.publish(trip_channel(trip.public_id), {"version": trip.version})


def assert_may_create(user: User) -> None:
    if not user.has_permission(Permission.WRITE_TRIPS):
        raise PermissionDeniedError("You may not create trips.")


def shifted(day: date | None, days: int) -> date | None:
    if day is None:
        return None
    try:
        return day + timedelta(days=days)
    except OverflowError as exc:
        raise InvalidTripError("A date would move out of the calendar.") from exc
