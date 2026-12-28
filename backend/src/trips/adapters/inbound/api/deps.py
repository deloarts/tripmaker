"""
Dependency providers of the trips package: its repositories on the request's
session and the use cases built from them. The live channel, the map
services and the time zone lookup are separate providers, so the tests swap
them for in-process fakes.
"""

from functools import cache

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.platform.adapters.inbound.api.deps import Platform
from src.platform.adapters.inbound.api.deps import get_instance_facts
from src.platform.adapters.inbound.api.deps import get_manage_files
from src.platform.adapters.inbound.api.deps import get_password_confirmation
from src.platform.adapters.inbound.api.deps import get_platform
from src.platform.adapters.inbound.api.deps import get_replay_guard
from src.platform.adapters.inbound.api.deps import get_request_rate_limiter
from src.platform.adapters.inbound.api.deps import passkey_verifier
from src.platform.adapters.inbound.api.deps import tokens
from src.platform.application.services.password_confirmation import PasswordConfirmation
from src.platform.application.use_cases.files.manage_files import ManageFiles
from src.platform.infrastructure.redis_client import get_redis
from src.platform.ports.outbound.instance_facts import IInstanceFacts
from src.platform.ports.outbound.replay_guard import IReplayGuard
from src.platform.ports.outbound.request_rate_limiter import IRequestRateLimiter
from src.trips.adapters.outbound.external.live_updates import RedisLivePublisher
from src.trips.adapters.outbound.external.map_service_factory import MapServiceFactory
from src.trips.adapters.outbound.external.time_zone_lookup import OfflineTimeZoneLookup
from src.trips.adapters.outbound.persistence.repositories.map_repository import (
    SqlAlchemyMapAnswerCache,
)
from src.trips.adapters.outbound.persistence.repositories.map_repository import (
    SqlAlchemyMapSourceRepository,
)
from src.trips.adapters.outbound.persistence.repositories.map_repository import SqlAlchemyMapUsage
from src.trips.adapters.outbound.persistence.repositories.trip_repository import (
    SqlAlchemyTripRepository,
)
from src.trips.application.services.map_services import MapServices
from src.trips.application.services.trip_builder import TripBuilder
from src.trips.application.services.trip_editor import TripEditor
from src.trips.application.use_cases.accounts.delete_account import DeleteAccountData
from src.trips.application.use_cases.accounts.delete_own_account import DeleteOwnAccount
from src.trips.application.use_cases.accounts.export_own_data import ExportOwnData
from src.trips.application.use_cases.maps.manage_map_sources import ManageMapSources
from src.trips.application.use_cases.trips.import_trip import ImportTrip
from src.trips.application.use_cases.trips.manage_trips import ManageTrips
from src.trips.application.use_cases.trips.plan_items import PlanItems
from src.trips.application.use_cases.trips.plan_route import PlanRoute
from src.trips.application.use_cases.trips.public_trip import ReadPublicTrip
from src.trips.ports.outbound.live_publisher import ILiveChannel
from src.trips.ports.outbound.map_services import IMapServiceFactory
from src.trips.ports.outbound.map_services import ITimeZoneLookup


class Trips:
    """The trips repositories of one request, on the request's session."""

    def __init__(self, db: AsyncSession) -> None:
        self.trips = SqlAlchemyTripRepository(db)
        self.map_sources = SqlAlchemyMapSourceRepository(db)
        self.map_answers = SqlAlchemyMapAnswerCache(db)
        self.map_usage = SqlAlchemyMapUsage(db)


def get_trips(p: Platform = Depends(get_platform)) -> Trips:
    return Trips(p.db)


@cache
def _live() -> RedisLivePublisher:
    return RedisLivePublisher(get_redis())


def get_live() -> ILiveChannel:
    return _live()


def get_map_service_factory() -> IMapServiceFactory:
    return MapServiceFactory()


def get_time_zones() -> ITimeZoneLookup:
    return OfflineTimeZoneLookup()


