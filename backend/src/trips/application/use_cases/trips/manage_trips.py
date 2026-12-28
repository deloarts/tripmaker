"""Creating trips, their own fields, members and public links."""

import secrets
from dataclasses import dataclass
from dataclasses import replace
from datetime import date
from datetime import datetime
from uuid import UUID
from uuid import uuid4

from src.platform.domain.entities.user import User
from src.platform.domain.exceptions import UserGroupNotFoundError
from src.platform.domain.exceptions import UserNotFoundError
from src.platform.domain.value_objects.trip_visibility import TripVisibility
from src.platform.ports.outbound.feature_switches import IFeatureSwitches
from src.platform.ports.outbound.privacy_defaults import IPrivacyDefaults
from src.platform.ports.outbound.repositories.stored_file_repository import IStoredFileRepository
from src.platform.ports.outbound.repositories.user_group_repository import IUserGroupRepository
from src.platform.ports.outbound.repositories.user_repository import IUserRepository
from src.platform.ports.outbound.unit_of_work import IUnitOfWork
from src.shared_kernel.domain.services.clock import now_utc
from src.trips.application.dto.trip_commands import TripCommand
from src.trips.application.services.files import attachable
from src.trips.application.services.trip_builder import TripBuilder
from src.trips.application.services.trip_editor import TripEditor
from src.trips.application.services.trip_editor import assert_may_create
from src.trips.application.services.trip_editor import shifted
from src.trips.domain.entities.trip import ListEntry
from src.trips.domain.entities.trip import Trip
from src.trips.domain.entities.trip import TripList
from src.trips.domain.entities.trip import TripMember
from src.trips.domain.entities.trip import TripShare
from src.trips.domain.entities.trip import find
from src.trips.domain.exceptions import InvalidTripError
from src.trips.domain.exceptions import LastOwnerError
from src.trips.domain.exceptions import MemberExistsError
from src.trips.domain.exceptions import PublicLinksDisabledError
from src.trips.domain.exceptions import TripNotFoundError
from src.trips.domain.exceptions import TripRoleError
from src.trips.domain.services.access import can_view
from src.trips.domain.services.access import invitation_for
from src.trips.domain.services.access import owner_count
from src.trips.domain.services.access import role_of
from src.trips.domain.services.access import view_of
from src.trips.domain.value_objects.enums import TripRole
from src.trips.domain.value_objects.enums import TripStatus
from src.trips.ports.outbound.repositories.trip_repository import ITripRepository

MAX_MEMBERS = 100
MAX_SHARES = 20


@dataclass(frozen=True)
class ShareCommand:
    expires_at: datetime | None = None
    include_bookings: bool = False
    include_costs: bool = False


