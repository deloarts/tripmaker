from datetime import date
from datetime import datetime
from typing import Any

from sqlalchemy import delete
from sqlalchemy import select
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.platform.adapters.outbound.persistence.repositories._common import affected_rows
from src.platform.adapters.outbound.persistence.repositories._common import copy_entity_to_row
from src.platform.adapters.outbound.persistence.repositories._common import parse_public_id
from src.trips.adapters.outbound.persistence.models.map_models import MapAnswerModel
from src.trips.adapters.outbound.persistence.models.map_models import MapSourceModel
from src.trips.adapters.outbound.persistence.models.map_models import MapUsageModel
from src.trips.domain.entities.map_source import MapSource
from src.trips.domain.value_objects.enums import MapSourceKind
from src.trips.domain.value_objects.enums import MapSourceRole


def _entity(row: MapSourceModel) -> MapSource:
    return MapSource(
        id=row.id,
        public_id=row.public_id,
        name=row.name,
        kind=MapSourceKind(row.kind),
        role=MapSourceRole(row.role),
        url=row.url,
        url_dark=row.url_dark,
        attribution=row.attribution,
        max_zoom=row.max_zoom,
        tile_size=row.tile_size,
        api_key=row.api_key,
        allows_offline=row.allows_offline,
        enabled=row.enabled,
        sort_order=row.sort_order,
    )


class SqlAlchemyMapSourceRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._db = session

    async def list_all(self) -> list[MapSource]:
        rows = await self._db.scalars(
            select(MapSourceModel).order_by(MapSourceModel.sort_order, MapSourceModel.id)
        )
        return [_entity(r) for r in rows.all()]

    async def get_by_public_id(self, public_id: str) -> MapSource | None:
        uid = parse_public_id(public_id)
        if uid is None:
            return None
        row = await self._db.scalar(select(MapSourceModel).where(MapSourceModel.public_id == uid))
        return _entity(row) if row is not None else None

    async def save(self, source: MapSource) -> MapSource:
        row = await self._db.get(MapSourceModel, source.id) if source.id else None
        if row is None:
            row = MapSourceModel(public_id=source.public_id)
            self._db.add(row)
        copy_entity_to_row(source, row, skip=frozenset({"kind", "role"}))
        row.kind = source.kind.value
        row.role = source.role.value
        await self._db.flush()
        return _entity(row)

    async def delete(self, source: MapSource) -> None:
        await self._db.execute(delete(MapSourceModel).where(MapSourceModel.id == source.id))


class SqlAlchemyMapAnswerCache:
    def __init__(self, session: AsyncSession) -> None:
        self._db = session

    async def get(self, key: str, now: datetime) -> Any | None:
        return await self._db.scalar(
            select(MapAnswerModel.answer).where(
                MapAnswerModel.key == key, MapAnswerModel.expires_at > now
            )
        )

    async def put(self, key: str, answer: Any, expires_at: datetime) -> None:
        try:
            async with self._db.begin_nested():
                await self._db.merge(MapAnswerModel(key=key, answer=answer, expires_at=expires_at))
        except IntegrityError:
            # The same question was answered at the same moment.
            return

    async def purge(self, before: datetime) -> int:
        result = await self._db.execute(
            delete(MapAnswerModel).where(MapAnswerModel.expires_at <= before)
        )
        return affected_rows(result)


class SqlAlchemyMapUsage:
    def __init__(self, session: AsyncSession) -> None:
        self._db = session

    async def add(self, day: date, service: str) -> None:
        if await self._count_up(day, service):
            return
        try:
            async with self._db.begin_nested():
                self._db.add(MapUsageModel(day=day, service=service, requests=1))
        except IntegrityError:
            # Another request was the first of the day a moment ago.
            await self._count_up(day, service)

    async def _count_up(self, day: date, service: str) -> bool:
        result = await self._db.execute(
            update(MapUsageModel)
            .where(MapUsageModel.day == day, MapUsageModel.service == service)
            .values(requests=MapUsageModel.requests + 1)
        )
        return bool(affected_rows(result))

    async def of_day(self, day: date) -> dict[str, int]:
        rows = await self._db.execute(
            select(MapUsageModel.service, MapUsageModel.requests).where(MapUsageModel.day == day)
        )
        return {service: requests for service, requests in rows.all()}

    async def purge(self, before: date) -> int:
        result = await self._db.execute(delete(MapUsageModel).where(MapUsageModel.day < before))
        return affected_rows(result)
