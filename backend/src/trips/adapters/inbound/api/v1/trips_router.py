"""
/api/v1/web/trips: trips with their stops, legs, items, lists, photos,
members and public links. Every change names the version of the trip it is
based on and answers with the whole trip under its next version; a change
based on an older one answers 409.
"""

import asyncio
import json
import time
from collections.abc import AsyncIterator
from collections.abc import Awaitable
from collections.abc import Callable
from datetime import date
from typing import Annotated
from typing import Any

from fastapi import APIRouter
from fastapi import Depends
from fastapi import File
from fastapi import Path
from fastapi import Query
from fastapi import Response
from fastapi import UploadFile
from fastapi import status
from fastapi.responses import StreamingResponse
from sse_starlette.sse import EventSourceResponse

from src.platform.adapters.inbound.api.auth_deps import get_current_user
from src.platform.adapters.inbound.api.deps import Platform
from src.platform.adapters.inbound.api.deps import get_platform
from src.platform.domain.entities.user import User
from src.platform.domain.exceptions import FileTooLargeError
from src.platform.domain.services.content_types import content_disposition
from src.platform.domain.services.content_types import safe_file_name
from src.shared_kernel.domain.services.clock import now_utc
from src.trips.adapters.inbound.api import trip_archive as archives
from src.trips.adapters.inbound.api.commands import item_command
from src.trips.adapters.inbound.api.commands import leg_command
from src.trips.adapters.inbound.api.commands import list_command
from src.trips.adapters.inbound.api.commands import stop_command
from src.trips.adapters.inbound.api.commands import trip_command
from src.trips.adapters.inbound.api.deps import get_import_trip
from src.trips.adapters.inbound.api.deps import get_live
from src.trips.adapters.inbound.api.deps import get_manage_trips
from src.trips.adapters.inbound.api.deps import get_plan_items
from src.trips.adapters.inbound.api.deps import get_plan_route
from src.trips.adapters.inbound.api.presenters import TripPresenter
from src.trips.adapters.inbound.api.presenters import booking_rows
from src.trips.adapters.inbound.api.schemas import trip_schema as s
from src.trips.adapters.inbound.api.trip_file import read_trip_file
from src.trips.adapters.inbound.api.trip_file import write_trip_file
from src.trips.application.dto.trip_commands import DayEntryCommand
from src.trips.application.use_cases.trips.import_trip import ImportTrip
from src.trips.application.use_cases.trips.manage_trips import ManageTrips
from src.trips.application.use_cases.trips.manage_trips import ShareCommand
from src.trips.application.use_cases.trips.plan_items import PlanItems
from src.trips.application.use_cases.trips.plan_route import PlanRoute
from src.trips.application.use_cases.trips.plan_route import RouteResult
from src.trips.domain.entities.trip import Trip
from src.trips.domain.exceptions import InvalidTripError
from src.trips.domain.services.gpx import write_gpx
from src.trips.domain.services.ics import write_ics
from src.trips.ports.outbound.live_publisher import ILiveSubscriber
from src.trips.ports.outbound.live_publisher import trip_channel

router = APIRouter(prefix="/trips", tags=["trips"])

MAX_IMPORT_BYTES = 10 * 1024 * 1024
_PING_SECONDS = 20
# A stream ends after this long, and the client connects again, which checks
# the session and the membership once more.
_MAX_STREAM_SECONDS = 15 * 60
_RECHECK_SECONDS = 60

Version = Annotated[int, Query(ge=1, description="The version of the trip the change is based on.")]
TripId = Annotated[str, Path(description="The public id of the trip.")]
Actor = Annotated[User, Depends(get_current_user)]
Manage = Annotated[ManageTrips, Depends(get_manage_trips)]
Items = Annotated[PlanItems, Depends(get_plan_items)]
RoutePlan = Annotated[PlanRoute, Depends(get_plan_route)]


def get_presenter(p: Platform = Depends(get_platform)) -> TripPresenter:
    return TripPresenter(p)


Present = Annotated[TripPresenter, Depends(get_presenter)]


