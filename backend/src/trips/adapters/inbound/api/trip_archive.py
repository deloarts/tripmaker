"""
Writes and reads `.tri` files: a zip archive with the trip file as
`trip.json` and, under `files/`, the cover, the photos and the documents it
names. Both sides work on a file on disk, so a trip with hundreds of photos
never sits in memory whole.
"""

import zipfile
import zlib
from collections.abc import AsyncIterator
from collections.abc import Awaitable
from collections.abc import Callable
from collections.abc import Collection
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import datetime
from tempfile import SpooledTemporaryFile
from typing import IO

from src.platform.const import MAX_IMAGE_UPLOAD_BYTES
from src.platform.domain.entities.stored_file import StoredFile
from src.platform.domain.exceptions import FileTooLargeError
from src.trips.adapters.inbound.api.trip_file import read_trip_file
from src.trips.adapters.inbound.api.trip_file import write_trip_file
from src.trips.application.dto.trip_commands import ImportTripCommand
from src.trips.domain.entities.trip import Trip
from src.trips.domain.exceptions import InvalidTripFileError

MEDIA_TYPE = "application/vnd.tripmaker.trip+zip"
MANIFEST = "trip.json"
# The largest trip file without its pictures and documents.
MAX_MANIFEST_BYTES = 10 * 1024 * 1024
# The files of an archive together. The import takes what the export writes.
MAX_FILES_BYTES = 500 * 1024 * 1024
MAX_ARCHIVE_BYTES = MAX_FILES_BYTES + 2 * MAX_MANIFEST_BYTES
MAX_ENTRIES = 25_000
_IN_MEMORY = 1024 * 1024
_CHUNK = 256 * 1024

type OpenContent = Callable[[StoredFile], Awaitable[AsyncIterator[bytes] | None]]


async def write_trip_archive(
    trip: Trip, files: Collection[StoredFile], open_content: OpenContent, *, now: datetime
) -> IO[bytes]:
    if sum(f.size for f in files) > MAX_FILES_BYTES:
        raise FileTooLargeError("The photos and documents of the trip are too large to export.")
    # The caller reads it to its end and closes it.
    target = SpooledTemporaryFile(max_size=_IN_MEMORY)  # noqa: SIM115
    try:
        written: list[StoredFile] = []
        # Pictures and PDFs are compressed already.
        with zipfile.ZipFile(target, "w", zipfile.ZIP_STORED) as archive:
            for file in files:
                chunks = await open_content(file)
                # A file the storage lost does not keep the trip from leaving.
                if chunks is None:
                    continue
                with archive.open(archive_path(file), "w") as entry:
                    async for chunk in chunks:
                        entry.write(chunk)
                written.append(file)
            archive.writestr(
                MANIFEST,
                write_trip_file(trip, now=now, files={f.id: (archive_path(f), f) for f in written}),
                zipfile.ZIP_DEFLATED,
            )
        target.seek(0)
    except BaseException:
        target.close()
        raise
    return target


def archive_path(file: StoredFile) -> str:
    ending = "pdf" if file.content_type == "application/pdf" else "webp"
    return f"files/{file.public_id}.{ending}"


def in_chunks(source: IO[bytes]) -> Iterator[bytes]:
    try:
        while chunk := source.read(_CHUNK):
            yield chunk
    finally:
        source.close()


def is_archive(source: IO[bytes]) -> bool:
    start = source.read(4)
    source.seek(0)
    return start == b"PK\x03\x04"


@contextmanager
def _reading() -> Iterator[None]:
    """zipfile reports a broken, encrypted or unusual archive in many ways."""
    try:
        yield
    except (
        zipfile.BadZipFile,
        zlib.error,
        KeyError,
        EOFError,
        RuntimeError,
        ValueError,
        OSError,
    ) as exc:
        raise InvalidTripFileError("The file is damaged or no trip file.") from exc


class TripArchiveReader:
    """The trip of a `.tri` file and the content of the files it names."""

    def __init__(self, source: IO[bytes]) -> None:
        with _reading():
            self._archive = zipfile.ZipFile(source)
        if len(self._archive.infolist()) > MAX_ENTRIES:
            raise InvalidTripFileError("The file holds too many entries.")

    def command(self) -> ImportTripCommand:
        return read_trip_file(self._read(MANIFEST, MAX_MANIFEST_BYTES))

    def content(self, path: str) -> bytes:
        return self._read(path, MAX_IMAGE_UPLOAD_BYTES)

    def _read(self, path: str, limit: int) -> bytes:
        """At most `limit` bytes, however much the entry claims or unpacks to."""
        with _reading(), self._archive.open(path) as entry:
            data = entry.read(limit + 1)
        if len(data) > limit:
            raise InvalidTripFileError("A part of the file is too large.")
        return data
