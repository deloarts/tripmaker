"""Stored files of a trip: which ones a person may attach and who may read
them afterwards."""

from collections.abc import Collection
from collections.abc import Sequence

from src.platform.domain.entities.stored_file import StoredFile
from src.platform.domain.entities.user import User
from src.platform.domain.exceptions import StoredFileNotFoundError
from src.platform.ports.outbound.repositories.stored_file_repository import IStoredFileRepository
from src.trips.domain.entities.trip import Trip
from src.trips.domain.exceptions import InvalidTripError
from src.trips.domain.services.access import is_open
from src.trips.domain.services.access import role_of
from src.trips.ports.outbound.repositories.trip_repository import ITripRepository


class TripFileAccess:
    """Platform's rule hook: the members of a trip read its files. An
    invited person does not until they accept. Of a trip that is open to
    everybody signed in, the others read the cover and the photos, never a
    document."""

    def __init__(self, trip_repo: ITripRepository) -> None:
        self._trips = trip_repo

    async def may_read(self, actor: User, file: StoredFile) -> bool:
        trips = await self._trips.using_file(file.id)
        return any(role_of(t, actor) is not None or _shown_to_all(t, file) for t in trips)

    async def referenced(self, files: Sequence[StoredFile], *, history: bool) -> set[int]:
        return await self._trips.files_in_use([f.id for f in files])


def _shown_to_all(trip: Trip, file: StoredFile) -> bool:
    pictures = {trip.cover_file_id, *(p.file_id for p in trip.photos)}
    return is_open(trip) and file.id in pictures


async def attachable(
    files: IStoredFileRepository,
    actor: User,
    public_id: str,
    *,
    known: Collection[int],
    image: bool = False,
) -> int:
    """The id of a file the person uploaded themselves or that the trip holds
    already. Anybody else's file answers like an unknown one, so a trip never
    opens a file its editor could not read."""
    stored = await files.get_by_public_id(public_id)
    if stored is None or (stored.creator_id != actor.id and stored.id not in known):
        raise StoredFileNotFoundError("File not found.")
    if image and stored.thumbnail_hash is None:
        raise InvalidTripError("The file is not an image.")
    return stored.id
