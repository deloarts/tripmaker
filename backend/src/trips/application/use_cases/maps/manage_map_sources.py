"""The map types people can switch between."""

from dataclasses import dataclass

from src.platform.application.dto.context import RequestContext
from src.platform.application.services.security_audit import SecurityAudit
from src.platform.domain.entities.user import User
from src.platform.domain.value_objects.security_event_type import SecurityEventType
from src.platform.ports.outbound.unit_of_work import IUnitOfWork
from src.trips.domain.entities.map_source import MapSource
from src.trips.domain.exceptions import InvalidMapSourceError
from src.trips.domain.exceptions import LastBaseMapError
from src.trips.domain.exceptions import MapSourceNotFoundError
from src.trips.domain.value_objects.enums import MapSourceKind
from src.trips.domain.value_objects.enums import MapSourceRole
from src.trips.ports.outbound.repositories.map_repository import IMapSourceRepository


@dataclass(frozen=True)
class MapSourceCommand:
    name: str
    kind: MapSourceKind
    url: str
    role: MapSourceRole = MapSourceRole.BASE
    url_dark: str = ""
    attribution: str = ""
    max_zoom: int = 19
    tile_size: int = 256
    api_key: str = ""
    allows_offline: bool = False
    enabled: bool = True


# What the address of each kind has to contain.
_PLACEHOLDERS: dict[MapSourceKind, tuple[str, ...]] = {
    MapSourceKind.STYLE: (),
    MapSourceKind.RASTER: ("{z}", "{x}", "{y}"),
    MapSourceKind.WMS: ("{bbox-epsg-3857}",),
    MapSourceKind.PMTILES: (),
}


def _check(cmd: MapSourceCommand) -> None:
    if not cmd.name.strip():
        raise InvalidMapSourceError("The map type needs a name.")
    for url in filter(None, (cmd.url.strip(), cmd.url_dark.strip())):
        # The page is served over HTTPS, so the browser would block HTTP.
        if not url.startswith("https://"):
            raise InvalidMapSourceError("The address must start with https://.")
        missing = [p for p in _PLACEHOLDERS[cmd.kind] if p not in url]
        if missing:
            raise InvalidMapSourceError(f"The address lacks {', '.join(missing)}.")
        if "{key}" in url and not cmd.api_key.strip():
            raise InvalidMapSourceError("The address asks for a key, but none is given.")
    if not cmd.url.strip():
        raise InvalidMapSourceError("The map type needs an address.")
    if cmd.kind is not MapSourceKind.STYLE and not cmd.attribution.strip():
        raise InvalidMapSourceError("This kind of map needs an attribution.")
    if cmd.kind is MapSourceKind.STYLE and cmd.role is MapSourceRole.OVERLAY:
        raise InvalidMapSourceError("A style is always a base map.")


class ManageMapSources:
    def __init__(
        self, *, source_repo: IMapSourceRepository, audit: SecurityAudit, uow: IUnitOfWork
    ) -> None:
        self._sources = source_repo
        self._audit = audit
        self._uow = uow

    async def list_all(self) -> list[MapSource]:
        return await self._sources.list_all()

    async def list_enabled(self) -> list[MapSource]:
        return [s for s in await self._sources.list_all() if s.enabled]

    async def _get(self, public_id: str) -> MapSource:
        source = await self._sources.get_by_public_id(public_id)
        if source is None:
            raise MapSourceNotFoundError("Map type not found.")
        return source

    async def _record(
        self, actor: User, action: str, context: RequestContext, name: str | None = None
    ) -> None:
        """Every browser loads what a map type names, so the log says who
        changed one. The address stays out, since it may hold a key."""
        detail: dict[str, object] = {"section": "map_sources", "action": action}
        if name is not None:
            detail["map_source"] = name
        await self._audit.record(
            SecurityEventType.SETTINGS_CHANGED, actor=actor, context=context, detail=detail
        )

    @staticmethod
    def _fill(source: MapSource, cmd: MapSourceCommand) -> None:
        source.name = cmd.name.strip()
        source.kind = cmd.kind
        source.role = cmd.role
        source.url = cmd.url.strip()
        source.url_dark = cmd.url_dark.strip()
        source.attribution = cmd.attribution.strip()
        source.max_zoom = cmd.max_zoom
        source.tile_size = cmd.tile_size
        source.api_key = cmd.api_key.strip()
        source.allows_offline = cmd.allows_offline
        source.enabled = cmd.enabled

    async def create(
        self, actor: User, cmd: MapSourceCommand, *, context: RequestContext
    ) -> MapSource:
        _check(cmd)
        known = await self._sources.list_all()
        source = MapSource(name="", kind=cmd.kind, url="")
        self._fill(source, cmd)
        source.sort_order = max((s.sort_order for s in known), default=-1) + 1
        saved = await self._sources.save(source)
        await self._record(actor, "created", context, saved.name)
        await self._uow.commit()
        return saved

    async def update(
        self, actor: User, public_id: str, cmd: MapSourceCommand, *, context: RequestContext
    ) -> MapSource:
        _check(cmd)
        source = await self._get(public_id)
        self._fill(source, cmd)
        saved = await self._sources.save(source)
        await self._assert_base_map()
        await self._record(actor, "updated", context, saved.name)
        await self._uow.commit()
        return saved

    async def delete(self, actor: User, public_id: str, *, context: RequestContext) -> None:
        source = await self._get(public_id)
        await self._sources.delete(source)
        await self._assert_base_map()
        await self._record(actor, "deleted", context, source.name)
        await self._uow.commit()

    async def reorder(
        self, actor: User, public_ids: list[str], *, context: RequestContext
    ) -> list[MapSource]:
        """The first enabled base map is the default of everybody who has not
        chosen one."""
        known = {str(s.public_id): s for s in await self._sources.list_all()}
        if sorted(public_ids) != sorted(known):
            raise InvalidMapSourceError("The new order must name every map type exactly once.")
        for position, public_id in enumerate(public_ids):
            known[public_id].sort_order = position
            await self._sources.save(known[public_id])
        await self._record(actor, "reordered", context)
        await self._uow.commit()
        return await self._sources.list_all()

    async def _assert_base_map(self) -> None:
        sources = await self._sources.list_all()
        if not any(s.enabled and s.role is MapSourceRole.BASE for s in sources):
            await self._uow.rollback()
            raise LastBaseMapError("At least one base map must stay enabled.")
