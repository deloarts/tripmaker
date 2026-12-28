"""The nightly sweep of uploads that nothing refers to."""

from datetime import timedelta
from io import BytesIO
from uuid import UUID

import httpx
from PIL import Image
from sqlalchemy import func
from sqlalchemy import select
from sqlalchemy import update

from src.bootstrap.nightly_jobs import run_nightly_once
from src.platform.adapters.inbound.api import deps
from src.platform.adapters.inbound.api.deps import Platform
from src.platform.adapters.outbound.persistence.models.stored_file_models import (
    StoredFileContentModel,
)
from src.platform.adapters.outbound.persistence.models.stored_file_models import StoredFileModel
from src.platform.adapters.outbound.persistence.models.user_models import UserModel
from src.platform.adapters.outbound.persistence.repositories.stored_file_repository import (
    SqlAlchemyStoredFileRepository,
)
from src.platform.adapters.outbound.persistence.session import SessionLocal
from src.platform.application.use_cases.files.sweep_unused_files import UNUSED_FILE_GRACE
from src.platform.application.use_cases.files.sweep_unused_files import SweepResult
from src.platform.application.use_cases.files.sweep_unused_files import SweepUnusedFiles
from src.platform.domain.entities.stored_file import StoredFile
from src.shared_kernel.domain.services.clock import now_utc
from tests.integration.conftest import CSRF
from tests.integration.conftest import WEB
from tests.integration.trip_helpers import change
from tests.integration.trip_helpers import make_trip


def _png() -> bytes:
    out = BytesIO()
    Image.new("RGB", (64, 64), (200, 120, 40)).save(out, format="PNG")
    return out.getvalue()


async def _upload(client: httpx.AsyncClient) -> str:
    uploaded = await client.post(
        f"{WEB}/files", headers=CSRF, files={"file": ("photo.png", _png(), "image/png")}
    )
    assert uploaded.status_code == 201, uploaded.text
    return str(uploaded.json()["id"])


async def _age(*public_ids: str, older_than: timedelta = UNUSED_FILE_GRACE) -> None:
    async with SessionLocal() as db:
        await db.execute(
            update(StoredFileModel)
            .where(StoredFileModel.public_id.in_([UUID(p) for p in public_ids]))
            .values(created=now_utc() - older_than - timedelta(hours=1))
        )
        await db.commit()


async def _exists(public_id: str) -> bool:
    async with SessionLocal() as db:
        file_id = await db.scalar(
            select(StoredFileModel.id).where(StoredFileModel.public_id == UUID(public_id))
        )
        return file_id is not None


async def _sweep() -> SweepResult:
    async with SessionLocal() as db:
        return await deps.sweep_unused_files(Platform(db)).run()


async def test_the_nightly_job_deletes_an_old_unused_upload_and_keeps_a_fresh_one(
    planner: httpx.AsyncClient,
) -> None:
    old = await _upload(planner)
    fresh = await _upload(planner)
    await _age(old)
    async with SessionLocal() as db:
        old_id = await db.scalar(
            select(StoredFileModel.id).where(StoredFileModel.public_id == UUID(old))
        )

    await run_nightly_once(force=True)

    assert not await _exists(old)
    assert await _exists(fresh)
    assert (await planner.get(f"{WEB}/files/{old}/content")).status_code == 404
    assert (await planner.get(f"{WEB}/files/{fresh}/content")).status_code == 200
    async with SessionLocal() as db:
        left = await db.scalar(
            select(func.count())
            .select_from(StoredFileContentModel)
            .where(StoredFileContentModel.file_id == old_id)
        )
    assert left == 0


async def test_the_sweep_reports_count_and_bytes(planner: httpx.AsyncClient) -> None:
    first, second = await _upload(planner), await _upload(planner)
    await _age(first, second)
    async with SessionLocal() as db:
        rows = (
            await db.scalars(
                select(StoredFileModel).where(
                    StoredFileModel.public_id.in_([UUID(first), UUID(second)])
                )
            )
        ).all()
        expected = sum(r.size + (r.thumbnail_size or 0) for r in rows)

    result = await _sweep()

    assert result == SweepResult(removed=2, removed_bytes=expected, content_failures=0)
    assert await _sweep() == SweepResult(removed=0, removed_bytes=0, content_failures=0)


async def test_files_of_a_trip_stay_until_nothing_refers_to_them(
    planner: httpx.AsyncClient,
) -> None:
    cover, document, photo = [await _upload(planner) for _ in range(3)]
    trip = await make_trip(planner, cover_file_id=cover)
    item = {"kind": "stay", "title": "Hostel", "document_ids": [document]}
    trip = await change(planner, trip, "POST", "/items", item)
    trip = await change(planner, trip, "POST", "/photos", {"file_id": photo})
    await _age(cover, document, photo)
    assert (await _sweep()).removed == 0

    await change(planner, trip, "DELETE", f"/photos/{trip['photos'][0]['id']}")
    assert (await _sweep()).removed == 1
    assert not await _exists(photo)
    deleted = await planner.delete(f"{WEB}/trips/{trip['id']}", headers=CSRF)
    assert deleted.status_code == 204
    assert (await _sweep()).removed == 2


class _AttachingFiles(SqlAlchemyStoredFileRepository):
    """Makes the file an avatar from another session, as a request that
    commits between the sweep's first check and its lock would."""

    async def lock(self, file_id: int) -> StoredFile | None:
        async with SessionLocal() as other:
            await other.execute(
                update(UserModel)
                .where(UserModel.email == "anna@example.com")
                .values(avatar_file_id=file_id)
            )
            await other.commit()
        return await super().lock(file_id)


async def test_a_file_attached_after_the_first_check_stays(planner: httpx.AsyncClient) -> None:
    upload = await _upload(planner)
    await _age(upload)

    async with SessionLocal() as db:
        p = Platform(db)
        sweep = SweepUnusedFiles(
            file_repo=_AttachingFiles(db), access=deps.file_access(p), uow=p.uow
        )
        result = await sweep.run()

    assert result.removed == 0
    assert await _exists(upload)
    me = (await planner.get(f"{WEB}/users/me")).json()
    assert me["avatar_id"] == upload
