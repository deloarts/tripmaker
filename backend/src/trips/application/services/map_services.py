"""
The one way to the outside map services. It answers from the cache when it
can, counts what leaves the instance and stops at the limits, so a shared
free quota is never used up by one person and running out of it only means
"try again later".
"""

import hashlib
import json
from collections.abc import Awaitable
from collections.abc import Callable
from dataclasses import asdict
from datetime import timedelta
from math import ceil
from typing import Any

from src.platform.domain.entities.settings import MapServiceSettings
from src.platform.domain.entities.user import User
from src.platform.domain.exceptions import RateLimitedError
from src.platform.ports.outbound.repositories.settings_repository import ISettingsRepository
from src.platform.ports.outbound.request_rate_limiter import IRequestRateLimiter
from src.platform.ports.outbound.unit_of_work import IUnitOfWork
from src.shared_kernel.domain.services.clock import now_utc
from src.trips.application.services.map_credit import credit_of
from src.trips.application.services.map_credit import credit_of_trip
from src.trips.domain.entities.trip import Trip
from src.trips.domain.exceptions import MapServiceMissingError
from src.trips.domain.services.geo import Point
from src.trips.domain.services.geo import simplify
from src.trips.domain.value_objects.enums import LegMode
from src.trips.domain.value_objects.enums import MapService
from src.trips.domain.value_objects.enums import PlaceCategory
from src.trips.ports.outbound.map_services import FoundPlace
from src.trips.ports.outbound.map_services import IMapServiceFactory
from src.trips.ports.outbound.map_services import Route
from src.trips.ports.outbound.repositories.map_repository import IMapAnswerCache
from src.trips.ports.outbound.repositories.map_repository import IMapUsage

# Answers are kept only for a short while: long enough to spare repeated
# requests while people plan, short enough not to build up a copy of the
# service's data.
SEARCH_TTL = timedelta(days=1)
ROUTE_TTL = timedelta(days=1)
_HOUR = 3600
_DAY = 24 * _HOUR
# How much of the instance's day one person may use, so somebody else always
# gets an answer too.
_PERSONAL_SHARE = 0.8
# About ten metres, less than a pixel until far zoomed in.
_LINE_TOLERANCE_DEG = 0.0001
# A line this short stays within the size a place search accepts.
_MAX_SEARCH_LINE_POINTS = 200