async def _routed(present: TripPresenter, user: User, result: RouteResult) -> s.RoutedTripResponse:
    return s.RoutedTripResponse.model_validate(
        {"trip": await present.trip(result.trip, user), "problem": result.problem}
    )


# -- Trips -------------------------------------------------------------


@router.get("", response_model=list[s.TripSummaryResponse])
async def list_trips(user: Actor, trips: Manage, present: Present) -> list[s.TripSummaryResponse]:
    """Every trip the user is a member of, archived ones included."""
    return await present.summaries(await trips.list_own(user), user)


@router.post("", response_model=s.TripResponse, status_code=status.HTTP_201_CREATED)
async def create_trip(
    body: s.TripRequest, user: Actor, trips: Manage, present: Present
) -> s.TripResponse:
    return await present.trip(await trips.create(user, trip_command(body)), user)


@router.get("/open", response_model=list[s.TripSummaryResponse])
async def list_open_trips(
    user: Actor, trips: Manage, present: Present
) -> list[s.TripSummaryResponse]:
    """The trips of others that are open to everybody signed in, without
    archived ones."""
    return await present.summaries(await trips.list_open(user), user)


@router.get("/invitations", response_model=list[s.InvitationResponse])
async def list_invitations(
    user: Actor, trips: Manage, present: Present
) -> list[s.InvitationResponse]:
    return await present.invitations(await trips.invitations(user), user)


@router.get("/bookings", response_model=list[s.BookingRow])
async def list_bookings(
    user: Actor, trips: Manage, include_archived: bool = Query(False)
) -> list[s.BookingRow]:
    """The bookings of all the user's trips, the earliest first."""
    own = [t for t in await trips.list_own(user) if include_archived or not t.archived]
    return booking_rows(own)


@router.get("/{trip_id}", response_model=s.TripResponse)
async def get_trip(trip_id: TripId, user: Actor, trips: Manage, present: Present) -> s.TripResponse:
    return await present.trip(await trips.get(user, trip_id), user)


@router.put("/{trip_id}", response_model=s.TripResponse)
async def update_trip(
    trip_id: TripId,
    version: Version,
    body: s.TripRequest,
    user: Actor,
    trips: Manage,
    present: Present,
) -> s.TripResponse:
    return await present.trip(await trips.update(user, trip_id, version, trip_command(body)), user)


