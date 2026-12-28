"""Turns commands into parts of a trip and checks the rules they share."""

from src.trips.application.dto.trip_commands import BookingCommand
from src.trips.application.dto.trip_commands import ItemCommand
from src.trips.application.dto.trip_commands import ListCommand
from src.trips.application.dto.trip_commands import PlaceCommand
from src.trips.application.dto.trip_commands import StopCommand
from src.trips.application.dto.trip_commands import TripCommand
from src.trips.domain.entities.trip import Booking
from src.trips.domain.entities.trip import ListEntry
from src.trips.domain.entities.trip import PlanItem
from src.trips.domain.entities.trip import Stop
from src.trips.domain.entities.trip import Trip
from src.trips.domain.entities.trip import TripList
from src.trips.domain.exceptions import InvalidTripError
from src.trips.domain.services.input_checks import check_coordinates
from src.trips.domain.services.input_checks import currency_code
from src.trips.domain.services.input_checks import web_address
from src.trips.domain.services.item_details import check_subtype
from src.trips.domain.services.item_details import clean_details
from src.trips.domain.value_objects.place import Place
from src.trips.ports.outbound.map_services import ITimeZoneLookup

MAX_STOPS = 200
MAX_ITEMS = 1000
MAX_VIA = 10
MAX_LISTS = 50
MAX_ENTRIES = 500


class TripBuilder:
    def __init__(self, zones: ITimeZoneLookup) -> None:
        self._zones = zones

    def place(self, cmd: PlaceCommand) -> Place:
        name = cmd.name.strip()
        if not name:
            raise InvalidTripError("A place needs a name.")
        check_coordinates(cmd.lat, cmd.lon)
        lat, lon = round(cmd.lat, 6), round(cmd.lon, 6)
        return Place(
            name=name,
            lat=lat,
            lon=lon,
            address=cmd.address.strip(),
            country_code=cmd.country_code.strip().upper(),
            time_zone=self._zones.zone_at(lat, lon),
            provider=cmd.provider,
            provider_id=cmd.provider_id,
            hidden=cmd.hidden,
        )

    @staticmethod
    def fill_trip(trip: Trip, cmd: TripCommand) -> None:
        """Writes everything but the cover, which needs the file storage."""
        trip.title = cmd.title.strip()
        if not trip.title:
            raise InvalidTripError("A trip needs a title.")
        trip.description = cmd.description
        if cmd.end_date is not None and (cmd.start_date is None or cmd.end_date < cmd.start_date):
            raise InvalidTripError("A trip with an end needs a start before it.")
        trip.start_date = cmd.start_date
        trip.end_date = cmd.end_date
        trip.currency = currency_code(cmd.currency)
        trip.distance_unit = cmd.distance_unit
        trip.daily_drive_limit_minutes = cmd.daily_drive_limit_minutes
        trip.status = cmd.status
        trip.archived = cmd.archived

    @staticmethod
    def fill_stop(stop: Stop, cmd: StopCommand) -> None:
        """Writes everything but the place, since a moved stop also needs
        its legs drawn again."""
        stop.nights = cmd.nights
        stop.arrival_date = cmd.arrival_date
        stop.arrival_time = cmd.arrival_time
        stop.departure_time = cmd.departure_time
        stop.note = cmd.note

    @staticmethod
    def fill_list(trip_list: TripList, cmd: ListCommand) -> None:
        trip_list.title = cmd.title.strip()
        if not trip_list.title:
            raise InvalidTripError("A list needs a title.")
        if len(cmd.entries) > MAX_ENTRIES:
            raise InvalidTripError("The list has too many entries.")
        trip_list.kind = cmd.kind
        known = {str(e.public_id): e for e in trip_list.entries}
        entries: list[ListEntry] = []
        for entry in cmd.entries:
            text = entry.text.strip()
            if not text:
                continue
            row = known.pop(entry.id, None) if entry.id else None
            row = row or ListEntry(text="")
            row.text, row.done = text, entry.done
            entries.append(row)
        trip_list.entries = entries

    def fill_item(self, trip: Trip, item: PlanItem, cmd: ItemCommand) -> None:
        """Writes everything but the documents, which need the file storage."""
        title = cmd.title.strip()
        if not title:
            raise InvalidTripError("An item needs a title.")
        if cmd.start_date is None and (cmd.start_time or cmd.end_date or cmd.end_time):
            raise InvalidTripError("Times need a start date.")
        if cmd.end_time is not None and cmd.end_date is None:
            raise InvalidTripError("An end time needs an end date.")
        check_subtype(cmd.kind, cmd.subtype)
        item.kind = cmd.kind
        item.subtype = cmd.subtype
        item.title = title
        item.stop = trip.stop(cmd.stop_id).public_id if cmd.stop_id else None
        item.place = self.place(cmd.place) if cmd.place else None
        item.end_place = self.place(cmd.end_place) if cmd.end_place else None
        # The place in a day means nothing on another one.
        if cmd.start_date != item.start_date:
            item.day_position = None
        if cmd.end_date != item.end_date:
            item.end_day_position = None
        item.start_date = cmd.start_date
        item.start_time = cmd.start_time
        item.end_date = cmd.end_date
        item.end_time = cmd.end_time
        item.note = cmd.note
        item.url = web_address(cmd.url)
        item.details = clean_details(cmd.kind, cmd.details)
        item.booking = self.booking(trip, cmd.booking) if cmd.booking else None

    def booking(self, trip: Trip, cmd: BookingCommand) -> Booking:
        if cmd.price is not None and not 0 <= cmd.price < 10**10:
            raise InvalidTripError("The price is not valid.")
        deadline = cmd.cancel_until
        return Booking(
            status=cmd.status,
            booked_with=cmd.booked_with.strip(),
            confirmation=cmd.confirmation.strip(),
            price=round(cmd.price, 2) if cmd.price is not None else None,
            currency=currency_code(cmd.currency, fallback=trip.currency),
            paid=cmd.paid,
            # A local time at the place, so an offset would only mislead.
            cancel_until=deadline.replace(tzinfo=None) if deadline else None,
            contact=cmd.contact,
        )
