"""The rules of a trip without any database: dates, legs, hints, sums, roles
and the export formats."""

from datetime import UTC
from datetime import date
from datetime import datetime
from datetime import time
from decimal import Decimal
from time import perf_counter
from typing import Any

import pytest

from src.platform.domain.entities.user import User
from src.trips.adapters.outbound.external.valhalla import decode_polyline
from src.trips.application.use_cases.trips.send_reminders import due_reminders
from src.trips.domain.entities.trip import Booking
from src.trips.domain.entities.trip import PlanItem
from src.trips.domain.entities.trip import Stop
from src.trips.domain.entities.trip import Trip
from src.trips.domain.entities.trip import TripMember
from src.trips.domain.exceptions import InvalidGpxError
from src.trips.domain.exceptions import InvalidTripError
from src.trips.domain.exceptions import TripNotFoundError
from src.trips.domain.exceptions import TripRoleError
from src.trips.domain.services.access import require_role
from src.trips.domain.services.access import role_of
from src.trips.domain.services.checks import HintKind
from src.trips.domain.services.checks import hints
from src.trips.domain.services.costs import cost_totals
from src.trips.domain.services.geo import distance_m
from src.trips.domain.services.geo import simplify
from src.trips.domain.services.gpx import read_gpx
from src.trips.domain.services.gpx import write_gpx
from src.trips.domain.services.ics import write_ics
from src.trips.domain.services.item_details import check_subtype
from src.trips.domain.services.item_details import clean_details
from src.trips.domain.services.legs import redraw_around
from src.trips.domain.services.legs import sync_legs
from src.trips.domain.services.schedule import stop_dates
from src.trips.domain.services.schedule import trip_span
from src.trips.domain.value_objects.enums import BookingStatus
from src.trips.domain.value_objects.enums import ItemKind
from src.trips.domain.value_objects.enums import LegMode
from src.trips.domain.value_objects.enums import LegSource
from src.trips.domain.value_objects.enums import PaidState
from src.trips.domain.value_objects.enums import TripRole
from src.trips.domain.value_objects.place import Place

NOW = datetime(2027, 6, 1, 12, 0, tzinfo=UTC)
START = date(2027, 6, 10)


def _stop(name: str, nights: int = 0, lat: float = 60.0, **extra: Any) -> Stop:
    place = Place(name=name, lat=lat, lon=10.0, time_zone="Europe/Oslo")
    return Stop(place=place, nights=nights, **extra)


def _trip(*stops: Stop, start: date | None = START, **extra: Any) -> Trip:
    created = datetime(2027, 1, 1, tzinfo=UTC)
    trip = Trip(
        title="Norway",
        currency="EUR",
        start_date=start,
        created=created,
        changed=created,
        stops=list(stops),
        **extra,
    )
    sync_legs(trip)
    return trip


def _stay(trip: Trip, stop: int, start: date | None, end: date | None, **extra: Any) -> PlanItem:
    item = PlanItem(
        kind=ItemKind.STAY,
        title="Hostel",
        stop=trip.stops[stop].public_id,
        start_date=start,
        end_date=end,
        **extra,
    )
    trip.items.append(item)
    return item


def _kinds(trip: Trip) -> list[HintKind]:
    return [h.kind for h in hints(trip, NOW)]


# -- Dates -------------------------------------------------------------


def test_dates_follow_from_the_start_and_the_nights() -> None:
    trip = _trip(_stop("A", 2), _stop("B"), _stop("C", 3))
    assert [(d.arrival, d.departure) for d in stop_dates(trip)] == [
        (date(2027, 6, 10), date(2027, 6, 12)),
        (date(2027, 6, 12), date(2027, 6, 12)),
        (date(2027, 6, 12), date(2027, 6, 15)),
    ]
    assert trip_span(trip) == (date(2027, 6, 10), date(2027, 6, 15))


def test_a_night_on_the_way_moves_the_next_arrival() -> None:
    trip = _trip(_stop("A", 1), _stop("B", 1))
    trip.legs[0].days = 1
    assert stop_dates(trip)[1].arrival == date(2027, 6, 12)


def test_without_a_start_there_are_no_dates_until_a_fixed_arrival() -> None:
    trip = _trip(_stop("A", 1), _stop("B", 2, arrival_date=START), _stop("C"), start=None)
    dates = stop_dates(trip)
    assert dates[0].arrival is None
    assert (dates[1].arrival, dates[2].arrival) == (START, date(2027, 6, 12))
    assert all(d.off_by_days == 0 for d in dates)


