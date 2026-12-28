"""
What happens to the trips of a deleted account. A trip with another owner
only loses a member. A trip the person owns alone passes to the editor with
the longest membership, then to the oldest account in a group that may
edit it. Without either it is deleted.
"""

from dataclasses import dataclass
from dataclasses import field

from src.platform.domain.entities.user import User
from src.platform.ports.outbound.repositories.user_group_repository import IUserGroupRepository
from src.platform.ports.outbound.repositories.user_repository import IUserRepository
from src.shared_kernel.domain.services.clock import now_utc
from src.trips.domain.entities.trip import Trip
from src.trips.domain.entities.trip import TripMember
from src.trips.domain.value_objects.enums import TripRole
from src.trips.ports.outbound.repositories.trip_repository import ITripRepository


@dataclass
class TripFates:
    handed_over: list[tuple[Trip, User]] = field(default_factory=list)
    deleted: list[Trip] = field(default_factory=list)


class DeleteAccountData:
    def __init__(
        self,
        *,
        trip_repo: ITripRepository,
        user_repo: IUserRepository,
        group_repo: IUserGroupRepository,
    ) -> None:
        self._trips = trip_repo
        self._users = user_repo
        self._groups = group_repo

    async def fates(self, user: User) -> TripFates:
        fates = TripFates()
        for trip in await self._trips.owned_by(user.id):
            others = [m for m in trip.members if m.user_id != user.id]
            if any(m.role is TripRole.OWNER and m.accepted and m.user_id for m in others):
                continue
            heir = await self._heir(user, others)
            if heir is None:
                fates.deleted.append(trip)
            else:
                fates.handed_over.append((trip, heir))
        return fates

    async def _heir(self, leaving: User, members: list[TripMember]) -> User | None:
        editors = [m for m in members if m.accepted and m.role is not TripRole.VIEWER]
        for member in sorted(editors, key=lambda m: (m.created, m.id)):
            if member.user_id is not None:
                person = await self._users.get(member.user_id)
                if person is not None and person.is_active:
                    return person
        groups = await self._groups.get_many([m.group_id for m in editors if m.group_id])
        people = [
            person
            for user_id in {i for g in groups for i in g.member_ids if i != leaving.id}
            if (person := await self._users.get(user_id)) is not None
            and person.is_active
            and not person.is_service_account
        ]
        return min(people, key=lambda u: (u.created, u.id)) if people else None

    async def stage(self, user: User) -> None:
        """Applies the fates in the caller's transaction."""
        fates = await self.fates(user)
        for trip in fates.deleted:
            await self._trips.delete(trip)
        now = now_utc()
        for trip, heir in fates.handed_over:
            member = next((m for m in trip.members if m.user_id == heir.id), None)
            if member is None:
                member = TripMember(user_id=heir.id, role=TripRole.OWNER, created=now)
                trip.members.append(member)
            member.role = TripRole.OWNER
            member.accepted = True
            trip.changed = now
            await self._trips.save(trip)
