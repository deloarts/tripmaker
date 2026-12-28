"""
A user deleting their own account. Platform's account deletion refuses
self-deletion, so this use case works over Platform's ports directly and
does everything in one transaction. Trips follow the rules of
DeleteAccountData. Credentials, sessions, devices, tokens, API keys with
their service accounts and memberships go with the user row, and every
security event involving the user is removed. One anonymous `user_deleted`
event remains, without actor, address or detail that could name the person.

The user proves it is them with the password or a passkey assertion and
types their e-mail address. The system user and the last remaining
administrator cannot delete themselves.
"""

from dataclasses import dataclass
from datetime import date
from typing import Any
from typing import Literal

from src.platform.application.dto.context import RequestContext
from src.platform.application.services.password_confirmation import PasswordConfirmation
from src.platform.application.services.webhook_publisher import WebhookPublisher
from src.platform.application.use_cases.account.avatar import delete_avatar_of
from src.platform.domain.entities.security_event import SecurityEvent
from src.platform.domain.entities.user import User
from src.platform.domain.exceptions import PasswordConfirmationError
from src.platform.domain.exceptions import SystemUserProtectedError
from src.platform.domain.value_objects import token_scope
from src.platform.domain.value_objects.permission import Permission
from src.platform.domain.value_objects.security_event_type import SecurityEventOutcome
from src.platform.domain.value_objects.security_event_type import SecurityEventType
from src.platform.domain.value_objects.webhook_event import USER_DELETED
from src.platform.ports.outbound.instance_facts import IInstanceFacts
from src.platform.ports.outbound.passkey_verifier import IPasskeyVerifier
from src.platform.ports.outbound.replay_guard import IReplayGuard
from src.platform.ports.outbound.repositories.api_key_repository import IApiKeyRepository
from src.platform.ports.outbound.repositories.passkey_repository import IPasskeyRepository
from src.platform.ports.outbound.repositories.security_event_repository import (
    ISecurityEventRepository,
)
from src.platform.ports.outbound.repositories.stored_file_repository import IStoredFileRepository
from src.platform.ports.outbound.repositories.user_repository import IUserRepository
from src.platform.ports.outbound.token_service import ITokenService
from src.platform.ports.outbound.unit_of_work import IUnitOfWork
from src.shared_kernel.domain.services.clock import now_utc
from src.trips.application.use_cases.accounts.delete_account import DeleteAccountData
from src.trips.domain.exceptions import LastAdministratorError
from src.trips.domain.exceptions import SelfDeletionConfirmationError

RefusedReason = Literal["system_user", "last_admin"]

# Platform's passkey login keeps a challenge this long; the same prompt
# serves the re-authentication.
CHALLENGE_TTL_SECONDS = 600


@dataclass(frozen=True)
class SelfDeletionCommand:
    email: str
    password: str | None = None
    passkey_challenge_token: str | None = None
    passkey_credential: dict[str, Any] | None = None


@dataclass(frozen=True)
class SelfDeletionImpact:
    trips_handed_over: list[tuple[str, str]]
    trips_deleted: list[str]
    refused_reason: RefusedReason | None
    backup_keep_days: int
    backups_clear_by: date


class DeleteOwnAccount:
    def __init__(
        self,
        *,
        user_repo: IUserRepository,
        key_repo: IApiKeyRepository,
        passkey_repo: IPasskeyRepository,
        file_repo: IStoredFileRepository,
        security_events: ISecurityEventRepository,
        account: DeleteAccountData,
        facts: IInstanceFacts,
        confirmation: PasswordConfirmation,
        tokens: ITokenService,
        verifier: IPasskeyVerifier,
        replay: IReplayGuard,
        webhooks: WebhookPublisher,
        uow: IUnitOfWork,
    ) -> None:
        self._users = user_repo
        self._keys = key_repo
        self._passkeys = passkey_repo
        self._files = file_repo
        self._security_events = security_events
        self._account = account
        self._facts = facts
        self._confirmation = confirmation
        self._tokens = tokens
        self._verifier = verifier
        self._replay = replay
        self._webhooks = webhooks
        self._uow = uow

    async def _refused_reason(self, user: User) -> RefusedReason | None:
        if user.is_systemuser:
            return "system_user"
        if not user.has_permission(Permission.WRITE_USERS):
            return None
        others = [
            u
            for u in await self._users.list_all()
            if u.id != user.id and u.is_active and u.has_permission(Permission.WRITE_USERS)
        ]
        return None if others else "last_admin"

    async def impact(self, user: User) -> SelfDeletionImpact:
        fates = await self._account.fates(user)
        retention = await self._facts.backup_retention()
        return SelfDeletionImpact(
            trips_handed_over=[(t.title, heir.display_name) for t, heir in fates.handed_over],
            trips_deleted=[t.title for t in fates.deleted],
            refused_reason=await self._refused_reason(user),
            backup_keep_days=retention.keep_days,
            backups_clear_by=retention.gone_by,
        )

    async def _confirm(self, user: User, cmd: SelfDeletionCommand, context: RequestContext) -> None:
        if cmd.email.strip().lower() != user.email.strip().lower():
            raise SelfDeletionConfirmationError("Type your e-mail address to confirm.")
        if cmd.password is not None:
            await self._confirmation.check(user, cmd.password, context)
            return
        if cmd.passkey_challenge_token and cmd.passkey_credential is not None:
            await self._confirm_passkey(user, cmd.passkey_challenge_token, cmd.passkey_credential)
            return
        raise SelfDeletionConfirmationError("Confirm with your password or a passkey.")

    async def _confirm_passkey(
        self, user: User, challenge_token: str, credential: dict[str, Any]
    ) -> None:
        rejected = PasswordConfirmationError("The passkey did not confirm this account.")
        claims = self._tokens.read(challenge_token)
        if claims is None or claims.scope != token_scope.PASSKEY_LOGIN or not claims.chl:
            raise rejected
        if not await self._replay.consume_once(f"passkey:{claims.chl}", CHALLENGE_TTL_SECONDS):
            raise rejected
        credential_id = self._verifier.credential_id_of(credential)
        passkey = (
            await self._passkeys.get_by_credential_id(credential_id) if credential_id else None
        )
        if passkey is None or passkey.user_id != user.id:
            raise rejected
        try:
            self._verifier.verify_authentication(
                credential=credential,
                challenge=claims.chl,
                public_key=passkey.public_key,
                sign_count=passkey.sign_count,
            )
        except Exception as exc:
            raise rejected from exc

    async def execute(
        self, user: User, cmd: SelfDeletionCommand, *, context: RequestContext
    ) -> None:
        reason = await self._refused_reason(user)
        if reason == "system_user":
            raise SystemUserProtectedError("The system user cannot delete itself.")
        if reason == "last_admin":
            raise LastAdministratorError(
                "You are the only administrator; give someone else the right to manage users first."
            )
        await self._confirm(user, cmd, context)
        now = now_utc()
        await self._account.stage(user)
        for key in await self._keys.list_all():
            if key.creator_id == user.id:
                service = await self._users.get(key.service_user_id)
                if service is not None:
                    await self._security_events.delete_involving(service.id)
                    await self._users.delete(service)
        await self._security_events.delete_involving(user.id)
        await delete_avatar_of(self._files, user)
        await self._users.delete(user)
        await self._security_events.add(
            SecurityEvent(
                event_type=SecurityEventType.USER_DELETED,
                outcome=SecurityEventOutcome.SUCCESS,
                created=now,
                detail={"self_deletion": True},
            )
        )
        await self._webhooks.publish(USER_DELETED.key, {})
        await self._uow.commit()