@router.delete("/{trip_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_trip(trip_id: TripId, user: Actor, trips: Manage) -> None:
    await trips.delete(user, trip_id)


@router.post("/{trip_id}/move", response_model=s.TripResponse)
async def move_trip(
    trip_id: TripId,
    version: Version,
    body: s.MoveDatesRequest,
    user: Actor,
    trips: Manage,
    present: Present,
) -> s.TripResponse:
    """Starts the trip on another day, with everything dated moving along."""
    moved = await trips.move_dates(user, trip_id, version, body.start_date)
    return await present.trip(moved, user)


@router.post("/{trip_id}/confirm", response_model=s.TripResponse)
async def confirm_draft(
    trip_id: TripId, version: Version, user: Actor, trips: Manage, present: Present
) -> s.TripResponse:
    """Takes over a trip an AI agent drafted, with all its drafted items."""
    return await present.trip(await trips.confirm_draft(user, trip_id, version), user)


@router.delete("/{trip_id}/drafts", response_model=s.TripResponse)
async def discard_drafts(
    trip_id: TripId, version: Version, user: Actor, trips: Manage, present: Present
) -> s.TripResponse:
    """Removes every item an AI agent drafted and nobody accepted yet."""
    return await present.trip(await trips.discard_drafts(user, trip_id, version), user)


@router.post(
    "/{trip_id}/duplicate", response_model=s.TripResponse, status_code=status.HTTP_201_CREATED
)
async def duplicate_trip(
    trip_id: TripId, body: s.DuplicateTripRequest, user: Actor, trips: Manage, present: Present
) -> s.TripResponse:
    """Copies the route, items and lists into a new trip of the user."""
    copy = await trips.duplicate(user, trip_id, title=body.title, start_date=body.start_date)
    return await present.trip(copy, user)


@router.get("/{trip_id}/events", response_class=EventSourceResponse)
async def trip_events(
    trip_id: TripId,
    user: Actor,
    trips: Manage,
    p: Platform = Depends(get_platform),
    live: ILiveSubscriber = Depends(get_live),
) -> EventSourceResponse:
    """Server-sent events of one trip: `ready` once connected, then `change`
    with the new version whenever somebody changes it. A client refetches the
    trip on a version it does not have and after every reconnect."""
    trip = await trips.get(user, trip_id)

    async def allowed() -> bool:
        """Whether the person is still signed in with the same rights and may
        still open the trip."""
        try:
            current = await p.users.get(user.id)
            return (
                current is not None
                and current.is_active
                and current.token_version == user.token_version
                and await trips.may_view(current, trip_id)
            )
        finally:
            await p.db.close()

    # The stream stays open for many minutes; it must not hold one of the
    # pool's connections while it waits.
    await p.db.close()
    return EventSourceResponse(
        _frames(live, trip_channel(trip.public_id), allowed), ping=_PING_SECONDS, sep="\n"
    )


async def _frames(
    live: ILiveSubscriber, channel: str, allowed: Callable[[], Awaitable[bool]]
) -> AsyncIterator[dict[str, Any]]:
    """Every change, as long as the person may see the trip. That is checked
    before each event and once a minute, so whoever was removed stops hearing
    about the trip."""
    yield {"event": "ready", "data": "{}"}
    deadline = time.monotonic() + _MAX_STREAM_SECONDS
    events = live.subscribe(channel)
    waiting = asyncio.ensure_future(anext(events))
    try:
        while (remaining := deadline - time.monotonic()) > 0:
            # `wait` leaves the pending read alone when the time is up.
            await asyncio.wait({waiting}, timeout=min(remaining, _RECHECK_SECONDS))
            if not await allowed():
                return
            if not waiting.done():
                continue
            try:
                event = waiting.result()
            except StopAsyncIteration:
                return
            waiting = asyncio.ensure_future(anext(events))
            yield {"event": "change", "data": json.dumps(event)}
    finally:
        waiting.cancel()
        await asyncio.gather(waiting, return_exceptions=True)
        await events.aclose()  # type: ignore[attr-defined]


# -- Export and import -------------------------------------------------


def _download_headers(trip: Trip, suffix: str) -> dict[str, str]:
    name = safe_file_name(f"{trip.title}.{suffix}")
    return {
        "Content-Disposition": content_disposition(name, inline=False),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
    }


def _download(trip: Trip, suffix: str, content: str, media_type: str) -> Response:
    headers = _download_headers(trip, suffix)
    return Response(content=content, media_type=media_type, headers=headers)


async def _uploaded(file: UploadFile) -> bytes:
    data = await file.read(MAX_IMPORT_BYTES + 1)
    if len(data) > MAX_IMPORT_BYTES:
        raise FileTooLargeError("The file is too large.")
    return data


@router.get(
    "/{trip_id}/export.tri",
    response_class=Response,
    responses={200: {"content": {archives.MEDIA_TYPE: {}}, "description": "The `.tri` file."}},
)
async def export_archive(
    trip_id: TripId, user: Actor, trips: Manage, p: Platform = Depends(get_platform)
) -> Response:
    """The trip with everything the caller sees of it, photos and documents
    included, to import it again here or on another instance."""
    trip = await trips.get(user, trip_id)
    files = await p.files.get_many(trip.file_ids())
    archive = await archives.write_trip_archive(trip, files, p.files.open_content, now=now_utc())
    return StreamingResponse(
        archives.in_chunks(archive),
        media_type=archives.MEDIA_TYPE,
        headers=_download_headers(trip, "tri"),
    )


@router.get("/{trip_id}/export.json", response_class=Response)
async def export_trip(trip_id: TripId, user: Actor, trips: Manage) -> Response:
    """The whole plan with its bookings as a trip file, which `/import` turns
    into a trip again."""
    trip = await trips.get(user, trip_id)
    content = write_trip_file(trip, now=now_utc())
    return _download(trip, "trip.json", content, "application/json")


@router.post("/import", response_model=s.TripResponse, status_code=status.HTTP_201_CREATED)
async def import_trip(
    user: Actor,
    importer: Annotated[ImportTrip, Depends(get_import_trip)],
    present: Present,
    file: UploadFile = File(...),
) -> s.TripResponse:
    """Makes a new trip of the caller from a `.tri` file, with its photos and
    documents, or from a trip file on its own."""
    if (file.size or 0) > archives.MAX_ARCHIVE_BYTES:
        raise FileTooLargeError("The file is too large.")
    if archives.is_archive(file.file):
        archive = archives.TripArchiveReader(file.file)
        trip = await importer.execute(user, archive.command(), archive.content)
    else:
        trip = await importer.execute(user, read_trip_file(await _uploaded(file)))
    return await present.trip(trip, user)


@router.get("/{trip_id}/export.gpx", response_class=Response)
async def export_gpx(trip_id: TripId, user: Actor, trips: Manage) -> Response:
    """The stops and located items as waypoints and the legs as a track."""
    trip = await trips.get(user, trip_id)
    return _download(trip, "gpx", write_gpx(trip), "application/gpx+xml")


@router.get("/{trip_id}/export.ics", response_class=Response)
async def export_ics(trip_id: TripId, user: Actor, trips: Manage) -> Response:
    """The dated stops and items as calendar events."""
    trip = await trips.get(user, trip_id)
    return _download(trip, "ics", write_ics(trip, now=now_utc()), "text/calendar; charset=utf-8")


@router.post("/{trip_id}/import-gpx", response_model=s.RoutedTripResponse)
async def import_gpx(
    trip_id: TripId,
    version: Version,
    user: Actor,
    route: RoutePlan,
    present: Present,
    file: UploadFile = File(...),
) -> s.RoutedTripResponse:
    """Appends the points of a GPX file as stops."""
    data = await _uploaded(file)
    return await _routed(present, user, await route.import_gpx(user, trip_id, version, data))


# -- Stops and legs ----------------------------------------------------


@router.post("/{trip_id}/stops", response_model=s.RoutedTripResponse)
async def add_stop(
    trip_id: TripId,
    version: Version,
    body: s.NewStopRequest,
    user: Actor,
    route: RoutePlan,
    present: Present,
) -> s.RoutedTripResponse:
    result = await route.add_stop(
        user, trip_id, version, stop_command(body), position=body.position
    )
    return await _routed(present, user, result)


@router.put("/{trip_id}/stops/order", response_model=s.RoutedTripResponse)
async def reorder_stops(
    trip_id: TripId,
    version: Version,
    body: s.OrderRequest,
    user: Actor,
    route: RoutePlan,
    present: Present,
) -> s.RoutedTripResponse:
    result = await route.reorder(user, trip_id, version, [str(i) for i in body.ids])
    return await _routed(present, user, result)


@router.put("/{trip_id}/stops/{stop_id}", response_model=s.RoutedTripResponse)
async def update_stop(
    trip_id: TripId,
    stop_id: str,
    version: Version,
    body: s.StopRequest,
    user: Actor,
    route: RoutePlan,
    present: Present,
) -> s.RoutedTripResponse:
    result = await route.update_stop(user, trip_id, version, stop_id, stop_command(body))
    return await _routed(present, user, result)


@router.delete("/{trip_id}/stops/{stop_id}", response_model=s.RoutedTripResponse)
async def delete_stop(
    trip_id: TripId,
    stop_id: str,
    version: Version,
    user: Actor,
    route: RoutePlan,
    present: Present,
) -> s.RoutedTripResponse:
    """Items planned at the stop stay in the trip without a stop."""
    return await _routed(present, user, await route.delete_stop(user, trip_id, version, stop_id))


@router.put("/{trip_id}/legs/{leg_id}", response_model=s.RoutedTripResponse)
async def update_leg(
    trip_id: TripId,
    leg_id: str,
    version: Version,
    body: s.LegRequest,
    user: Actor,
    route: RoutePlan,
    present: Present,
) -> s.RoutedTripResponse:
    result = await route.update_leg(user, trip_id, version, leg_id, leg_command(body))
    return await _routed(present, user, result)


@router.post("/{trip_id}/route", response_model=s.RoutedTripResponse)
async def route_legs(
    trip_id: TripId, version: Version, user: Actor, route: RoutePlan, present: Present
) -> s.RoutedTripResponse:
    """Routes the legs that are still straight lines."""
    return await _routed(present, user, await route.route_all(user, trip_id, version))


# -- Items -------------------------------------------------------------


@router.post("/{trip_id}/items", response_model=s.TripResponse)
async def add_item(
    trip_id: TripId,
    version: Version,
    body: s.ItemRequest,
    user: Actor,
    items: Items,
    present: Present,
) -> s.TripResponse:
    trip, _added = await items.add_item(user, trip_id, version, item_command(body))
    return await present.trip(trip, user)


@router.put("/{trip_id}/items/order", response_model=s.TripResponse)
async def reorder_items(
    trip_id: TripId,
    version: Version,
    body: s.OrderRequest,
    user: Actor,
    items: Items,
    present: Present,
) -> s.TripResponse:
    """Orders the named items among themselves."""
    trip = await items.reorder_items(user, trip_id, version, [str(i) for i in body.ids])
    return await present.trip(trip, user)


@router.put("/{trip_id}/days/{day}/order", response_model=s.TripResponse)
async def order_day(
    trip_id: TripId,
    day: date,
    version: Version,
    body: s.DayOrderRequest,
    user: Actor,
    items: Items,
    present: Present,
) -> s.TripResponse:
    """Orders everything planned on a day, starts and ends alike."""
    entries = [DayEntryCommand(item_id=str(e.item_id), end=e.end) for e in body.entries]
    return await present.trip(await items.order_day(user, trip_id, version, day, entries), user)


@router.put("/{trip_id}/items/{item_id}", response_model=s.TripResponse)
async def update_item(
    trip_id: TripId,
    item_id: str,
    version: Version,
    body: s.ItemRequest,
    user: Actor,
    items: Items,
    present: Present,
) -> s.TripResponse:
    trip = await items.update_item(user, trip_id, version, item_id, item_command(body))
    return await present.trip(trip, user)


@router.post("/{trip_id}/items/{item_id}/confirm", response_model=s.TripResponse)
async def confirm_item(
    trip_id: TripId,
    item_id: str,
    version: Version,
    user: Actor,
    items: Items,
    present: Present,
) -> s.TripResponse:
    """Takes over one item an AI agent drafted, as it is."""
    return await present.trip(await items.confirm_item(user, trip_id, version, item_id), user)


@router.delete("/{trip_id}/items/{item_id}", response_model=s.TripResponse)
async def delete_item(
    trip_id: TripId,
    item_id: str,
    version: Version,
    user: Actor,
    items: Items,
    present: Present,
) -> s.TripResponse:
    return await present.trip(await items.delete_item(user, trip_id, version, item_id), user)


# -- Lists -------------------------------------------------------------


@router.post("/{trip_id}/lists", response_model=s.TripResponse)
async def add_list(
    trip_id: TripId,
    version: Version,
    body: s.ListRequest,
    user: Actor,
    items: Items,
    present: Present,
) -> s.TripResponse:
    return await present.trip(
        await items.add_list(user, trip_id, version, list_command(body)), user
    )


@router.put("/{trip_id}/lists/{list_id}", response_model=s.TripResponse)
async def update_list(
    trip_id: TripId,
    list_id: str,
    version: Version,
    body: s.ListRequest,
    user: Actor,
    items: Items,
    present: Present,
) -> s.TripResponse:
    """Replaces the list. Entries with an id keep it, new ones have none."""
    trip = await items.update_list(user, trip_id, version, list_id, list_command(body))
    return await present.trip(trip, user)


@router.delete("/{trip_id}/lists/{list_id}", response_model=s.TripResponse)
async def delete_list(
    trip_id: TripId,
    list_id: str,
    version: Version,
    user: Actor,
    items: Items,
    present: Present,
) -> s.TripResponse:
    return await present.trip(await items.delete_list(user, trip_id, version, list_id), user)


# -- Photos ------------------------------------------------------------


@router.post("/{trip_id}/photos", response_model=s.TripResponse)
async def add_photo(
    trip_id: TripId,
    version: Version,
    body: s.PhotoRequest,
    user: Actor,
    items: Items,
    present: Present,
) -> s.TripResponse:
    trip = await items.add_photo(
        user, trip_id, version, file_id=str(body.file_id), day=body.day, caption=body.caption
    )
    return await present.trip(trip, user)


@router.put("/{trip_id}/photos/{photo_id}", response_model=s.TripResponse)
async def update_photo(
    trip_id: TripId,
    photo_id: str,
    version: Version,
    body: s.PhotoUpdateRequest,
    user: Actor,
    items: Items,
    present: Present,
) -> s.TripResponse:
    trip = await items.update_photo(
        user, trip_id, version, photo_id, day=body.day, caption=body.caption
    )
    return await present.trip(trip, user)


@router.delete("/{trip_id}/photos/{photo_id}", response_model=s.TripResponse)
async def delete_photo(
    trip_id: TripId,
    photo_id: str,
    version: Version,
    user: Actor,
    items: Items,
    present: Present,
) -> s.TripResponse:
    return await present.trip(await items.delete_photo(user, trip_id, version, photo_id), user)


# -- Members -----------------------------------------------------------


@router.post("/{trip_id}/members", response_model=s.TripResponse)
async def add_member(
    trip_id: TripId,
    version: Version,
    body: s.MemberRequest,
    user: Actor,
    trips: Manage,
    present: Present,
) -> s.TripResponse:
    """Invites a person, who has to accept, or adds a group right away."""
    if (body.user_id is None) == (body.group_id is None):
        raise InvalidTripError("Name either a person or a group.")
    if body.user_id is not None:
        trip = await trips.invite_user(user, trip_id, version, str(body.user_id), body.role)
    else:
        trip = await trips.add_group(user, trip_id, version, str(body.group_id), body.role)
    return await present.trip(trip, user)


@router.put("/{trip_id}/members/{member_id}", response_model=s.TripResponse)
async def change_role(
    trip_id: TripId,
    member_id: str,
    version: Version,
    body: s.MemberRoleRequest,
    user: Actor,
    trips: Manage,
    present: Present,
) -> s.TripResponse:
    trip = await trips.change_role(user, trip_id, version, member_id, body.role)
    return await present.trip(trip, user)


@router.delete("/{trip_id}/members/{member_id}", response_model=s.TripResponse)
async def remove_member(
    trip_id: TripId,
    member_id: str,
    version: Version,
    user: Actor,
    trips: Manage,
    present: Present,
) -> s.TripResponse:
    return await present.trip(await trips.remove_member(user, trip_id, version, member_id), user)


@router.post("/{trip_id}/accept", response_model=s.TripResponse)
async def accept_invitation(
    trip_id: TripId, user: Actor, trips: Manage, present: Present
) -> s.TripResponse:
    return await present.trip(await trips.accept(user, trip_id), user)


@router.post("/{trip_id}/decline", status_code=status.HTTP_204_NO_CONTENT)
async def decline_invitation(trip_id: TripId, user: Actor, trips: Manage) -> None:
    await trips.decline(user, trip_id)


@router.post("/{trip_id}/leave", status_code=status.HTTP_204_NO_CONTENT)
async def leave_trip(trip_id: TripId, user: Actor, trips: Manage) -> None:
    await trips.leave(user, trip_id)


# -- Public links ------------------------------------------------------


@router.post("/{trip_id}/shares", response_model=s.TripResponse)
async def share_trip(
    trip_id: TripId,
    version: Version,
    body: s.ShareRequest,
    user: Actor,
    trips: Manage,
    present: Present,
) -> s.TripResponse:
    trip = await trips.share(user, trip_id, version, ShareCommand(**body.model_dump()))
    return await present.trip(trip, user)


@router.delete("/{trip_id}/shares/{share_id}", response_model=s.TripResponse)
async def revoke_share(
    trip_id: TripId,
    share_id: str,
    version: Version,
    user: Actor,
    trips: Manage,
    present: Present,
) -> s.TripResponse:
    return await present.trip(await trips.revoke_share(user, trip_id, version, share_id), user)