def test_without_a_start_the_trip_begins_with_its_first_dated_item() -> None:
    trip = _trip(_stop("A", 2), _stop("B"), start=None)
    trip.items = [PlanItem(kind=ItemKind.TRANSPORT, title="Flight", start_date=START)]
    assert [d.arrival for d in stop_dates(trip)] == [START, date(2027, 6, 12)]
    assert trip_span(trip) == (START, date(2027, 6, 12))


@pytest.mark.parametrize(
    ("fixed", "kind"),
    [
        (date(2027, 6, 11), HintKind.ARRIVAL_TOO_EARLY),
        (date(2027, 6, 14), HintKind.ARRIVAL_GAP),
    ],
)
def test_a_fixed_arrival_wins_and_is_reported(fixed: date, kind: HintKind) -> None:
    trip = _trip(_stop("A", 2), _stop("B", arrival_date=fixed))
    assert stop_dates(trip)[1].arrival == fixed
    assert kind in _kinds(trip)


# -- Legs --------------------------------------------------------------


def test_a_leg_survives_as_long_as_its_stops_follow_each_other() -> None:
    a, b, c = _stop("A"), _stop("B", lat=61), _stop("C", lat=62)
    trip = _trip(a, b, c)
    first, second = trip.legs
    trip.stops = [a, b, _stop("D", lat=63), c]
    sync_legs(trip)
    assert trip.legs[0] is first
    assert second not in trip.legs
    assert len(trip.legs) == 3


def test_a_new_leg_keeps_the_mode_people_left_the_stop_with() -> None:
    a, b = _stop("A"), _stop("B", lat=61)
    trip = _trip(a, b)
    trip.legs[0].mode = LegMode.FERRY
    trip.stops.insert(1, _stop("C", lat=60.5))
    sync_legs(trip)
    assert [leg.mode for leg in trip.legs] == [LegMode.FERRY, LegMode.DRIVE]


def test_typed_values_stay_when_a_stop_moves() -> None:
    a, b = _stop("A"), _stop("B", lat=61)
    trip = _trip(a, b)
    leg = trip.legs[0]
    leg.source, leg.duration_s = LegSource.TYPED, 3600
    b.place = Place(name="B", lat=62, lon=10)
    redraw_around(trip, b)
    assert (leg.source, leg.duration_s) == (LegSource.TYPED, 3600)
    assert leg.geometry[-1] == [10, 62]
    leg.source = LegSource.ROUTED
    redraw_around(trip, b)
    assert leg.source.value == "straight"
    assert leg.duration_s is None


# -- Hints -------------------------------------------------------------


def test_nights_without_a_stay_are_counted_per_stop() -> None:
    trip = _trip(_stop("A", 3))
    _stay(trip, 0, START, date(2027, 6, 11))
    found = [h for h in hints(trip, NOW) if h.kind is HintKind.NIGHT_WITHOUT_STAY]
    assert [(h.day, h.amount) for h in found] == [(date(2027, 6, 11), 2)]


def test_a_stay_planned_at_another_stop_covers_no_night() -> None:
    trip = _trip(_stop("A", 1), _stop("B", 1, lat=61))
    _stay(trip, 0, START, date(2027, 6, 11))
    _stay(trip, 0, date(2027, 6, 11), date(2027, 6, 12))
    assert _kinds(trip) == [HintKind.NIGHT_WITHOUT_STAY, HintKind.STAY_BEYOND_PLACE]


def test_a_booked_stay_longer_than_its_stop_is_reported() -> None:
    trip = _trip(_stop("A", 2))
    stay = _stay(trip, 0, START, date(2027, 6, 13))
    stay.stop = None
    (found,) = hints(trip, NOW)
    assert (found.kind, found.stop) == (HintKind.STAY_BEYOND_PLACE, trip.stops[0].public_id)
    assert (found.day, found.amount) == (date(2027, 6, 12), 1)


def test_a_booked_stay_with_no_stop_on_its_dates_asks_for_one() -> None:
    trip = _trip()
    trip.items = [
        PlanItem(kind=ItemKind.STAY, title="Hostel", start_date=START, end_date=date(2027, 6, 12))
    ]
    (found,) = hints(trip, NOW)
    assert (found.kind, found.amount) == (HintKind.STAY_WITHOUT_PLACE, 2)


