"""Turns the requests about a trip into the commands of its use cases."""

from uuid import UUID

from src.trips.adapters.inbound.api.schemas import trip_schema as s
from src.trips.application.dto.trip_commands import BookingCommand
from src.trips.application.dto.trip_commands import EntryCommand
from src.trips.application.dto.trip_commands import ItemCommand
from src.trips.application.dto.trip_commands import LegCommand
from src.trips.application.dto.trip_commands import ListCommand
from src.trips.application.dto.trip_commands import PlaceCommand
from src.trips.application.dto.trip_commands import StopCommand
from src.trips.application.dto.trip_commands import TripCommand


def place_command(body: s.PlaceRequest) -> PlaceCommand:
    return PlaceCommand(**body.model_dump())


def trip_command(body: s.TripRequest) -> TripCommand:
    values = body.model_dump()
    values["cover_file_id"] = str(body.cover_file_id) if body.cover_file_id else None
    return TripCommand(**values)


def stop_command(body: s.StopRequest) -> StopCommand:
    values = body.model_dump(exclude={"place", "position"})
    return StopCommand(place=place_command(body.place), **values)


def leg_command(body: s.LegRequest) -> LegCommand:
    return LegCommand(
        mode=body.mode,
        distance_m=body.distance_m,
        duration_s=body.duration_s,
        days=body.days,
        via=[place_command(p) for p in body.via],
        note=body.note,
    )


def item_command(body: s.ItemRequest) -> ItemCommand:
    return item_fields_command(body, stop_id=body.stop_id, document_ids=body.document_ids)


def item_fields_command(
    body: s.ItemFields, *, stop_id: UUID | None = None, document_ids: list[UUID] | None = None
) -> ItemCommand:
    nested = {"place", "end_place", "booking"}
    return ItemCommand(
        place=place_command(body.place) if body.place else None,
        end_place=place_command(body.end_place) if body.end_place else None,
        booking=BookingCommand(**body.booking.model_dump()) if body.booking else None,
        stop_id=str(stop_id) if stop_id else None,
        document_ids=[str(i) for i in document_ids or []],
        **body.model_dump(include=set(s.ItemFields.model_fields) - nested),
    )


def list_command(body: s.ListRequest) -> ListCommand:
    return ListCommand(
        title=body.title,
        kind=body.kind,
        entries=[
            EntryCommand(text=e.text, done=e.done, id=str(e.id) if e.id else None)
            for e in body.entries
        ],
    )
