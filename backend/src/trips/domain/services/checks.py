"""
Hints about a plan that does not add up. They are computed on every read and
only shown: nothing is blocked or changed because of one.
"""

from dataclasses import dataclass
from datetime import date
from datetime import datetime
from datetime import timedelta
from enum import StrEnum
from itertools import pairwise
from uuid import UUID

from src.trips.domain.entities.trip import PlanItem
from src.trips.domain.entities.trip import Trip
from src.trips.domain.services.schedule import StopDates
from src.trips.domain.services.schedule import local_time
from src.trips.domain.services.schedule import stop_dates
from src.trips.domain.services.schedule import trip_span
from src.trips.domain.value_objects.enums import BookingStatus
from src.trips.domain.value_objects.enums import ItemKind
from src.trips.domain.value_objects.enums import LegMode


class HintKind(StrEnum):
    # A fixed arrival lies before or after the day the trip gets there.
    ARRIVAL_TOO_EARLY = "arrival_too_early"
    ARRIVAL_GAP = "arrival_gap"
    NIGHT_WITHOUT_STAY = "night_without_stay"
    # Nights before the planned end that no stop is planned for.
    NIGHT_WITHOUT_BASE = "night_without_base"
    # A stop or an item lasts longer than the planned trip.
    BEYOND_END = "beyond_end"
    STAYS_OVERLAP = "stays_overlap"
    # A booked stay has nights its stop does not have, or no stop at all.
    STAY_BEYOND_PLACE = "stay_beyond_place"
    STAY_WITHOUT_PLACE = "stay_without_place"
    RENTAL_ENDS_EARLY = "rental_ends_early"
    ARRIVAL_AFTER_CHECK_IN = "arrival_after_check_in"
    # Free cancellation ended while the item still waits to be booked.
    CANCELLATION_PASSED = "cancellation_passed"
    LEG_TOO_LONG = "leg_too_long"
    ENDS_BEFORE_START = "ends_before_start"


@dataclass(frozen=True)
class Hint:
    kind: HintKind
    stop: UUID | None = None
    leg: UUID | None = None
    item: UUID | None = None
    day: date | None = None
    # How many days or minutes it is off by, depending on the kind.
    amount: int | None = None


def _live(item: PlanItem) -> bool:
    return item.booking is None or item.booking.status is not BookingStatus.CANCELLED


def _stays(trip: Trip) -> list[tuple[PlanItem, date, date]]:
    """The dated stays with their first and last day."""
    return sorted(
        (
            (i, i.start_date, i.end_date or i.start_date + timedelta(days=1))
            for i in trip.items
            if i.kind is ItemKind.STAY and i.start_date is not None and _live(i)
        ),
        key=lambda s: (s[1], s[2]),
    )


def _open_nights(first: date, until: date, covered: list[tuple[date, date]]) -> tuple[date, int]:
    """The first night from `first` up to `until` that no span covers, and how
    many there are. The spans are sorted by their start and end before their
    last day. Nights are never listed one by one, since a mistyped year would
    make for a hundred thousand of them."""
    first_open, count = first, 0
    reached = first
    for start, end in [*covered, (until, until)]:
        if end < start:
            continue
        gap = (min(start, until) - reached).days
        if gap > 0:
            first_open = first_open if count else reached
            count += gap
        reached = max(reached, min(end, until))
    return first_open, count


def _schedule_hints(dates: list[StopDates]) -> list[Hint]:
    return [
        Hint(
            HintKind.ARRIVAL_TOO_EARLY if d.off_by_days < 0 else HintKind.ARRIVAL_GAP,
            stop=d.stop,
            day=d.arrival,
            amount=abs(d.off_by_days),
        )
        for d in dates
        if d.off_by_days
    ]


def _end_hints(trip: Trip, dates: list[StopDates]) -> list[Hint]:
    """What the planned end does not agree with. Nights with a stay are left
    to the hint that asks for its stop."""
    if trip.end_date is None:
        return []
    hints: list[Hint] = []
    after = max((d.departure for d in dates if d.departure), default=trip.start_date)
    if after is not None:
        stays = _stays(trip)
        first, count = _open_nights(after, trip.end_date, [(s, e) for _, s, e in stays])
        if count:
            hints.append(Hint(HintKind.NIGHT_WITHOUT_BASE, day=first, amount=count))
    ends: list[tuple[date, UUID | None, UUID | None]] = [
        (d.departure, d.stop, None) for d in dates if d.departure is not None
    ]
    ends += [
        (day, None, i.public_id)
        for i in trip.items
        if _live(i) and (day := i.end_date or i.start_date) is not None
    ]
    last, stop, item = max(ends, key=lambda e: e[0], default=(trip.end_date, None, None))
    if last > trip.end_date:
        over = (last - trip.end_date).days
        hints.append(Hint(HintKind.BEYOND_END, stop=stop, item=item, day=last, amount=over))
    return hints


