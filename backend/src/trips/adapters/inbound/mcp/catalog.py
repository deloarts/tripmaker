"""
What the trips package offers AI agents through the MCP surface. Every tool
runs the use case of the matching web route with the caller as actor, so a
tool never checks less than the button in the web app.

The draft tools add a whole trip or single items, marked as drafts until a
person confirms them. No tool changes or deletes what is there already.
"""

from collections.abc import Mapping
from datetime import date
from datetime import datetime
from datetime import time
from decimal import Decimal
from typing import Any

from pydantic import BaseModel
from pydantic import ConfigDict
from pydantic import Field

from src.platform.adapters.inbound.api.deps import get_platform
from src.platform.adapters.inbound.mcp.tools import AgentCatalog
from src.platform.adapters.inbound.mcp.tools import AgentPrompt
from src.platform.adapters.inbound.mcp.tools import AgentTool
from src.platform.adapters.inbound.mcp.tools import AgentToolContext
from src.platform.adapters.inbound.mcp.tools import DraftToolInput
from src.platform.adapters.inbound.mcp.tools import PromptArgument
from src.platform.adapters.inbound.mcp.tools import ToolInput
from src.platform.adapters.inbound.mcp.tools import ToolKind
from src.platform.adapters.inbound.mcp.tools import ToolOutput
from src.platform.adapters.inbound.mcp.tools import ref
from src.platform.domain.exceptions import DomainError
from src.platform.domain.value_objects.permission import Permission
from src.trips.adapters.inbound.api.deps import get_manage_trips
from src.trips.adapters.inbound.api.deps import get_map_services
from src.trips.adapters.inbound.api.deps import get_plan_items
from src.trips.adapters.inbound.api.deps import get_plan_route
from src.trips.adapters.inbound.api.presenters import TripPresenter
from src.trips.application.dto.trip_commands import BookingCommand
from src.trips.application.dto.trip_commands import ItemCommand
from src.trips.application.dto.trip_commands import PlaceCommand
from src.trips.application.dto.trip_commands import StopCommand
from src.trips.application.dto.trip_commands import TripCommand
from src.trips.domain.services.item_details import SUBTYPES
from src.trips.domain.value_objects.enums import BookingStatus
from src.trips.domain.value_objects.enums import DistanceUnit
from src.trips.domain.value_objects.enums import ItemKind
from src.trips.domain.value_objects.enums import PaidState

_TYPES = "; ".join(f"{k.value}: {', '.join(v)}" for k, v in SUBTYPES.items() if v)


