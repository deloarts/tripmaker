from datetime import date
from typing import Any
from typing import Literal

from pydantic import Field

from src.platform.adapters.inbound.api.schemas.base import RequestSchema
from src.platform.adapters.inbound.api.schemas.base import ResponseSchema


class AccountDeletionImpact(ResponseSchema):
    """What deleting an account touches, for the administrator's dialog. It
    counts only, since a trip is private to its members."""

    trips_handed_over: int
    trips_deleted: int
    # Deleted data stays in existing backups for this many days, a setting of
    # the backups, and is gone from them by `backups_clear_by`.
    backup_keep_days: int
    backups_clear_by: date


class HandedOverTrip(ResponseSchema):
    title: str
    new_owner_name: str


class SelfDeletionImpact(ResponseSchema):
    # Trips the user owns alone pass to an editor.
    trips_handed_over: list[HandedOverTrip]
    # The titles of the trips nobody else edits.
    trips_deleted: list[str]
    # Why the account cannot be deleted, or null: the system user, or the
    # only remaining administrator.
    refused_reason: Literal["system_user", "last_admin"] | None
    backup_keep_days: int
    backups_clear_by: date


class PasskeyConfirmation(RequestSchema):
    """An assertion over a challenge from `POST /api/v1/auth/login/passkey/options`."""

    challenge_token: str
    credential: dict[str, Any]


class SelfDeletionRequest(RequestSchema):
    """Confirms the deletion with the own e-mail address and either the
    password or a passkey assertion."""

    email: str = Field(max_length=254)
    password: str | None = Field(default=None, max_length=1024)
    passkey: PasskeyConfirmation | None = None
