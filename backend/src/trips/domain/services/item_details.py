"""
The fields only one kind of plan item has, kept in its `details`. Unknown
fields and wrong types are refused, so the stored JSON always has the shape
this file names.
"""

from collections.abc import Callable
from datetime import time
from typing import Any

from src.trips.domain.exceptions import InvalidTripError
from src.trips.domain.value_objects.enums import ItemKind

MAX_TEXT = 1000
MAX_SHAPE_POINTS = 500
MAX_AREA_RADIUS_M = 200_000

SUBTYPES: dict[ItemKind, tuple[str, ...]] = {
    ItemKind.STAY: (
        "hotel",
        "motel",
        "hostel",
        "guest_house",
        "apartment",
        "campsite",
        "friends",
        "other",
    ),
    ItemKind.RENTAL: ("car", "camper", "motorbike", "bike"),
    ItemKind.ACTIVITY: ("sight", "hike", "museum", "beach", "event", "other"),
    ItemKind.AREA: (),
    ItemKind.FOOD: ("restaurant", "cafe", "groceries"),
    ItemKind.TRANSPORT: ("ferry", "train", "flight", "bus"),
    ItemKind.NOTE: (),
}


def _text(value: Any) -> str:
    if not isinstance(value, str) or len(value) > MAX_TEXT:
        raise ValueError
    return value.strip()


def _count(low: int, high: int) -> Callable[[Any], int]:
    def check(value: Any) -> int:
        if isinstance(value, bool) or not isinstance(value, int) or not low <= value <= high:
            raise ValueError
        return value

    return check


def _clock(value: Any) -> str:
    """A local time as HH:MM."""
    if not isinstance(value, str):
        raise ValueError
    return time.fromisoformat(value).strftime("%H:%M")


def _shape(value: Any) -> list[list[float]]:
    """The corners of a drawn area as longitude and latitude pairs."""
    if not isinstance(value, list) or not 3 <= len(value) <= MAX_SHAPE_POINTS:
        raise ValueError
    corners: list[list[float]] = []
    for corner in value:
        lon, lat = (float(c) for c in corner)
        if not (-180 <= lon <= 180 and -90 <= lat <= 90):
            raise ValueError
        corners.append([lon, lat])
    return corners


_FIELDS: dict[ItemKind, dict[str, Callable[[Any], Any]]] = {
    ItemKind.STAY: {
        "check_in_from": _clock,
        "check_in_until": _clock,
        "check_out_until": _clock,
        "guests": _count(1, 100),
        "rooms": _count(1, 100),
    },
    ItemKind.RENTAL: {
        "company": _text,
        "vehicle": _text,
        "insurance": _text,
        "distance_limit": _text,
    },
    ItemKind.ACTIVITY: {
        "opening_hours": _text,
        "duration_minutes": _count(1, 60 * 24 * 14),
    },
    ItemKind.AREA: {"radius_m": _count(10, MAX_AREA_RADIUS_M), "shape": _shape},
    ItemKind.FOOD: {},
    ItemKind.TRANSPORT: {"operator": _text, "number": _text, "seat": _text},
    ItemKind.NOTE: {},
}


def clean_details(kind: ItemKind, details: dict[str, Any]) -> dict[str, Any]:
    """The details with empty values left out."""
    known = _FIELDS[kind]
    result: dict[str, Any] = {}
    for key, value in details.items():
        check = known.get(key)
        if check is None:
            raise InvalidTripError(f"An item of the kind {kind.value} has no field {key!r}.")
        if value is None or value == "":
            continue
        try:
            result[key] = check(value)
        except (TypeError, ValueError, OverflowError) as exc:
            raise InvalidTripError(f"The value of {key!r} is not valid.") from exc
    return result


def check_subtype(kind: ItemKind, subtype: str) -> None:
    if subtype and subtype not in SUBTYPES[kind]:
        raise InvalidTripError(f"An item of the kind {kind.value} has no type {subtype!r}.")