class _Part(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PlaceInput(_Part):
    name: str = Field(min_length=1, max_length=200)
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    address: str = Field(default="", max_length=500)
    country_code: str = Field(
        default="", pattern=r"^([A-Za-z]{2})?$", description="ISO 3166-1 alpha-2, such as NO."
    )


class BookingInput(_Part):
    status: BookingStatus = BookingStatus.BOOKED
    booked_with: str = Field(default="", max_length=200)
    confirmation: str = Field(default="", max_length=200, description="The confirmation number.")
    price: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    currency: str = Field(default="", max_length=3, description="ISO 4217, such as EUR.")
    paid: PaidState = PaidState.UNPAID
    cancel_until: datetime | None = Field(
        default=None, description="Local time until which cancelling is free."
    )
    contact: str = Field(default="", max_length=2000)


class ItemInput(_Part):
    kind: ItemKind
    title: str = Field(min_length=1, max_length=200)
    subtype: str = Field(default="", description=f"A finer type of the kind. {_TYPES}.")
    place: PlaceInput | None = None
    end_place: PlaceInput | None = Field(
        default=None, description="Where a rental is returned or a ferry, train or flight arrives."
    )
    start_date: date | None = Field(
        default=None, description="Leave out for any day at the stop, or for an idea."
    )
    start_time: time | None = None
    end_date: date | None = None
    end_time: time | None = None
    note: str = Field(default="", max_length=20_000)
    url: str = Field(default="", max_length=2048)
    details: dict[str, Any] = Field(
        default_factory=dict,
        description=(
            "Fields of the kind. stay: check_in_from, check_in_until, check_out_until (HH:MM), "
            "guests, rooms. rental: company, vehicle, insurance, distance_limit. activity: "
            "opening_hours, duration_minutes. transport: operator, number, seat."
        ),
    )
    booking: BookingInput | None = None


def _place(place: PlaceInput | None) -> PlaceCommand | None:
    return PlaceCommand(**place.model_dump()) if place else None


def _item(item: ItemInput, stop_id: str | None) -> ItemCommand:
    return ItemCommand(
        stop_id=stop_id,
        place=_place(item.place),
        end_place=_place(item.end_place),
        booking=BookingCommand(**item.booking.model_dump()) if item.booking else None,
        **item.model_dump(exclude={"place", "end_place", "booking"}),
    )


async def _presenter(ctx: AgentToolContext) -> TripPresenter:
    return TripPresenter(await ctx.use_case(get_platform))


# -- Read tools --------------------------------------------------------


class ListTripsInput(ToolInput):
    include_archived: bool = False
    include_open: bool = Field(
        default=False,
        description="Also the trips of others that everybody signed in may look at. Their role "
        "is null and they cannot be changed.",
    )
    limit: int = Field(default=20, ge=1, le=100)


async def list_trips(ctx: AgentToolContext, args: ListTripsInput) -> ToolOutput:
    manage = await ctx.use_case(get_manage_trips)
    trips = await manage.list_own(ctx.actor)
    if args.include_open:
        trips += await manage.list_open(ctx.actor)
    chosen = [t for t in trips if args.include_archived or not t.archived][: args.limit]
    summaries = await (await _presenter(ctx)).summaries(chosen, ctx.actor)
    keep = {
        "id",
        "title",
        "status",
        "first_day",
        "last_day",
        "currency",
        "draft",
        "visibility",
        "role",
        "countries",
        "nights",
    }
    data = [
        s.model_dump(mode="json", include=keep) | {"stops": [p.name for p in s.stops]}
        for s in summaries
    ]
    return ToolOutput(data)


class GetTripInput(ToolInput):
    trip_id: str


async def get_trip(ctx: AgentToolContext, args: GetTripInput) -> ToolOutput:
    trip = await (await ctx.use_case(get_manage_trips)).get(ctx.actor, args.trip_id)
    answer = await (await _presenter(ctx)).trip(trip, ctx.actor)
    # Lines on the map and public links are of no use to an agent.
    left_out: Any = {"shares": True, "photos": True, "legs": {"__all__": {"geometry"}}}
    return ToolOutput(answer.model_dump(mode="json", exclude=left_out))


class SearchPlacesInput(ToolInput):
    query: str = Field(min_length=3, max_length=200)
    near_lat: float | None = Field(default=None, ge=-90, le=90)
    near_lon: float | None = Field(default=None, ge=-180, le=180)
    limit: int = Field(default=5, ge=1, le=20)


async def search_places(ctx: AgentToolContext, args: SearchPlacesInput) -> ToolOutput:
    near = (
        (args.near_lon, args.near_lat)
        if args.near_lon is not None and args.near_lat is not None
        else None
    )
    maps = await ctx.use_case(get_map_services)
    found = await maps.search(ctx.actor, args.query, limit=args.limit, near=near)
    return ToolOutput(
        [
            {
                "name": p.name,
                "address": p.address,
                "lat": p.lat,
                "lon": p.lon,
                "country_code": p.country_code,
            }
            for p in found
        ]
    )


# -- Draft tools -------------------------------------------------------


class StopInput(_Part):
    place: PlaceInput
    nights: int = Field(
        default=0,
        ge=0,
        le=365,
        description="Nights slept there. A stop is a base to sleep at. A place visited on a day is "
        "no stop but an item of the kind activity with a place, and a start_date if the day is "
        "known.",
    )
    arrival_date: date | None = Field(
        default=None, description="Only for a fixed date; otherwise it follows from the nights."
    )
    note: str = Field(default="", max_length=20_000)
    items: list[ItemInput] = Field(default_factory=list, max_length=30)


class DraftTripInput(DraftToolInput):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=20_000)
    start_date: date | None = None
    end_date: date | None = Field(
        default=None, description="The planned last day, such as that of the flight back."
    )
    currency: str = Field(min_length=3, max_length=3, description="ISO 4217, such as EUR.")
    distance_unit: DistanceUnit = DistanceUnit.KM
    stops: list[StopInput] = Field(min_length=1, max_length=50)