def test_a_planned_end_shows_the_nights_without_a_base() -> None:
    trip = _trip(_stop("A", 2), end_date=date(2027, 6, 15))
    _stay(trip, 0, START, date(2027, 6, 12))
    found = [h for h in hints(trip, NOW) if h.kind is HintKind.NIGHT_WITHOUT_BASE]
    assert [(h.day, h.amount) for h in found] == [(date(2027, 6, 12), 3)]
    booked = PlanItem(
        kind=ItemKind.STAY,
        title="Manor",
        start_date=date(2027, 6, 12),
        end_date=date(2027, 6, 13),
    )
    trip.items.append(booked)
    assert [(h.kind, h.amount) for h in hints(trip, NOW)] == [
        (HintKind.NIGHT_WITHOUT_BASE, 2),
        (HintKind.STAY_WITHOUT_PLACE, 1),
    ]
    assert trip_span(trip) == (START, date(2027, 6, 15))


def test_what_lasts_longer_than_the_planned_trip_is_reported() -> None:
    trip = _trip(_stop("A", 4), end_date=date(2027, 6, 12))
    _stay(trip, 0, START, date(2027, 6, 14))
    (found,) = hints(trip, NOW)
    assert (found.kind, found.stop) == (HintKind.BEYOND_END, trip.stops[0].public_id)
    assert (found.day, found.amount) == (date(2027, 6, 14), 2)


def test_an_undated_stay_covers_its_stop_and_a_cancelled_one_does_not() -> None:
    trip = _trip(_stop("A", 2))
    stay = _stay(trip, 0, None, None)
    assert _kinds(trip) == []
    stay.booking = Booking(status=BookingStatus.CANCELLED)
    assert _kinds(trip) == [HintKind.NIGHT_WITHOUT_STAY]


def test_a_mistyped_year_costs_no_time() -> None:
    first, last = date(1900, 1, 1), date(2200, 12, 31)
    stays = [
        PlanItem(kind=ItemKind.STAY, title=str(n), start_date=first, end_date=last)
        for n in range(300)
    ]
    trip = _trip(*(_stop(str(n), 1) for n in range(200)), start=first, items=stays, end_date=last)
    began = perf_counter()
    found = hints(trip, NOW)
    assert perf_counter() - began < 5
    beyond = next(h for h in found if h.kind is HintKind.STAY_BEYOND_PLACE)
    assert beyond.amount == (last - first).days - 1


def test_the_nights_span_the_change_of_the_clocks_and_a_leap_day() -> None:
    dates = stop_dates(_trip(_stop("A", 3), _stop("B", 2), start=date(2027, 3, 26)))
    assert [d.departure for d in dates] == [date(2027, 3, 29), date(2027, 3, 31)]
    dates = stop_dates(_trip(_stop("A", 2), start=date(2028, 2, 28)))
    assert dates[0].departure == date(2028, 3, 1)


def test_overlapping_stays_and_a_short_rental() -> None:
    trip = _trip(_stop("A", 3))
    _stay(trip, 0, START, date(2027, 6, 12))
    _stay(trip, 0, date(2027, 6, 11), date(2027, 6, 13))
    trip.items.append(
        PlanItem(kind=ItemKind.RENTAL, title="Car", start_date=START, end_date=date(2027, 6, 12))
    )
    assert _kinds(trip) == [HintKind.STAYS_OVERLAP, HintKind.RENTAL_ENDS_EARLY]


def test_arriving_after_the_check_in_closes() -> None:
    trip = _trip(_stop("A", 1, arrival_time=time(23, 0)))
    _stay(trip, 0, START, date(2027, 6, 11), details={"check_in_until": "22:00"})
    assert _kinds(trip) == [HintKind.ARRIVAL_AFTER_CHECK_IN]


def test_a_passed_deadline_and_a_long_drive() -> None:
    trip = _trip(_stop("A"), _stop("B", lat=65), daily_drive_limit_minutes=300)
    trip.legs[0].duration_s = 6 * 3600
    trip.items.append(
        PlanItem(
            kind=ItemKind.ACTIVITY,
            title="Fjord",
            booking=Booking(cancel_until=datetime(2027, 5, 1, 12)),
        )
    )
    found = hints(trip, NOW)
    assert [h.kind for h in found] == [HintKind.CANCELLATION_PASSED, HintKind.LEG_TOO_LONG]
    assert found[1].amount == 60


def test_only_a_transport_may_end_earlier_on_the_clock() -> None:
    trip = _trip()
    times: dict[str, Any] = {
        "start_date": START,
        "end_date": START,
        "start_time": time(10),
        "end_time": time(9, 30),
    }
    trip.items = [PlanItem(kind=ItemKind.TRANSPORT, title="Flight west", **times)]
    assert _kinds(trip) == []
    trip.items = [PlanItem(kind=ItemKind.ACTIVITY, title="Hike", **times)]
    assert _kinds(trip) == [HintKind.ENDS_BEFORE_START]


# -- Costs, roles and details ------------------------------------------


