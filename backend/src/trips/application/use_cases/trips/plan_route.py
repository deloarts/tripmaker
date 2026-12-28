"""The stops of a trip and the legs between them."""

from collections.abc import Collection
from dataclasses import dataclass

from src.platform.domain.entities.user import User
from src.platform.domain.exceptions import RateLimitedError
from src.trips.application.dto.trip_commands import LegCommand
from src.trips.application.dto.trip_commands import PlaceCommand
from src.trips.application.dto.trip_commands import StopCommand
from src.trips.application.services.map_services import MapServices
from src.trips.application.services.trip_builder import MAX_STOPS
from src.trips.application.services.trip_builder import MAX_VIA
from src.trips.application.services.trip_builder import TripBuilder
from src.trips.application.services.trip_editor import TripEditor
from src.trips.domain.entities.trip import Leg
from src.trips.domain.entities.trip import Stop
from src.trips.domain.entities.trip import Trip
from src.trips.domain.exceptions import InvalidTripError
from src.trips.domain.exceptions import MapServiceError
from src.trips.domain.exceptions import MapServiceMissingError
from src.trips.domain.exceptions import NoRouteError
from src.trips.domain.services.gpx import read_gpx
from src.trips.domain.services.legs import redraw_around
from src.trips.domain.services.legs import straighten
from src.trips.domain.services.legs import sync_legs
from src.trips.domain.services.legs import waypoints
from src.trips.domain.value_objects.enums import LegMode
from src.trips.domain.value_objects.enums import LegSource
from src.trips.domain.value_objects.enums import MapService
from src.trips.domain.value_objects.enums import RouteProblem

# A change to the stops touches two legs; an import may touch many, and the
# rest is routed on request.
MAX_ROUTED_AT_ONCE = 10


@dataclass
class RouteResult:
    trip: Trip
    # None when nothing went wrong.
    problem: RouteProblem | None = None


class PlanRoute:
    def __init__(self, *, editor: TripEditor, builder: TripBuilder, maps: MapServices) -> None:
        self._editor = editor
        self._builder = builder
        self._maps = maps

    # -- Stops --------------------------------------------------------

    async def add_stop(
        self, user: User, trip_id: str, version: int, cmd: StopCommand, *, position: int | None
    ) -> RouteResult:
        trip = await self._editor.open(user, trip_id, version)
        if len(trip.stops) >= MAX_STOPS:
            raise InvalidTripError("The trip has too many places.")
        stop = Stop(place=self._builder.place(cmd.place))
        self._builder.fill_stop(stop, cmd)
        trip.stops.insert(len(trip.stops) if position is None else position, stop)
        return await self._save(user, trip)

    async def update_stop(
        self, user: User, trip_id: str, version: int, stop_id: str, cmd: StopCommand
    ) -> RouteResult:
        trip = await self._editor.open(user, trip_id, version)
        stop = trip.stop(stop_id)
        place = self._builder.place(cmd.place)
        moved = place.point != stop.place.point
        stop.place = place
        self._builder.fill_stop(stop, cmd)
        if moved:
            redraw_around(trip, stop)
        return await self._save(user, trip)

    async def delete_stop(
        self, user: User, trip_id: str, version: int, stop_id: str
    ) -> RouteResult:
        """What was planned at the stop stays in the trip without a stop."""
        trip = await self._editor.open(user, trip_id, version)
        stop = trip.stop(stop_id)
        trip.stops.remove(stop)
        for item in trip.items:
            if item.stop == stop.public_id:
                item.stop = None
        return await self._save(user, trip)

    async def reorder(
        self, user: User, trip_id: str, version: int, stop_ids: list[str]
    ) -> RouteResult:
        trip = await self._editor.open(user, trip_id, version)
        if sorted(stop_ids) != sorted(str(s.public_id) for s in trip.stops):
            raise InvalidTripError("The new order must name every place exactly once.")
        trip.stops = [trip.stop(i) for i in stop_ids]
        return await self._save(user, trip)

    async def import_gpx(self, user: User, trip_id: str, version: int, data: bytes) -> RouteResult:
        """Appends the waypoints or route points of a GPX file as stops."""
        trip = await self._editor.open(user, trip_id, version)
        points = read_gpx(data)
        if len(trip.stops) + len(points) > MAX_STOPS:
            raise InvalidTripError("The trip would get too many places.")
        for number, point in enumerate(points, start=len(trip.stops) + 1):
            place = PlaceCommand(name=point.name or f"#{number}", lat=point.lat, lon=point.lon)
            trip.stops.append(Stop(place=self._builder.place(place), note=point.note))
        return await self._save(user, trip)

    # -- Legs ---------------------------------------------------------

    async def update_leg(
        self, user: User, trip_id: str, version: int, leg_id: str, cmd: LegCommand
    ) -> RouteResult:
        trip = await self._editor.open(user, trip_id, version)
        leg = trip.leg(leg_id)
        if len(cmd.via) > MAX_VIA:
            raise InvalidTripError("A leg has too many points on its way.")
        via = [self._builder.place(p) for p in cmd.via]
        same_way = cmd.mode is leg.mode and via == leg.via and leg.source is LegSource.ROUTED
        leg.mode, leg.via, leg.days, leg.note = cmd.mode, via, cmd.days, cmd.note
        if cmd.distance_m is not None or cmd.duration_s is not None:
            straighten(trip, leg)
            leg.source = LegSource.TYPED
            leg.distance_m = cmd.distance_m if cmd.distance_m is not None else leg.distance_m
            leg.duration_s = cmd.duration_s
        elif not same_way:
            straighten(trip, leg)
        return await self._save(user, trip)

    async def route_all(self, user: User, trip_id: str, version: int) -> RouteResult:
        """Routes the legs that are still straight lines, for example after a
        service was set up or a quota was used up."""
        trip = await self._editor.open(user, trip_id, version)
        return await self._save(user, trip)

    async def _save(self, user: User, trip: Trip) -> RouteResult:
        sync_legs(trip)
        problem = await self._route(user, trip, trip.legs)
        return RouteResult(await self._editor.save(trip), problem)

    async def _route(self, user: User, trip: Trip, legs: Collection[Leg]) -> RouteProblem | None:
        """Puts straight legs on the road. A failure never blocks the change:
        the leg stays a straight line and the caller hears why."""
        waiting = [leg for leg in legs if leg.source is LegSource.STRAIGHT and leg.mode.routable]
        if not waiting or not (await self._maps.available())[MapService.ROUTES]:
            return None
        problem: RouteProblem | None = None
        for leg in waiting[:MAX_ROUTED_AT_ONCE]:
            try:
                await self._route_one(user, trip, leg)
            except NoRouteError:
                problem = problem or RouteProblem.NO_ROUTE
            except RateLimitedError:
                return RouteProblem.LIMIT
            except (MapServiceError, MapServiceMissingError):
                return RouteProblem.UNAVAILABLE
        return problem

    async def _route_one(self, user: User, trip: Trip, leg: Leg) -> None:
        points = waypoints(trip, leg)
        if len(set(points)) < 2:
            leg.distance_m = leg.duration_s = 0
            return
        route = await self._maps.route(user, points, LegMode(leg.mode))
        leg.source = LegSource.ROUTED
        leg.provider = route.provider
        leg.distance_m = route.distance_m
        leg.duration_s = route.duration_s
        leg.geometry = route.geometry