def get_trip_editor(
    p: Platform = Depends(get_platform),
    t: Trips = Depends(get_trips),
    live: ILiveChannel = Depends(get_live),
) -> TripEditor:
    return TripEditor(trip_repo=t.trips, live=live, uow=p.uow)


def get_trip_builder(zones: ITimeZoneLookup = Depends(get_time_zones)) -> TripBuilder:
    return TripBuilder(zones)


def get_map_services(
    p: Platform = Depends(get_platform),
    t: Trips = Depends(get_trips),
    factory: IMapServiceFactory = Depends(get_map_service_factory),
    limiter: IRequestRateLimiter = Depends(get_request_rate_limiter),
) -> MapServices:
    return MapServices(
        settings_repo=p.settings,
        factory=factory,
        cache=t.map_answers,
        usage=t.map_usage,
        limiter=limiter,
        uow=p.uow,
    )


def get_manage_map_sources(
    p: Platform = Depends(get_platform), t: Trips = Depends(get_trips)
) -> ManageMapSources:
    return ManageMapSources(source_repo=t.map_sources, audit=p.audit, uow=p.uow)


def get_manage_trips(
    p: Platform = Depends(get_platform),
    t: Trips = Depends(get_trips),
    editor: TripEditor = Depends(get_trip_editor),
) -> ManageTrips:
    return ManageTrips(
        editor=editor,
        trip_repo=t.trips,
        user_repo=p.users,
        group_repo=p.groups,
        file_repo=p.files,
        features=p.settings,
        privacy=p.settings,
        uow=p.uow,
    )


def get_import_trip(
    p: Platform = Depends(get_platform),
    editor: TripEditor = Depends(get_trip_editor),
    builder: TripBuilder = Depends(get_trip_builder),
    uploads: ManageFiles = Depends(get_manage_files),
) -> ImportTrip:
    return ImportTrip(editor=editor, builder=builder, privacy=p.settings, uploads=uploads)


def get_plan_route(
    editor: TripEditor = Depends(get_trip_editor),
    builder: TripBuilder = Depends(get_trip_builder),
    maps: MapServices = Depends(get_map_services),
) -> PlanRoute:
    return PlanRoute(editor=editor, builder=builder, maps=maps)


def get_plan_items(
    p: Platform = Depends(get_platform),
    editor: TripEditor = Depends(get_trip_editor),
    builder: TripBuilder = Depends(get_trip_builder),
) -> PlanItems:
    return PlanItems(editor=editor, builder=builder, file_repo=p.files)


def get_read_public_trip(
    p: Platform = Depends(get_platform), t: Trips = Depends(get_trips)
) -> ReadPublicTrip:
    return ReadPublicTrip(trip_repo=t.trips, features=p.settings)


def get_delete_account_data(
    p: Platform = Depends(get_platform), t: Trips = Depends(get_trips)
) -> DeleteAccountData:
    return DeleteAccountData(trip_repo=t.trips, user_repo=p.users, group_repo=p.groups)


def get_delete_own_account(
    p: Platform = Depends(get_platform),
    account: DeleteAccountData = Depends(get_delete_account_data),
    facts: IInstanceFacts = Depends(get_instance_facts),
    replay: IReplayGuard = Depends(get_replay_guard),
    confirmation: PasswordConfirmation = Depends(get_password_confirmation),
) -> DeleteOwnAccount:
    return DeleteOwnAccount(
        user_repo=p.users,
        key_repo=p.api_keys,
        passkey_repo=p.passkeys,
        file_repo=p.files,
        security_events=p.security_events,
        account=account,
        facts=facts,
        confirmation=confirmation,
        tokens=tokens(),
        verifier=passkey_verifier(),
        replay=replay,
        webhooks=p.webhooks,
        uow=p.uow,
    )


def get_export_own_data(
    p: Platform = Depends(get_platform), t: Trips = Depends(get_trips)
) -> ExportOwnData:
    return ExportOwnData(trip_repo=t.trips, user_repo=p.users)
