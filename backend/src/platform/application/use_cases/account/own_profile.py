"""The signed-in user's own profile, preferences and password."""

from dataclasses import dataclass

from src.platform.application.dto.context import RequestContext
from src.platform.application.services.password_confirmation import PasswordConfirmation
from src.platform.application.services.security_audit import SecurityAudit
from src.platform.application.use_cases.oauth.grants import ManageOwnOAuthGrants
from src.platform.domain.entities.user import User
from src.platform.domain.exceptions import DuplicateUserError
from src.platform.domain.services.password_rules import assert_password_acceptable
from src.platform.domain.value_objects.language import Language
from src.platform.domain.value_objects.security_event_type import SecurityEventType
from src.platform.domain.value_objects.theme import ThemePreset
from src.platform.domain.value_objects.theme import ThemePrimary
from src.platform.domain.value_objects.theme import ThemeSurface
from src.platform.ports.outbound.password_hasher import IPasswordHasher
from src.platform.ports.outbound.repositories.settings_repository import ISettingsRepository
from src.platform.ports.outbound.repositories.trusted_device_repository import (
    ITrustedDeviceRepository,
)
from src.platform.ports.outbound.repositories.user_repository import IUserRepository
from src.platform.ports.outbound.repositories.user_session_repository import IUserSessionRepository
from src.platform.ports.outbound.unit_of_work import IUnitOfWork
from src.shared_kernel.domain.services.clock import now_utc


@dataclass(frozen=True)
class UpdateOwnProfileCommand:
    """Every field is optional; None leaves it as it is."""

    full_name: str | None = None
    # An empty string clears the nickname.
    nickname: str | None = None
    show_nickname: bool | None = None
    email: str | None = None
    language: Language | None = None
    theme_preset: ThemePreset | None = None
    theme_surface: ThemeSurface | None = None
    theme_primary: ThemePrimary | None = None
    theme_dark_mode: bool | None = None
    map_source_id: str | None = None
    reminders_by_mail: bool | None = None


class UpdateOwnProfile:
    def __init__(self, *, user_repo: IUserRepository, uow: IUnitOfWork) -> None:
        self._users = user_repo
        self._uow = uow

    async def execute(self, user: User, cmd: UpdateOwnProfileCommand) -> User:
        if cmd.email is not None and cmd.email.strip().lower() != user.email.lower():
            if await self._users.email_taken(cmd.email, exclude_id=user.id):
                raise DuplicateUserError("This e-mail address is already in use.")
            user.email = cmd.email.strip()
        if cmd.full_name is not None:
            user.full_name = cmd.full_name.strip()
        if cmd.nickname is not None:
            user.nickname = cmd.nickname.strip() or None
        for name in (
            "language",
            "theme_preset",
            "theme_surface",
            "theme_primary",
            "theme_dark_mode",
            "map_source_id",
            "reminders_by_mail",
            "show_nickname",
        ):
            value = getattr(cmd, name)
            if value is not None:
                setattr(user, name, value)
        saved = await self._users.save(user)
        await self._uow.commit()
        return saved


class ChangeOwnPassword:
    """Needs the current password. Every other session of the user ends,
    every trusted device is forgotten and every connected OAuth app is
    revoked, so a password change also throws out whoever might have the old
    one or approved an app with a stolen session. The token version stays, so
    the current session lives on."""

    def __init__(
        self,
        *,
        user_repo: IUserRepository,
        session_repo: IUserSessionRepository,
        trusted_device_repo: ITrustedDeviceRepository,
        settings_repo: ISettingsRepository,
        confirmation: PasswordConfirmation,
        hasher: IPasswordHasher,
        audit: SecurityAudit,
        uow: IUnitOfWork,
        oauth_grants: ManageOwnOAuthGrants | None = None,
    ) -> None:
        self._users = user_repo
        self._sessions = session_repo
        self._devices = trusted_device_repo
        self._confirmation = confirmation
        self._settings = settings_repo
        self._hasher = hasher
        self._audit = audit
        self._uow = uow
        self._oauth_grants = oauth_grants

    async def execute(
        self,
        user: User,
        *,
        current_password: str,
        new_password: str,
        current_session_id: str | None,
        context: RequestContext,
    ) -> None:
        await self._confirmation.check(user, current_password, context)
        security = await self._settings.get_security()
        assert_password_acceptable(new_password, security.min_password_length, email=user.email)
        user.hashed_password = await self._hasher.hash(new_password)
        await self._users.save(user)
        now = now_utc()
        await self._sessions.revoke_all(user.id, now, except_public_id=current_session_id)
        await self._devices.revoke_all(user.id, now)
        if self._oauth_grants is not None:
            await self._oauth_grants.revoke_all(user, reason="password_changed", context=context)
        await self._audit.record(
            SecurityEventType.PASSWORD_CHANGED, actor=user, target=user, context=context
        )
        await self._uow.commit()
