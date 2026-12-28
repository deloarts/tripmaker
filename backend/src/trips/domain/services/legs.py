"""Keeps one leg between every two consecutive stops."""

from itertools import pairwise

from src.trips.domain.entities.trip import Leg
from src.trips.domain.entities.trip import Stop
from src.trips.domain.entities.trip import Trip
from src.trips.domain.services.geo import path_length_m
from src.trips.domain.value_objects.enums import LegMode
from src.trips.domain.value_objects.enums import LegSource


def sync_legs(trip: Trip) -> None:
    """Legs whose two stops still follow each other stay as they are; a new
    pair gets a straight one in the mode its first stop left with before.
    Legs between stops that no longer follow each other go."""
    known = {(leg.from_stop, leg.to_stop): leg for leg in trip.legs}
    mode_from = {leg.from_stop: leg.mode for leg in trip.legs}
    legs: list[Leg] = []
    for a, b in pairwise(trip.stops):
        leg = known.get((a.public_id, b.public_id))
        if leg is None:
            mode = mode_from.get(a.public_id, LegMode.DRIVE)
            leg = Leg(from_stop=a.public_id, to_stop=b.public_id, mode=mode)
            straighten(trip, leg)
        legs.append(leg)
    trip.legs = legs


def ends_of(trip: Trip, leg: Leg) -> tuple[Stop, Stop]:
    return trip.stop(str(leg.from_stop)), trip.stop(str(leg.to_stop))


def waypoints(trip: Trip, leg: Leg) -> list[tuple[float, float]]:
    start, end = ends_of(trip, leg)
    return [start.place.point, *(p.point for p in leg.via), end.place.point]


def straighten(trip: Trip, leg: Leg) -> None:
    """Falls back to straight lines through the via points, which know a
    distance but no duration."""
    points = waypoints(trip, leg)
    leg.source = LegSource.STRAIGHT
    leg.provider = ""
    leg.geometry = [[lon, lat] for lon, lat in points]
    leg.distance_m = path_length_m(points)
    leg.duration_s = None


def redraw_around(trip: Trip, stop: Stop) -> None:
    """After a stop moved: its legs no longer start or end where it is. Typed
    values stay, since the person who typed them knows better."""
    for leg in trip.legs:
        if stop.public_id not in (leg.from_stop, leg.to_stop):
            continue
        if leg.source is LegSource.TYPED:
            leg.geometry = [[lon, lat] for lon, lat in waypoints(trip, leg)]
        else:
            straighten(trip, leg)
