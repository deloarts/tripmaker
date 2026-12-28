"""The map types of a fresh install, all free and without a key. They are
created once, while the table is empty, and are ordinary records afterwards:
an administrator may change or delete them."""

from src.platform.adapters.outbound.persistence.session import SessionLocal
from src.platform.adapters.outbound.persistence.unit_of_work import SqlAlchemyUnitOfWork
from src.platform.infrastructure.logging.logger import log
from src.trips.adapters.outbound.persistence.repositories.map_repository import (
    SqlAlchemyMapSourceRepository,
)
from src.trips.domain.entities.map_source import MapSource
from src.trips.domain.value_objects.enums import MapSourceKind

_STYLES = "https://tiles.openfreemap.org/styles"


def default_map_sources() -> list[MapSource]:
    return [
        MapSource(
            name="Streets",
            kind=MapSourceKind.STYLE,
            url=f"{_STYLES}/liberty",
            url_dark=f"{_STYLES}/dark",
            allows_offline=True,
        ),
        MapSource(
            name="Bright", kind=MapSourceKind.STYLE, url=f"{_STYLES}/bright", allows_offline=True
        ),
        MapSource(
            name="Light", kind=MapSourceKind.STYLE, url=f"{_STYLES}/positron", allows_offline=True
        ),
        MapSource(
            name="OpenStreetMap",
            kind=MapSourceKind.RASTER,
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png",
            attribution=(
                '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            ),
            max_zoom=19,
            # Its usage policy forbids downloading tiles for offline use.
            allows_offline=False,
        ),
    ]


async def ensure_map_sources() -> int:
    """Returns how many map types it created."""
    async with SessionLocal() as db:
        sources = SqlAlchemyMapSourceRepository(db)
        if await sources.list_all():
            return 0
        defaults = default_map_sources()
        for position, source in enumerate(defaults):
            source.sort_order = position
            await sources.save(source)
        await SqlAlchemyUnitOfWork(db).commit()
    log.info("Created %d map types.", len(defaults))
    return len(defaults)
