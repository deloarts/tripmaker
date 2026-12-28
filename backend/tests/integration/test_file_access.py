"""Who may read, delete and publish a stored file."""

from io import BytesIO

import httpx
import pytest
from PIL import Image

from tests.integration.conftest import CSRF
from tests.integration.conftest import WEB
from tests.integration.conftest import MakeUser
from tests.integration.conftest import login
from tests.integration.trip_helpers import make_trip


def _png() -> bytes:
    out = BytesIO()
    Image.new("RGB", (64, 64), (90, 160, 60)).save(out, format="PNG")
    return out.getvalue()


async def _upload(client: httpx.AsyncClient) -> str:
    uploaded = await client.post(
        f"{WEB}/files", headers=CSRF, files={"file": ("photo.png", _png(), "image/png")}
    )
    assert uploaded.status_code == 201, uploaded.text
    return str(uploaded.json()["id"])


async def _avatar(client: httpx.AsyncClient) -> str:
    saved = await client.put(
        f"{WEB}/users/me/avatar", headers=CSRF, files={"file": ("me.png", _png(), "image/png")}
    )
    assert saved.status_code == 200, saved.text
    return str(saved.json()["avatar_id"])


async def _content(client: httpx.AsyncClient, file_id: str) -> int:
    return (await client.get(f"{WEB}/files/{file_id}/content")).status_code


@pytest.fixture
async def stranger(make_user: MakeUser, visitor: httpx.AsyncClient) -> httpx.AsyncClient:
    """A third browser, signed in as a member who shares nothing with the
    planner."""
    await make_user("stranger", permissions=["write:trips"])
    await login(visitor, "stranger@example.com", "user-password-1")
    return visitor


async def test_an_upload_is_private_to_its_uploader(
    planner: httpx.AsyncClient, stranger: httpx.AsyncClient
) -> None:
    file_id = await _upload(planner)
    assert await _content(planner, file_id) == 200
    assert await _content(stranger, file_id) == 404
    assert (await stranger.get(f"{WEB}/files/{file_id}")).status_code == 404


async def test_only_the_uploader_deletes_a_file_and_only_while_unused(
    planner: httpx.AsyncClient, stranger: httpx.AsyncClient
) -> None:
    unused = await _upload(planner)
    assert (await stranger.delete(f"{WEB}/files/{unused}", headers=CSRF)).status_code == 404
    assert (await planner.delete(f"{WEB}/files/{unused}", headers=CSRF)).status_code == 204

    cover = await _upload(planner)
    await make_trip(planner, cover_file_id=cover)
    in_use = await planner.delete(f"{WEB}/files/{cover}", headers=CSRF)
    assert in_use.status_code == 409
    assert in_use.json()["code"] == "FileInUseError"
    # Somebody outside the trip does not even learn that the file exists.
    assert (await stranger.delete(f"{WEB}/files/{cover}", headers=CSRF)).status_code == 404

    avatar = await _avatar(planner)
    assert (await planner.delete(f"{WEB}/files/{avatar}", headers=CSRF)).status_code == 409


async def test_branding_cannot_publish_a_private_image(
    admin: httpx.AsyncClient, planner: httpx.AsyncClient
) -> None:
    private = await _upload(planner)
    general = (await admin.get(f"{WEB}/settings/general")).json()
    refused = await admin.put(
        f"{WEB}/settings/general",
        headers=CSRF,
        json=general | {"login_background_file_id": private},
    )
    assert refused.status_code == 422, refused.text

    own = await _upload(admin)
    saved = await admin.put(
        f"{WEB}/settings/general", headers=CSRF, json=general | {"login_background_file_id": own}
    )
    assert saved.status_code == 200, saved.text
