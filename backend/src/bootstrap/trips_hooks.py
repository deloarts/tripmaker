"""Registers what the trips package adds to Platform: who may read the files
of a trip, which public ids resolve to a trip, what the nightly purge
removes, and its webhook events."""

from datetime import timedelta
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from src.platform.adapters.inbound.api import deps
from src.platform.adapters.inbound.api.deps import Platform
from src.platform.adapters.outbound.persistence.public_id_lookup import PublicIdSource
from src.platform.adapters.outbound.persistence.public_id_lookup import register_public_id_sources
from src.platform.domain.entities.settings import RetentionSettings
from src.platform.domain.entities.user import User
from src.platform.domain.value_objects.webhook_event import register_webhook_event
from src.shared_kernel.domain.services.clock import now_utc
from src.trips.adapters.outbound.persistence.models.trip_models import PlanItemModel
from src.trips.adapters.outbound.persistence.models.trip_models import StopModel
from src.trips.adapters.outbound.persistence.models.trip_models import TripModel
from src.trips.adapters.outbound.persistence.repositories.map_repository import (
    SqlAlchemyMapAnswerCache,
)
from src.trips.adapters.outbound.persistence.repositories.map_repository import SqlAlchemyMapUsage
from src.trips.adapters.outbound.persistence.repositories.trip_repository import (
    SqlAlchemyTripRepository,
)
from src.trips.application.services.files import TripFileAccess
from src.trips.application.use_cases.trips.send_reminders import SendTripReminders
from src.trips.application.webhook_events import TRIP_REMINDER
from src.trips.domain.services.access import can_view

TRIP = "trip"

_registered = False


class TripAccess:
    """Whoever may see a trip opens it by any of its public ids."""

    def __init__(self, db: AsyncSession) -> None:
        self._trips = SqlAlchemyTripRepository(db)

    async def route(self, actor: User, public_id: UUID) -> str | None:
        trip = await self._trips.get_for_access(str(public_id))
        if trip is None or not can_view(trip, actor):
            return None
        return f"/trips/{public_id}"


def _file_access(db: AsyncSession) -> TripFileAccess:
    return TripFileAccess(SqlAlchemyTripRepository(db))


# The daily limit reads the count of today only; a month allows a look back.
KEEP_USAGE = timedelta(days=31)


class _MapPurger:
    """Removes the cached answers of the map services that have expired, and
    old counts of how often the services were asked."""

    def __init__(self, db: AsyncSession) -> None:
        self._cache = SqlAlchemyMapAnswerCache(db)
        self._usage = SqlAlchemyMapUsage(db)

    async def __call__(self, _settings: RetentionSettings) -> int:
        now = now_utc()
        return await self._cache.purge(now) + await self._usage.purge(now.date() - KEEP_USAGE)


def trip_reminders(p: Platform) -> SendTripReminders:
    return SendTripReminders(
        trip_repo=SqlAlchemyTripRepository(p.db),
        user_repo=p.users,
        group_repo=p.groups,
        settings_repo=p.settings,
        mailer=deps.mailer(p),
        webhooks=p.webhooks,
        uow=p.uow,
    )


def register_trips_hooks() -> None:
    """Idempotent, since tests build the app more than once."""
    global _registered
    if _registered:
        return
    deps.register_file_access(_file_access)
    deps.register_retention_purger(_MapPurger)
    deps.register_public_id_access(TRIP, TripAccess)
    register_public_id_sources(
        [
            PublicIdSource(model=TripModel, kind=TRIP),
            PublicIdSource(
                model=StopModel,
                kind=TRIP,
                target=TripModel.public_id,
                joins=((TripModel, TripModel.id == StopModel.trip_id),),
            ),
            PublicIdSource(
                model=PlanItemModel,
                kind=TRIP,
                target=TripModel.public_id,
                joins=((TripModel, TripModel.id == PlanItemModel.trip_id),),
            ),
        ]
    )
    register_webhook_event(TRIP_REMINDER)
    _registered = True
