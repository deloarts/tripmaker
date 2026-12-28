"""
iCalendar (RFC 5545) for the calendar app. An item with a time becomes an
event in the zone of its place, one without a time and every stop an all-day
event. The zones are named by their IANA id without a VTIMEZONE block, which
the common calendar apps resolve themselves.
"""

from datetime import UTC
from datetime import date
from datetime import datetime
from datetime import time
from datetime import timedelta

from src.trips.domain.entities.trip import PlanItem
from src.trips.domain.entities.trip import Trip
from src.trips.domain.services.schedule import item_zone
from src.trips.domain.services.schedule import stop_dates
from src.trips.domain.services.schedule import zone_of
from src.trips.domain.value_objects.enums import BookingStatus


def _text(value: str) -> str:
    value = value.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,")
    return value.replace("\r\n", "\n").replace("\r", "\n").replace("\n", "\\n")


def _folded(line: str) -> str:
    """Lines are at most 75 bytes long; the rest continues after a space."""
    parts: list[str] = []
    current = ""
    for char in line:
        limit = 74 if parts else 75
        if len((current + char).encode()) > limit:
            parts.append(current)
            current = ""
        current += char
    return "\r\n ".join([*parts, current])


def _day(value: date) -> str:
    return value.strftime("%Y%m%d")


def _moment(name: str, day: date, clock: time, zone: str) -> str:
    stamp = datetime.combine(day, clock).strftime("%Y%m%dT%H%M%S")
    return f"{name};TZID={zone}:{stamp}" if zone else f"{name}:{stamp}"


def _absolute(value: datetime, zone: str) -> datetime:
    return value.replace(tzinfo=zone_of(zone))


def _item_times(trip: Trip, item: PlanItem) -> list[str]:
    assert item.start_date is not None
    if item.start_time is None:
        last = max(item.end_date or item.start_date, item.start_date)
        return [
            f"DTSTART;VALUE=DATE:{_day(item.start_date)}",
            f"DTEND;VALUE=DATE:{_day(last + timedelta(days=1))}",
        ]
    zone, end_zone = item_zone(trip, item), item_zone(trip, item, end=True)
    lines = [_moment("DTSTART", item.start_date, item.start_time, zone)]
    if item.end_date is None:
        return lines
    # An end without a time lasts until that day is over.
    end = datetime.combine(item.end_date, item.end_time or time(23, 59))
    start = datetime.combine(item.start_date, item.start_time)
    # A calendar app may refuse an event that ends before it starts.
    if _absolute(end, end_zone) > _absolute(start, zone):
        lines.append(_moment("DTEND", end.date(), end.time(), end_zone))
    return lines


def write_ics(trip: Trip, *, now: datetime) -> str:
    stamp = now.astimezone(UTC).strftime("%Y%m%dT%H%M%SZ")
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//tripmaker//trip//EN"]
    lines.append(f"X-WR-CALNAME:{_text(trip.title)}")

    def event(uid: object, times: list[str], title: str, where: str, about: str) -> None:
        lines.extend(["BEGIN:VEVENT", f"UID:{uid}", f"DTSTAMP:{stamp}", *times])
        lines.append(f"SUMMARY:{_text(title)}")
        if where:
            lines.append(f"LOCATION:{_text(where)}")
        if about:
            lines.append(f"DESCRIPTION:{_text(about)}")
        lines.append("END:VEVENT")

    stops = {s.public_id: s for s in trip.stops}
    for dates in stop_dates(trip):
        if dates.arrival is None or dates.departure is None:
            continue
        stop = stops[dates.stop]
        times = [
            f"DTSTART;VALUE=DATE:{_day(dates.arrival)}",
            f"DTEND;VALUE=DATE:{_day(dates.departure + timedelta(days=1))}",
        ]
        event(stop.public_id, times, stop.place.name, stop.place.address, stop.note)
    for item in trip.items:
        cancelled = item.booking is not None and item.booking.status is BookingStatus.CANCELLED
        if item.start_date is None or cancelled:
            continue
        where = (item.place.address or item.place.name) if item.place else ""
        event(item.public_id, _item_times(trip, item), item.title, where, item.note)
    lines.append("END:VCALENDAR")
    return "\r\n".join(_folded(line) for line in lines) + "\r\n"
