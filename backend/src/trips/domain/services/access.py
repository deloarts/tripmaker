"""Who may do what with a trip. A trip is private to its members, for
administrators as well, unless its owner opens it to everybody signed in."""

from dataclasses import replace

from src.platform.domain.entities.user import User
from src.platform.domain.value_objects.trip_visibility import TripVisibility
from src.trips.domain.entities.trip import Booking
from src.trips.domain.entities.trip import Trip
from src.trips.domain.entities.trip import TripMember
from src.trips.domain.exceptions import TripNotFoundError
from src.trips.domain.exceptions import TripRoleError
from src.trips.domain.value_objects.enums import TripRole


def role_of(trip: Trip, user: User) -> TripRole | None:
    """The strongest role the user holds directly or through a group, None
    when they are no member or have not accepted their invitation yet."""
    roles = [
        m.role
        for m in trip.members
        if m.accepted
        and (
            (m.user_id is not None and m.user_id == user.id)
            or (m.group_id is not None and m.group_id in user.group_ids)
        )
    ]
    return max(roles, key=lambda r: r.rank) if roles else None


def invitation_for(trip: Trip, user: User) -> TripMember | None:
    """The user's open invitation, None when there is none."""
    return next((m for m in trip.members if m.user_id == user.id and not m.accepted), None)


def is_open(trip: Trip) -> bool:
    """Whether everybody who is signed in may look at the trip. A draft of an
    AI agent waits for its confirmation first."""
    return trip.visibility is TripVisibility.INSTANCE and not trip.draft


def can_view(trip: Trip, user: User) -> bool:
    return role_of(trip, user) is not None or is_open(trip)


def view_of(trip: Trip, user: User) -> Trip:
    """The trip as the user may read it. A visitor, who sees an open trip
    without being a member, gets a copy without what is private about the
    bookings: confirmation numbers, prices, contacts, deadlines and documents.
    Such a copy is for reading and must never be saved."""
    if role_of(trip, user) is not None:
        return trip
    if not is_open(trip):
        raise TripNotFoundError("Trip not found.")
    return replace(
        trip,
        members=[m for m in trip.members if m.accepted],
        items=[
            replace(
                item,
                document_ids=[],
                booking=Booking(status=item.booking.status, booked_with=item.booking.booked_with)
                if item.booking
                else None,
            )
            for item in trip.items
            if not item.draft
        ],
        shares=[],
    )


def require_role(trip: Trip, user: User, needed: TripRole) -> TripRole:
    """The user's role when it is at least `needed`. Somebody who may not see
    the trip gets the answer of an unknown one, so its existence stays
    private."""
    role = role_of(trip, user)
    if role is None and not is_open(trip):
        raise TripNotFoundError("Trip not found.")
    if role is None or role.rank < needed.rank:
        raise TripRoleError("Your role in this trip does not allow that.")
    return role


def owner_count(trip: Trip) -> int:
    """How many people own the trip directly. A group as owner does not
    count, since it may lose all its members."""
    return sum(1 for m in trip.members if m.role is TripRole.OWNER and m.accepted and m.user_id)