def _night_hints(trip: Trip, dates: list[StopDates]) -> list[Hint]:
    """One hint per stop with nights that no stay covers. A stay without
    dates planned at the stop covers all of them, and one planned at another
    stop covers none."""
    stays = _stays(trip)
    undated = {
        i.stop for i in trip.items if i.kind is ItemKind.STAY and i.start_date is None and _live(i)
    }
    hints: list[Hint] = []
    for d in dates:
        if d.arrival is None or d.departure is None or d.stop in undated:
            continue
        covered = [(s, e) for i, s, e in stays if i.stop in (None, d.stop)]
        day, count = _open_nights(d.arrival, d.departure, covered)
        if count:
            hints.append(Hint(HintKind.NIGHT_WITHOUT_STAY, stop=d.stop, day=day, amount=count))
    return hints


def _stay_hints(trip: Trip, dates: list[StopDates]) -> list[Hint]:
    """The dates of a stay are what was booked and the nights of a stop are
    the plan, so neither changes the other and the difference is reported. A
    stay without a stop belongs to the one it shares the most nights with."""
    spans = {d.stop: (d.arrival, d.departure) for d in dates if d.arrival and d.departure}
    if trip.stops and not spans:
        return []
    hints: list[Hint] = []
    for item, start, end in _stays(trip):
        nights = max((end - start).days, 0)
        shared = {
            stop: max((min(end, departure) - max(start, arrival)).days, 0)
            for stop, (arrival, departure) in spans.items()
        }
        stop = (
            item.stop if item.stop in spans else max(shared, key=shared.__getitem__, default=None)
        )
        if stop is None or (item.stop is None and not shared[stop]):
            if nights:
                hints.append(
                    Hint(
                        HintKind.STAY_WITHOUT_PLACE,
                        item=item.public_id,
                        day=start,
                        amount=nights,
                    )
                )
            continue
        arrival, departure = spans[stop]
        outside = nights - shared[stop]
        if outside:
            hints.append(
                Hint(
                    HintKind.STAY_BEYOND_PLACE,
                    stop=stop,
                    item=item.public_id,
                    day=start if start < arrival else max(start, departure),
                    amount=outside,
                )
            )
    return hints


def _overlap_hints(trip: Trip) -> list[Hint]:
    stays = _stays(trip)
    return [
        Hint(HintKind.STAYS_OVERLAP, item=later.public_id, day=start)
        for (_, _, end), (later, start, _) in pairwise(stays)
        if start < end
    ]


def _item_hints(trip: Trip, dates: list[StopDates], now: datetime) -> list[Hint]:
    hints: list[Hint] = []
    _, last_day = trip_span(trip)
    stop_end = max((d.departure for d in dates if d.departure), default=None)
    stops = {s.public_id: s for s in trip.stops}
    for item in trip.items:
        if not _live(item):
            continue
        if _ends_before_start(item):
            hints.append(Hint(HintKind.ENDS_BEFORE_START, item=item.public_id, day=item.start_date))
        end = stop_end or last_day
        if item.kind is ItemKind.RENTAL and item.end_date and end and item.end_date < end:
            hints.append(
                Hint(
                    HintKind.RENTAL_ENDS_EARLY,
                    item=item.public_id,
                    day=item.end_date,
                    amount=(end - item.end_date).days,
                )
            )
        stop = stops.get(item.stop) if item.stop else None
        closes = item.details.get("check_in_until") if item.kind is ItemKind.STAY else None
        if (
            closes
            and stop is not None
            and stop.arrival_time is not None
            and stop.arrival_time.strftime("%H:%M") > closes
        ):
            hints.append(
                Hint(HintKind.ARRIVAL_AFTER_CHECK_IN, item=item.public_id, stop=stop.public_id)
            )
        booking = item.booking
        if (
            booking is not None
            and booking.cancel_until is not None
            and booking.status is BookingStatus.TO_BOOK
            and booking.cancel_until < local_time(trip, item, now)
        ):
            hints.append(
                Hint(
                    HintKind.CANCELLATION_PASSED,
                    item=item.public_id,
                    day=booking.cancel_until.date(),
                )
            )
    return hints


def _ends_before_start(item: PlanItem) -> bool:
    if item.start_date is None or item.end_date is None:
        return False
    if item.end_date != item.start_date:
        return item.end_date < item.start_date
    # A flight may land earlier on the clock than it left, in another zone.
    if item.kind is ItemKind.TRANSPORT:
        return False
    return bool(item.start_time and item.end_time and item.end_time < item.start_time)


def _leg_hints(trip: Trip) -> list[Hint]:
    limit = trip.daily_drive_limit_minutes
    if limit is None:
        return []
    return [
        Hint(HintKind.LEG_TOO_LONG, leg=leg.public_id, amount=leg.duration_s // 60 - limit)
        for leg in trip.legs
        if leg.mode is LegMode.DRIVE and leg.duration_s and leg.duration_s // 60 > limit
    ]


def hints(trip: Trip, now: datetime) -> list[Hint]:
    """Every hint, in the order of the trip. `now` is compared
    with each deadline on the clocks at the place of its item."""
    dates = stop_dates(trip)
    return [
        *_schedule_hints(dates),
        *_night_hints(trip, dates),
        *_end_hints(trip, dates),
        *_stay_hints(trip, dates),
        *_overlap_hints(trip),
        *_item_hints(trip, dates, now),
        *_leg_hints(trip),
    ]
