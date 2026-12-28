from collections.abc import Collection
from datetime import datetime
from typing import Protocol

from src.trips.domain.entities.trip import Trip


class ITripRepository(Protocol):
    async def list_for(self, user_id: int, group_ids: Collection[int]) -> list[Trip]:
        """Every trip the person is a member of or invited to, newest first.
        For lists only: without geometry, documents, lists, photos and links."""
        ...

    async def complete_for(self, user_id: int, group_ids: Collection[int]) -> list[Trip]:
        """The same trips with everything in them. For reading only: the legs
        come without their geometry."""
        ...

    async def list_open(self, user_id: int, group_ids: Collection[int]) -> list[Trip]:
        """The trips of others that everybody signed in may see, newest first,
        without archived ones, drafts and those the person is invited to. For
        lists only, as `list_for`."""
        ...

    async def owned_by(self, user_id: int) -> list[Trip]:
        """The trips the person owns directly, complete and ready to save."""
        ...

    async def dated(self) -> list[Trip]:
        """Every planned trip that is not archived, for the reminders. For
        reading only, as `list_for`."""
        ...

    async def get_by_public_id(self, public_id: str) -> Trip | None: ...

    async def get_for_access(self, public_id: str) -> Trip | None:
        """The trip with nothing but its members, to decide who may open it."""
        ...

    async def get_by_share_token(self, token: str) -> Trip | None: ...

    async def save(self, trip: Trip) -> Trip:
        """Stores the whole trip under the next version. Raises a
        TripChangedError when somebody else saved it since it was loaded."""
        ...

    async def delete(self, trip: Trip) -> None: ...

    async def using_file(self, file_id: int) -> list[Trip]:
        """The trips that refer to the file, with their members and photos
        only, to decide who may read it."""
        ...

    async def files_in_use(self, file_ids: Collection[int]) -> set[int]: ...

    async def claim_reminder(self, trip_id: int, key: str, now: datetime) -> bool:
        """Notes the reminder as sent; False when it already was."""
        ...

    async def purge_reminders(self, before: datetime) -> int: ...