class MapServices:
    def __init__(
        self,
        *,
        settings_repo: ISettingsRepository,
        factory: IMapServiceFactory,
        cache: IMapAnswerCache,
        usage: IMapUsage,
        limiter: IRequestRateLimiter,
        uow: IUnitOfWork,
    ) -> None:
        self._settings = settings_repo
        self._factory = factory
        self._cache = cache
        self._usage = usage
        self._limiter = limiter
        self._uow = uow

    async def available(self) -> dict[MapService, bool]:
        settings = await self._settings.get_map_services()
        return {
            MapService.SEARCH: self._factory.geocoder(settings) is not None,
            MapService.ROUTES: self._factory.router(settings) is not None,
            MapService.PLACES: self._factory.place_finder(settings) is not None,
        }

    async def credit(self) -> str:
        """Who has to be named beside an answer of the services, as text with
        links; empty when none is set up."""
        settings = await self._settings.get_map_services()
        available = await self.available()
        chosen = {
            MapService.SEARCH: settings.geocoder,
            MapService.ROUTES: settings.router,
            MapService.PLACES: settings.place_finder,
        }
        used = {name for service, name in chosen.items() if available[service]} - {"none"}
        return credit_of(used)

    async def credit_for(self, trip: Trip) -> str:
        """The same for the routes and places a trip holds."""
        return credit_of_trip(trip, (await self._settings.get_map_services()).router)

    async def usage_today(self) -> dict[MapService, int]:
        used = await self._usage.of_day(now_utc().date())
        return {service: used.get(service, 0) for service in MapService}

    async def _ask(
        self,
        user: User,
        settings: MapServiceSettings,
        service: MapService,
        request: list[Any],
        ttl: timedelta,
        call: Callable[[], Awaitable[Any]],
        *,
        fresh: bool = False,
    ) -> Any:
        """The cached answer, or that of `call`, which must be plain JSON.
        `fresh` skips the cache, for testing the settings."""
        now = now_utc()
        key = hashlib.sha256(json.dumps([service.value, *request]).encode()).hexdigest()
        cached = None if fresh else await self._cache.get(key, now)
        if cached is not None:
            return cached
        if settings.requests_per_day:
            used = sum((await self._usage.of_day(now.date())).values())
            if used >= settings.requests_per_day:
                midnight = (now + timedelta(days=1)).replace(hour=0, minute=0, second=0)
                raise RateLimitedError(
                    "The map services' daily limit of this instance is used up.",
                    retry_after_seconds=int((midnight - now).total_seconds()),
                )
        if settings.user_requests_per_hour:
            wait = await self._limiter.hit(
                f"maps:{user.id}", limit=settings.user_requests_per_hour, window_seconds=_HOUR
            )
            if wait:
                raise RateLimitedError(
                    "You asked the map services too often. Try again later.",
                    retry_after_seconds=wait,
                )
            if settings.requests_per_day:
                share = ceil(settings.requests_per_day * _PERSONAL_SHARE)
                wait = await self._limiter.hit(
                    f"maps:day:{user.id}", limit=share, window_seconds=_DAY
                )
                if wait:
                    raise RateLimitedError(
                        "You used up your share of the map services for today.",
                        retry_after_seconds=wait,
                    )
        # Counted before the call, since a failed request uses the quota too.
        await self._usage.add(now.date(), service.value)
        await self._uow.commit()
        answer = await call()
        await self._cache.put(key, answer, now + ttl)
        await self._uow.commit()
        return answer

    async def search(
        self, user: User, text: str, *, limit: int, near: Point | None, fresh: bool = False
    ) -> list[FoundPlace]:
        settings = await self._settings.get_map_services()
        geocoder = self._factory.geocoder(settings)
        if geocoder is None:
            raise MapServiceMissingError("No place search is set up.")
        words = " ".join(text.split())
        language = user.language.value
        # A tenth of a degree is precise enough to rank by and lets more
        # searches share a cached answer.
        focus = (round(near[0], 1), round(near[1], 1)) if near is not None else None

        async def call() -> Any:
            found = await geocoder.search(words, limit=limit, language=language, near=focus)
            return [asdict(p) for p in found]

        request = [settings.geocoder, words.lower(), limit, language, focus]
        answer = await self._ask(
            user, settings, MapService.SEARCH, request, SEARCH_TTL, call, fresh=fresh
        )
        return [FoundPlace(**p) for p in answer]

    async def reverse(self, user: User, point: Point) -> FoundPlace | None:
        settings = await self._settings.get_map_services()
        geocoder = self._factory.geocoder(settings)
        if geocoder is None:
            raise MapServiceMissingError("No place search is set up.")
        spot = (round(point[0], 5), round(point[1], 5))
        language = user.language.value

        async def call() -> Any:
            found = await geocoder.reverse(spot, language=language)
            return [asdict(found)] if found is not None else []

        request = [settings.geocoder, "reverse", spot, language]
        answer = await self._ask(user, settings, MapService.SEARCH, request, SEARCH_TTL, call)
        return FoundPlace(**answer[0]) if answer else None

    async def route(
        self, user: User, points: list[Point], mode: LegMode, *, fresh: bool = False
    ) -> Route:
        settings = await self._settings.get_map_services()
        router = self._factory.router(settings)
        if router is None:
            raise MapServiceMissingError("No route service is set up.")
        path = [(round(lon, 6), round(lat, 6)) for lon, lat in points]

        async def call() -> Any:
            found = await router.route(path, mode)
            line = simplify(found.geometry, _LINE_TOLERANCE_DEG)
            return {
                "distance_m": found.distance_m,
                "duration_s": found.duration_s,
                "geometry": [[round(lon, 5), round(lat, 5)] for lon, lat in line],
            }

        request = [settings.router, path, mode.value]
        answer = await self._ask(
            user, settings, MapService.ROUTES, request, ROUTE_TTL, call, fresh=fresh
        )
        return Route(**answer, provider=settings.router)

    async def places(
        self,
        user: User,
        line: list[Point],
        *,
        radius_m: int,
        categories: list[PlaceCategory],
        limit: int,
        fresh: bool = False,
    ) -> list[FoundPlace]:
        settings = await self._settings.get_map_services()
        finder = self._factory.place_finder(settings)
        if finder is None:
            raise MapServiceMissingError("No search for places is set up.")
        path = _thin([(round(lon, 4), round(lat, 4)) for lon, lat in line])
        wanted = sorted(set(categories), key=lambda c: c.value)

        async def call() -> Any:
            found = await finder.near(path, radius_m=radius_m, categories=wanted, limit=limit)
            return [asdict(p) for p in found]

        request = [settings.place_finder, path, radius_m, [c.value for c in wanted], limit]
        answer = await self._ask(
            user, settings, MapService.PLACES, request, SEARCH_TTL, call, fresh=fresh
        )
        return [FoundPlace(**p) for p in answer]


def _thin(line: list[Point]) -> list[Point]:
    if len(line) <= _MAX_SEARCH_LINE_POINTS:
        return line
    points = [[lon, lat] for lon, lat in line]
    tolerance = 0.001
    while len(points) > _MAX_SEARCH_LINE_POINTS:
        points = simplify(points, tolerance)
        tolerance *= 2
    return [(lon, lat) for lon, lat in points]