def test_costs_are_summed_per_currency_without_cancelled_ones() -> None:
    trip = _trip()
    for price, currency, status, paid in (
        ("10.10", "EUR", BookingStatus.BOOKED, PaidState.PAID),
        ("5.05", "EUR", BookingStatus.TO_BOOK, PaidState.UNPAID),
        ("900", "NOK", BookingStatus.BOOKED, PaidState.DEPOSIT),
        ("99", "EUR", BookingStatus.CANCELLED, PaidState.PAID),
    ):
        booking = Booking(status=status, price=Decimal(price), currency=currency, paid=paid)
        trip.items.append(PlanItem(kind=ItemKind.FOOD, title="x", booking=booking))
    totals = cost_totals(trip)
    assert [(t.currency, t.total, t.booked, t.paid) for t in totals] == [
        ("EUR", Decimal("15.15"), Decimal("10.10"), Decimal("10.10")),
        ("NOK", Decimal("900"), Decimal("900"), Decimal(0)),
    ]


def _user(user_id: int, groups: list[int] | None = None) -> User:
    return User(
        id=user_id,
        full_name="x",
        email="x@example.com",
        created=NOW,
        hashed_password="",
        group_ids=groups or [],
    )


def test_the_strongest_role_counts_and_an_invitation_gives_none() -> None:
    created = datetime(2027, 1, 1, tzinfo=UTC)
    trip = _trip()
    trip.members = [
        TripMember(user_id=1, role=TripRole.VIEWER, created=created),
        TripMember(group_id=7, role=TripRole.EDITOR, created=created),
        TripMember(user_id=2, role=TripRole.OWNER, accepted=False, created=created),
    ]
    assert role_of(trip, _user(1, [7])) is TripRole.EDITOR
    assert role_of(trip, _user(2)) is None
    with pytest.raises(TripNotFoundError):
        require_role(trip, _user(2), TripRole.VIEWER)
    with pytest.raises(TripRoleError):
        require_role(trip, _user(1), TripRole.EDITOR)


def test_details_accept_only_the_fields_of_the_kind() -> None:
    cleaned = clean_details(
        ItemKind.STAY, {"check_in_from": "15:00:00", "guests": 2, "rooms": None}
    )
    assert cleaned == {"check_in_from": "15:00", "guests": 2}
    for kind, details in (
        (ItemKind.STAY, {"seat": "12A"}),
        (ItemKind.STAY, {"guests": True}),
        (ItemKind.STAY, {"check_in_from": "25:00"}),
        (ItemKind.AREA, {"shape": [[0, 0], [1, 1]]}),
        (ItemKind.AREA, {"shape": [[0, 0], [1, 1], [200, 0]]}),
    ):
        with pytest.raises(InvalidTripError):
            clean_details(kind, details)
    with pytest.raises(InvalidTripError):
        check_subtype(ItemKind.FOOD, "hostel")


# -- Geography and formats ---------------------------------------------


def test_distance_and_simplifying_a_line() -> None:
    assert distance_m((10.739, 59.9133), (5.3221, 60.3913)) == pytest.approx(305_000, rel=0.01)
    line = [[0.0, 0.0], [1.0, 0.00001], [2.0, 0.0], [2.0, 2.0]]
    assert simplify(line, 0.001) == [[0.0, 0.0], [2.0, 0.0], [2.0, 2.0]]
    ring = [[0.0, 0.0], [1.0, 1.0], [0.0, 0.0]]
    assert simplify(ring, 0.001) == ring


def test_decoding_a_polyline() -> None:
    # The example of Google's documentation, which has five decimals.
    assert decode_polyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@", 5) == [
        [-120.2, 38.5],
        [-120.95, 40.7],
        [-126.453, 43.252],
    ]


def test_gpx_round_trip_with_special_characters() -> None:
    trip = _trip(_stop("Fish & <Chips>", note="a\x0bb"), _stop("B", lat=61))
    points = read_gpx(write_gpx(trip).encode())
    assert [(p.name, p.lat, p.lon) for p in points] == [
        ("Fish & <Chips>", 60.0, 10.0),
        ("B", 61.0, 10.0),
    ]
    assert points[0].note == "ab"


@pytest.mark.parametrize(
    "data",
    [
        b"not xml",
        b"<gpx></gpx>",
        b'<!DOCTYPE x [<!ENTITY a "b">]><gpx><wpt lat="1" lon="1"/></gpx>',
        b'<gpx><wpt lat="91" lon="1"/></gpx>',
        b'<gpx><wpt lat="1"/></gpx>',
        b'<gpx><wpt lat="nan" lon="1"/></gpx>',
    ],
)
def test_unusable_gpx_is_refused(data: bytes) -> None:
    with pytest.raises(InvalidGpxError):
        read_gpx(data)


