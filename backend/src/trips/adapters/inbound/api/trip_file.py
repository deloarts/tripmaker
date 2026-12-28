"""Writes and reads trip files, see `schemas/trip_file_schema.py`."""

from collections.abc import Mapping
from datetime import datetime
from typing import Any

from pydantic import ValidationError

from src.platform.domain.entities.stored_file import StoredFile
from src.trips.adapters.inbound.api.commands import item_fields_command
from src.trips.adapters.inbound.api.commands import leg_command
from src.trips.adapters.inbound.api.commands import stop_command
from src.trips.adapters.inbound.api.schemas.trip_file_schema import MAX_LINE_POINTS
from src.trips.adapters.inbound.api.schemas.trip_file_schema import TripFile
from src.trips.application.dto.trip_commands import EntryCommand
from src.trips.application.dto.trip_commands import ImportedFile
from src.trips.application.dto.trip_commands import ImportedItem
from src.trips.application.dto.trip_commands import ImportedLeg
from src.trips.application.dto.trip_commands import ImportedPhoto
from src.trips.application.dto.trip_commands import ImportTripCommand
from src.trips.application.dto.trip_commands import ListCommand
from src.trips.application.dto.trip_commands import TripCommand
from src.trips.domain.entities.trip import Leg
from src.trips.domain.entities.trip import PlanItem
from src.trips.domain.entities.trip import Trip
from src.trips.domain.exceptions import InvalidTripFileError
from src.trips.domain.value_objects.enums import LegSource
from src.trips.domain.value_objects.place import Place


def write_trip_file(
    trip: Trip, *, now: datetime, files: Mapping[int, tuple[str, StoredFile]] | None = None
) -> str:
    """`files` gives the place of each stored file in the archive the trip
    file goes into. Without it the trip leaves its files behind."""
    paths = {file_id: path for file_id, (path, _) in (files or {}).items()}
    positions = {stop.public_id: n for n, stop in enumerate(trip.stops)}
    # Without its line a routed leg is imported as a straight one, which the
    # planner offers to route again.
    with_lines = sum(len(leg.geometry) for leg in trip.legs) <= MAX_LINE_POINTS
    content = TripFile.model_validate(
        {
            "format": "trip",
            "version": 1,
            "exported_at": now,
            "trip": _pick(
                trip,
                "title description start_date end_date currency distance_unit"
                " daily_drive_limit_minutes status",
            ),
            "stops": [
                _pick(stop, "nights arrival_date arrival_time departure_time note")
                | {"place": _place(stop.place)}
                for stop in trip.stops
            ],
            "legs": [_leg(leg, with_lines) for leg in trip.legs],
            "items": [
                _item(item)
                | {
                    "stop": positions.get(item.stop) if item.stop else None,
                    "documents": [paths[i] for i in item.document_ids if i in paths],
                }
                for item in trip.items
            ],
            "lists": [
                _pick(entry_list, "title kind")
                | {"entries": [_pick(entry, "text done") for entry in entry_list.entries]}
                for entry_list in trip.lists
            ],
            "cover": paths.get(trip.cover_file_id) if trip.cover_file_id else None,
            "photos": [
                _pick(photo, "day caption") | {"file": paths[photo.file_id]}
                for photo in trip.photos
                if photo.file_id in paths
            ],
            "files": {
                path: {"name": file.file_name, "content_type": file.content_type}
                for path, file in (files or {}).values()
            },
        }
    )
    return content.model_dump_json(exclude_none=True) + "\n"


def _pick(entity: Any, names: str) -> dict[str, Any]:
    return {name: getattr(entity, name) for name in names.split()}


def _place(place: Place | None) -> dict[str, Any] | None:
    """Without the time zone, which the import derives from the coordinates."""
    if place is None:
        return None
    return _pick(place, "name lat lon address country_code provider provider_id hidden")


def _leg(leg: Leg, with_line: bool) -> dict[str, Any]:
    return _pick(leg, "mode source provider distance_m duration_s days note") | {
        "via": [_place(p) for p in leg.via],
        "geometry": leg.geometry if with_line and leg.source is LegSource.ROUTED else [],
    }


def _item(item: PlanItem) -> dict[str, Any]:
    return _pick(
        item,
        "kind title subtype start_date start_time end_date end_time note url details"
        " day_position end_day_position",
    ) | {
        "place": _place(item.place),
        "end_place": _place(item.end_place),
        "booking": vars(item.booking) if item.booking else None,
    }


def read_trip_file(data: bytes) -> ImportTripCommand:
    # The database stores no NUL character, and no text needs one.
    if b"\\u0000" in data:
        raise InvalidTripFileError("The file is not a plain trip file.")
    try:
        content = TripFile.model_validate_json(data)
    except ValidationError as exc:
        where = ".".join(str(part) for part in exc.errors()[0]["loc"])
        raise InvalidTripFileError(
            f"The file is not a valid trip file (at {where or 'its start'})."
        ) from exc
    if sum(len(leg.geometry) for leg in content.legs) > MAX_LINE_POINTS:
        raise InvalidTripFileError("The routes of the file have too many points.")
    return ImportTripCommand(
        trip=TripCommand(**content.trip.model_dump()),
        stops=[stop_command(stop) for stop in content.stops],
        legs=[
            ImportedLeg(
                leg=leg_command(leg),
                source=leg.source,
                provider=leg.provider,
                geometry=[[lon, lat] for lon, lat in leg.geometry],
            )
            for leg in content.legs
        ],
        items=[
            ImportedItem(
                item=item_fields_command(item),
                stop=item.stop,
                day_position=item.day_position,
                end_day_position=item.end_day_position,
                documents=list(item.documents),
            )
            for item in content.items
        ],
        lists=[
            ListCommand(
                title=entry_list.title,
                kind=entry_list.kind,
                entries=[EntryCommand(text=e.text, done=e.done) for e in entry_list.entries],
            )
            for entry_list in content.lists
        ],
        cover=content.cover,
        photos=[ImportedPhoto(file=p.file, day=p.day, caption=p.caption) for p in content.photos],
        files={
            path: ImportedFile(name=file.name, content_type=file.content_type)
            for path, file in content.files.items()
        },
    )
