"""
The trip file: one trip as JSON, to keep as a backup or to pass on to
another person or instance. It holds no ids, members or public links. Inside
a `.tri` file it also names the cover, the photos and the documents by their
place in the archive; a trip file on its own leaves them out. A change that
older files would not pass needs a new version and a reader for the old one.
"""

from datetime import date
from datetime import datetime
from typing import Annotated
from typing import Literal

from pydantic import Field

from src.platform.adapters.inbound.api.schemas.base import RequestSchema
from src.trips.adapters.inbound.api.schemas.trip_schema import ItemFields
from src.trips.adapters.inbound.api.schemas.trip_schema import LegRequest
from src.trips.adapters.inbound.api.schemas.trip_schema import StopRequest
from src.trips.adapters.inbound.api.schemas.trip_schema import TripFields
from src.trips.domain.value_objects.enums import LegSource
from src.trips.domain.value_objects.enums import ListKind

MAX_INTEGER = 2**31 - 1
# All routed lines of a file together, which keeps it well below the largest
# file an import takes.
MAX_LINE_POINTS = 200_000

Longitude = Annotated[float, Field(ge=-180, le=180)]
Latitude = Annotated[float, Field(ge=-90, le=90)]


# A key of `files`, which is the entry of the archive.
FilePath = Annotated[str, Field(max_length=200)]


class FileContent(RequestSchema):
    name: str = Field(max_length=255)
    content_type: str = Field(max_length=100)


class FilePhoto(RequestSchema):
    file: FilePath
    day: date | None = None
    caption: str = Field(default="", max_length=500)


class FileLeg(LegRequest):
    source: LegSource = LegSource.STRAIGHT
    # The service that computed a routed leg, for its credit.
    provider: str = Field(default="", max_length=32)
    # Computed values may exceed what a person may type.
    distance_m: int | None = Field(default=None, ge=0, le=MAX_INTEGER)
    duration_s: int | None = Field(default=None, ge=0, le=MAX_INTEGER)
    # Only for a routed leg; the other lines follow from the places.
    geometry: list[tuple[Longitude, Latitude]] = Field(
        default_factory=list, max_length=MAX_LINE_POINTS
    )


class FileItem(ItemFields):
    # The position of its stop in the file, counted from 0.
    stop: int | None = Field(default=None, ge=0)
    # Its places on the days it starts and ends, once somebody ordered them.
    day_position: int | None = Field(default=None, ge=0, le=MAX_INTEGER)
    end_day_position: int | None = Field(default=None, ge=0, le=MAX_INTEGER)
    documents: list[FilePath] = Field(default_factory=list, max_length=20)


class FileEntry(RequestSchema):
    text: str = Field(max_length=500)
    done: bool = False


class FileList(RequestSchema):
    title: str = Field(min_length=1, max_length=200)
    kind: ListKind = ListKind.TODO
    entries: list[FileEntry] = Field(default_factory=list)


class TripFile(RequestSchema):
    format: Literal["trip"]
    version: Literal[1]
    exported_at: datetime | None = None
    trip: TripFields
    stops: list[StopRequest] = Field(default_factory=list)
    # The way from the first stop to the second, then from the second to the
    # third, and so on.
    legs: list[FileLeg] = Field(default_factory=list)
    items: list[FileItem] = Field(default_factory=list)
    lists: list[FileList] = Field(default_factory=list)
    cover: FilePath | None = None
    photos: list[FilePhoto] = Field(default_factory=list)
    files: dict[FilePath, FileContent] = Field(default_factory=dict)
