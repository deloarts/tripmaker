"""
The dates of a trip, derived from its start, the nights of each stop and the
days its legs take. Nothing here is stored, so inserting a stop moves every
date after it. A fixed arrival wins over the derived date, and the days
between the two are reported instead of being changed silently.
"""

from dataclasses import dataclass
from datetime import UTC
from datetime import date
from datetime import datetime
from datetime import timedelta
from datetime import tzinfo
from uuid import UUID
from zoneinfo import ZoneInfo
from zoneinfo import ZoneInfoNotFoundError

from src.trips.domain.entities.trip import PlanItem
from src.trips.domain.entities.trip import Trip
from src.trips.domain.exceptions import InvalidTripError

# Far enough from the ends of the calendar that no sum of nights and days can
# leave it. A trip whose dates cannot be computed could not be opened again.
FIRST_YEAR = 1900
LAST_YEAR = 2200


@dataclass(frozen=True)
class StopDates:
    stop: UUID
    arrival: date | None
    departure: date | None
    # The fixed arrival minus the date the trip gets there: positive days are
    # unplanned, negative ones are missing. 0 without a fixed arrival.
    off_by_days: int = 0


def check_dates(trip: Trip) -> None:
    days = [trip.start_date, trip.end_date, *(s.arrival_date for s in trip.stops)]
    days += [d for i in trip.items for d in (i.start_date, i.end_date)]
    if any(d is not None and not FIRST_YEAR <= d.year <= LAST_YEAR for d in days):
        raise InvalidTripError(f"Dates must lie between {FIRST_YEAR} and {LAST_YEAR}.")


def _first_day(trip: Trip) -> date | None:
    """The start date. Without one, and without a fixed arrival to count
    from, the trip begins with its first dated item, such as a booked flight."""
    if trip.start_date is not None or any(s.arrival_date for s in trip.stops):
        return trip.start_date
    return min((i.start_date for i in trip.items if i.start_date is not None), default=None)


def stop_dates(trip: Trip) -> list[StopDates]:
    result: list[StopDates] = []
    reached = _first_day(trip)
    for index, stop in enumerate(trip.stops):
        if index and reached is not None:
            leg = trip.leg_after(trip.stops[index - 1])
            reached += timedelta(days=leg.days if leg is not None else 0)
        arrival = stop.arrival_date or reached
        off = (arrival - reached).days if arrival is not None and reached is not None else 0
        departure = arrival + timedelta(days=stop.nights) if arrival is not None else None
        result.append(StopDates(stop.public_id, arrival, departure, off))
        reached = departure
    return result


def trip_span(trip: Trip) -> tuple[date | None, date | None]:
    """The first and the last day of the trip, from its planned start and end,
    its stops and its dated items."""
    days: list[date] = [d for d in (trip.start_date, trip.end_date) if d is not None]
    for dates in stop_dates(trip):
        days.extend(d for d in (dates.arrival, dates.departure) if d is not None)
    for item in trip.items:
        days.extend(d for d in (item.start_date, item.end_date) if d is not None)
    return (min(days), max(days)) if days else (None, None)


def item_zone(trip: Trip, item: PlanItem, *, end: bool = False) -> str:
    """The IANA zone the item's start (or end) time is in: that of its own
    place, else that of its stop, else empty."""
    place = (item.end_place if end else None) or item.place
    if place is not None and place.time_zone:
        return place.time_zone
    stop = next((s for s in trip.stops if s.public_id == item.stop), None)
    return stop.place.time_zone if stop is not None else ""


def zone_of(name: str) -> tzinfo:
    """The zone behind an IANA name, UTC for an empty or unknown one."""
    try:
        return ZoneInfo(name)
    except (ValueError, ZoneInfoNotFoundError):
        return UTC


def local_time(trip: Trip, item: PlanItem, now: datetime) -> datetime:
    """The present on the clocks at the item's place, without a zone, to
    compare it with the plan's local times."""
    return now.astimezone(zone_of(item_zone(trip, item))).replace(tzinfo=None)