class ManageTrips:
    def __init__(
        self,
        *,
        editor: TripEditor,
        trip_repo: ITripRepository,
        user_repo: IUserRepository,
        group_repo: IUserGroupRepository,
        file_repo: IStoredFileRepository,
        features: IFeatureSwitches,
        privacy: IPrivacyDefaults,
        uow: IUnitOfWork,
    ) -> None:
        self._editor = editor
        self._trips = trip_repo
        self._users = user_repo
        self._groups = group_repo
        self._files = file_repo
        self._features = features
        self._privacy = privacy
        self._uow = uow

    # -- Reading ------------------------------------------------------

    async def list_own(self, user: User) -> list[Trip]:
        """The trips the user may open, without open invitations."""
        trips = await self._trips.list_for(user.id, user.group_ids)
        return [t for t in trips if role_of(t, user) is not None]

    async def list_open(self, user: User) -> list[Trip]:
        """The trips of others that are open to everybody signed in, without
        what a visitor does not see."""
        trips = await self._trips.list_open(user.id, user.group_ids)
        return [view_of(t, user) for t in trips]

    async def invitations(self, user: User) -> list[Trip]:
        """The trips somebody invited the user to. The caller shows only the
        title, the dates and who invited them."""
        trips = await self._trips.list_for(user.id, user.group_ids)
        return [t for t in trips if role_of(t, user) is None and invitation_for(t, user)]

    async def get(self, user: User, trip_id: str) -> Trip:
        return await self._editor.view(user, trip_id)

    async def may_view(self, user: User, trip_id: str) -> bool:
        trip = await self._trips.get_for_access(trip_id)
        return trip is not None and can_view(trip, user)

    # -- The trip itself ----------------------------------------------

    async def create(self, user: User, cmd: TripCommand, *, draft: bool = False) -> Trip:
        assert_may_create(user)
        now = now_utc()
        trip = Trip(title="", currency="", created=now, changed=now, draft=draft)
        trip.members = [TripMember(user_id=user.id, role=TripRole.OWNER, created=now)]
        trip.visibility = (await self._privacy.get_privacy()).visibility_for(cmd.visibility)
        await self._fill(user, trip, cmd)
        return await self._editor.save(trip)

    async def _fill(self, user: User, trip: Trip, cmd: TripCommand) -> None:
        TripBuilder.fill_trip(trip, cmd)
        trip.cover_file_id = (
            await attachable(
                self._files, user, cmd.cover_file_id, known=trip.file_ids(), image=True
            )
            if cmd.cover_file_id
            else None
        )

    async def update(self, user: User, trip_id: str, version: int, cmd: TripCommand) -> Trip:
        trip = await self._editor.open(user, trip_id, version)
        await self._set_visibility(user, trip, cmd.visibility)
        await self._fill(user, trip, cmd)
        return await self._editor.save(trip)

    async def _set_visibility(self, user: User, trip: Trip, wanted: TripVisibility | None) -> None:
        """Only an owner decides who sees the trip; the save of an editor
        keeps it. When owners may not choose, theirs never opens the trip."""
        if role_of(trip, user) is TripRole.OWNER:
            privacy = await self._privacy.get_privacy()
            trip.visibility = privacy.visibility_after(trip.visibility, wanted)
        elif wanted not in (None, trip.visibility):
            raise TripRoleError("Only an owner decides who sees the trip.")

    async def move_dates(self, user: User, trip_id: str, version: int, start: date) -> Trip:
        """Starts the trip on another day and moves every fixed date and every
        dated item with it."""
        trip = await self._editor.open(user, trip_id, version)
        if trip.start_date is None:
            raise InvalidTripError("The trip has no start date to move.")
        _move(trip, (start - trip.start_date).days)
        return await self._editor.save(trip)

    async def confirm_draft(self, user: User, trip_id: str, version: int) -> Trip:
        """Takes over what an AI agent proposed, the trip and all its items."""
        trip = await self._editor.open(user, trip_id, version)
        trip.draft = False
        for item in trip.items:
            item.draft = False
        return await self._editor.save(trip)

    async def discard_drafts(self, user: User, trip_id: str, version: int) -> Trip:
        """Removes every item an AI agent proposed and nobody accepted. What
        people planned stays."""
        trip = await self._editor.open(user, trip_id, version)
        trip.items = [item for item in trip.items if not item.draft]
        return await self._editor.save(trip)

    async def delete(self, user: User, trip_id: str) -> None:
        trip = await self._editor.read(user, trip_id, TripRole.OWNER)
        await self._trips.delete(trip)
        await self._uow.commit()
        await self._editor.announce(trip)

    async def duplicate(
        self, user: User, trip_id: str, *, title: str, start_date: date | None
    ) -> Trip:
        """A new trip of the user with the same route, items and lists.
        Members, links, photos, documents and everything about the bookings
        stay with the original."""
        assert_may_create(user)
        source = await self._editor.view(user, trip_id)
        now = now_utc()
        stop_ids: dict[UUID, UUID] = {s.public_id: uuid4() for s in source.stops}
        trip = Trip(
            title=title.strip() or source.title,
            description=source.description,
            start_date=source.start_date,
            end_date=source.end_date,
            currency=source.currency,
            distance_unit=source.distance_unit,
            daily_drive_limit_minutes=source.daily_drive_limit_minutes,
            status=TripStatus.IDEA,
            visibility=(await self._privacy.get_privacy()).visibility_for(None),
            created=now,
            changed=now,
            members=[TripMember(user_id=user.id, role=TripRole.OWNER, created=now)],
            stops=[replace(s, id=0, public_id=stop_ids[s.public_id]) for s in source.stops],
            legs=[
                replace(
                    leg,
                    id=0,
                    public_id=uuid4(),
                    from_stop=stop_ids[leg.from_stop],
                    to_stop=stop_ids[leg.to_stop],
                )
                for leg in source.legs
            ],
            items=[
                replace(
                    i,
                    id=0,
                    public_id=uuid4(),
                    stop=stop_ids.get(i.stop) if i.stop else None,
                    booking=None,
                    document_ids=[],
                    draft=False,
                )
                for i in source.items
            ],
            lists=[
                TripList(
                    title=entry_list.title,
                    kind=entry_list.kind,
                    entries=[ListEntry(text=e.text) for e in entry_list.entries],
                )
                for entry_list in source.lists
            ],
        )
        if start_date is not None:
            if trip.start_date is None:
                trip.start_date = start_date
            else:
                _move(trip, (start_date - trip.start_date).days)
        return await self._editor.save(trip)

    # -- Members ------------------------------------------------------

    async def invite_user(
        self, user: User, trip_id: str, version: int, user_id: str, role: TripRole
    ) -> Trip:
        """Invites a person, who sees the trip after accepting."""
        trip = await self._editor.open(user, trip_id, version, TripRole.OWNER)
        invited = await self._users.get_by_public_id(user_id)
        if invited is None or not invited.is_active or invited.is_service_account:
            raise UserNotFoundError("User not found.")
        if any(m.user_id == invited.id for m in trip.members):
            raise MemberExistsError("This person is a member or invited already.")
        self._add_member(
            trip, TripMember(user_id=invited.id, role=role, accepted=False, created=now_utc()), user
        )
        return await self._editor.save(trip)

    async def add_group(
        self, user: User, trip_id: str, version: int, group_id: str, role: TripRole
    ) -> Trip:
        trip = await self._editor.open(user, trip_id, version, TripRole.OWNER)
        group = await self._groups.get_by_public_id(group_id)
        if group is None:
            raise UserGroupNotFoundError("Group not found.")
        if any(m.group_id == group.id for m in trip.members):
            raise MemberExistsError("This group is a member already.")
        self._add_member(trip, TripMember(group_id=group.id, role=role, created=now_utc()), user)
        return await self._editor.save(trip)

    @staticmethod
    def _add_member(trip: Trip, member: TripMember, inviter: User) -> None:
        if len(trip.members) >= MAX_MEMBERS:
            raise InvalidTripError("The trip has too many members.")
        member.invited_by_id = inviter.id
        trip.members.append(member)

    async def change_role(
        self, user: User, trip_id: str, version: int, member_id: str, role: TripRole
    ) -> Trip:
        trip = await self._editor.open(user, trip_id, version, TripRole.OWNER)
        find(trip.members, member_id, "member").role = role
        self._assert_owned(trip)
        return await self._editor.save(trip)

    async def remove_member(self, user: User, trip_id: str, version: int, member_id: str) -> Trip:
        trip = await self._editor.open(user, trip_id, version, TripRole.OWNER)
        trip.members.remove(find(trip.members, member_id, "member"))
        self._assert_owned(trip)
        return await self._editor.save(trip)

    @staticmethod
    def _assert_owned(trip: Trip) -> None:
        if owner_count(trip) == 0:
            raise LastOwnerError("A trip needs at least one person as its owner.")

    async def _of_invitation(self, user: User, trip_id: str) -> tuple[Trip, TripMember]:
        trip = await self._trips.get_by_public_id(trip_id)
        invitation = invitation_for(trip, user) if trip is not None else None
        if trip is None or invitation is None:
            raise TripNotFoundError("Trip not found.")
        return trip, invitation

    async def accept(self, user: User, trip_id: str) -> Trip:
        trip, invitation = await self._of_invitation(user, trip_id)
        invitation.accepted = True
        return await self._editor.save(trip)

    async def decline(self, user: User, trip_id: str) -> None:
        trip, invitation = await self._of_invitation(user, trip_id)
        trip.members.remove(invitation)
        await self._editor.save(trip)

    async def leave(self, user: User, trip_id: str) -> None:
        """Ends the user's own membership. One through a group ends only with
        the group's."""
        trip = await self._editor.read(user, trip_id)
        own = next((m for m in trip.members if m.user_id == user.id), None)
        if own is None:
            raise InvalidTripError("You are a member through a group.")
        trip.members.remove(own)
        self._assert_owned(trip)
        await self._editor.save(trip)

    # -- Public links -------------------------------------------------

    async def share(self, user: User, trip_id: str, version: int, cmd: ShareCommand) -> Trip:
        if not (await self._features.get_features()).public_links:
            raise PublicLinksDisabledError("Public links are switched off.")
        trip = await self._editor.open(user, trip_id, version, TripRole.OWNER)
        if len(trip.shares) >= MAX_SHARES:
            raise InvalidTripError("The trip has too many public links.")
        trip.shares.append(
            TripShare(
                token=secrets.token_urlsafe(24),
                created=now_utc(),
                expires_at=cmd.expires_at,
                include_bookings=cmd.include_bookings,
                include_costs=cmd.include_costs,
            )
        )
        return await self._editor.save(trip)

    async def revoke_share(self, user: User, trip_id: str, version: int, share_id: str) -> Trip:
        trip = await self._editor.open(user, trip_id, version, TripRole.OWNER)
        trip.shares.remove(find(trip.shares, share_id, "public link"))
        return await self._editor.save(trip)


def _move(trip: Trip, days: int) -> None:
    trip.start_date = shifted(trip.start_date, days)
    trip.end_date = shifted(trip.end_date, days)
    for stop in trip.stops:
        stop.arrival_date = shifted(stop.arrival_date, days)
    for item in trip.items:
        item.start_date = shifted(item.start_date, days)
        item.end_date = shifted(item.end_date, days)