async def draft_trip(ctx: AgentToolContext, args: DraftTripInput) -> ToolOutput:
    trips = await ctx.use_case(get_manage_trips)
    route = await ctx.use_case(get_plan_route)
    items = await ctx.use_case(get_plan_items)
    trip = await trips.create(
        ctx.actor,
        TripCommand(
            title=args.title,
            description=args.description,
            start_date=args.start_date,
            end_date=args.end_date,
            currency=args.currency,
            distance_unit=args.distance_unit,
        ),
        draft=True,
    )
    trip_id = str(trip.public_id)
    try:
        for stop in args.stops:
            place = PlaceCommand(**stop.place.model_dump())
            command = StopCommand(
                place=place, nights=stop.nights, arrival_date=stop.arrival_date, note=stop.note
            )
            result = await route.add_stop(ctx.actor, trip_id, trip.version, command, position=None)
            trip = result.trip
            stop_id = str(trip.stops[-1].public_id)
            for item in stop.items:
                trip, _added = await items.add_item(
                    ctx.actor, trip_id, trip.version, _item(item, stop_id), draft=True
                )
    except DomainError:
        # A half-finished draft would only be in the way of the next attempt.
        await trips.delete(ctx.actor, trip_id)
        raise
    return ToolOutput(
        {"trip_id": trip_id, "path": f"/trips/{trip_id}", "stops": len(trip.stops)},
        [ref("trip", trip_id)],
    )


class DraftItemInput(DraftToolInput):
    trip_id: str
    stop_id: str | None = Field(
        default=None, description="The stop it belongs to, from get_trip; none for the whole trip."
    )
    item: ItemInput


async def draft_item(ctx: AgentToolContext, args: DraftItemInput) -> ToolOutput:
    trip = await (await ctx.use_case(get_manage_trips)).get(ctx.actor, args.trip_id)
    items = await ctx.use_case(get_plan_items)
    _trip, item = await items.add_item(
        ctx.actor, args.trip_id, trip.version, _item(args.item, args.stop_id), draft=True
    )
    return ToolOutput(
        {"item_id": str(item.public_id), "path": f"/trips/{args.trip_id}"},
        [ref("item", item.public_id)],
    )


# -- Prompts -----------------------------------------------------------


def _booking_prompt(arguments: Mapping[str, str]) -> str:
    return (
        f"Read this booking confirmation: {arguments['source']}\n\n"
        "Find the trip it belongs to with list_trips and get_trip, by its dates and places. "
        "Look the address up with search_places. Then add it with draft_item: the right kind "
        "and type, the stop, start and end as local times, the confirmation number, the price "
        "and until when cancelling is free. Leave out what the confirmation does not say, and "
        "ask me when no trip fits."
    )


TRIPS_AGENT_CATALOG = AgentCatalog(
    tools=(
        AgentTool(
            name="list_trips",
            title="List trips",
            description="The person's trips with dates, countries and the names of the stops, and "
            "on request the open trips of others.",
            input_model=ListTripsInput,
            handler=list_trips,
        ),
        AgentTool(
            name="get_trip",
            title="Get a trip",
            description="One trip with its stops, legs, items, bookings, costs, lists and "
            "hints about what does not add up yet.",
            input_model=GetTripInput,
            handler=get_trip,
        ),
        AgentTool(
            name="search_places",
            title="Search places",
            description="Finds a place by name or address and returns its coordinates. The "
            "requests share a daily quota, so search once per place.",
            input_model=SearchPlacesInput,
            handler=search_places,
        ),
        AgentTool(
            name="draft_trip",
            title="Draft a trip",
            description="Creates a new trip with its stops in travelling order and what is "
            "planned at each. It stays a draft until the person confirms it.",
            input_model=DraftTripInput,
            handler=draft_trip,
            kind=ToolKind.DRAFT,
            requires=(Permission.WRITE_TRIPS,),
        ),
        AgentTool(
            name="draft_item",
            title="Draft an item",
            description="Adds one item, such as a booked hotel, to a trip the person may edit. "
            "It stays a draft until the person confirms it.",
            input_model=DraftItemInput,
            handler=draft_item,
            kind=ToolKind.DRAFT,
            requires=(Permission.WRITE_TRIPS,),
        ),
    ),
    prompts=(
        AgentPrompt(
            name="add_booking",
            title="Add a booking confirmation",
            description="Turns a booking confirmation into a draft item of the right trip.",
            arguments=(PromptArgument("source", "The text or file of the confirmation."),),
            render=_booking_prompt,
        ),
    ),
)