def test_a_track_becomes_its_two_ends() -> None:
    points = "".join(f'<trkpt lat="{i}" lon="1"/>' for i in range(50))
    found = read_gpx(f"<gpx><trk><trkseg>{points}</trkseg></trk></gpx>".encode())
    assert [p.lat for p in found] == [0, 49]


def test_ics_keeps_local_times_and_folds_long_lines() -> None:
    trip = _trip(_stop("Oslo", 1))
    trip.items.append(
        PlanItem(
            kind=ItemKind.ACTIVITY,
            title="Ferry, then; " + "ø" * 60,
            stop=trip.stops[0].public_id,
            start_date=START,
            start_time=time(15),
        )
    )
    text = write_ics(trip, now=datetime(2027, 1, 1, tzinfo=UTC))
    assert "DTSTART;TZID=Europe/Oslo:20270610T150000" in text
    assert "DTSTART;VALUE=DATE:20270610\r\nDTEND;VALUE=DATE:20270612" in text
    assert "SUMMARY:Ferry\\, then\\; " in text
    assert all(len(line.encode()) <= 75 for line in text.split("\r\n"))


@pytest.mark.parametrize(
    ("times", "end"),
    [
        # The end day without a time counts whole.
        ({"start_time": time(15), "end_date": date(2027, 6, 12)}, "Europe/Oslo:20270612T235900"),
        ({"start_time": time(15), "end_date": START, "end_time": time(16)}, "20270610T160000"),
        ({"start_time": time(15), "end_date": START, "end_time": time(14)}, None),
        ({"end_date": date(2027, 6, 8)}, "VALUE=DATE:20270611"),
    ],
)
def test_ics_never_ends_before_the_start(times: dict[str, Any], end: str | None) -> None:
    trip = _trip()
    place = Place(name="Oslo", lat=60, lon=10, time_zone="Europe/Oslo")
    trip.items.append(
        PlanItem(kind=ItemKind.ACTIVITY, title="Hike", place=place, start_date=START, **times)
    )
    text = write_ics(trip, now=NOW)
    assert ("DTEND" in text) is (end is not None)
    assert end is None or f"{end}\r\n" in text


@pytest.mark.parametrize(("zone", "passed"), [("Asia/Tokyo", True), ("America/New_York", False)])
def test_a_deadline_passes_on_the_clock_at_its_place(zone: str, passed: bool) -> None:
    trip = _trip()
    item = PlanItem(
        kind=ItemKind.STAY,
        title="Hotel",
        place=Place(name="Far", lat=1, lon=1, time_zone=zone),
        # NOW is noon in UTC, nine in the evening in Tokyo and eight in the
        # morning in New York.
        booking=Booking(cancel_until=datetime(2027, 6, 1, 12, 0)),
    )
    trip.items.append(item)
    kinds = [h.kind for h in hints(trip, NOW)]
    assert (HintKind.CANCELLATION_PASSED in kinds) is passed


def test_a_reminder_goes_by_the_day_at_the_place() -> None:
    trip = _trip()
    place = Place(name="Tokyo", lat=35, lon=139, time_zone="Asia/Tokyo")
    trip.items = [
        PlanItem(kind=ItemKind.STAY, title="Inn", place=place, start_date=date(2027, 6, 3))
    ]
    # It is June 2 in Tokyo already.
    assert len(due_reminders(trip, datetime(2027, 6, 1, 20, tzinfo=UTC))) == 1
    assert due_reminders(trip, NOW) == []


# -- Reminders ---------------------------------------------------------


def test_what_is_due_today() -> None:
    trip = _trip()
    trip.items = [
        PlanItem(kind=ItemKind.STAY, title="Tomorrow", start_date=date(2027, 6, 2)),
        PlanItem(
            kind=ItemKind.RENTAL,
            title="Car",
            start_date=START,
            booking=Booking(cancel_until=datetime(2027, 6, 3, 18)),
        ),
        PlanItem(
            kind=ItemKind.STAY,
            title="Cancelled",
            start_date=date(2027, 6, 2),
            booking=Booking(status=BookingStatus.CANCELLED),
        ),
        PlanItem(kind=ItemKind.STAY, title="Draft", start_date=date(2027, 6, 2), draft=True),
    ]
    assert [(r.kind, r.item.title) for r in due_reminders(trip, NOW)] == [
        ("check_in", "Tomorrow"),
        ("cancel", "Car"),
        ("to_book", "Car"),
    ]
    assert due_reminders(trip, datetime(2027, 7, 1, 12, tzinfo=UTC)) == []
