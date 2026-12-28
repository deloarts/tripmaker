"""
The check of the current password inside a session, before a change that a
stolen session cookie alone must not allow. Wrong passwords are recorded and
counted per person, and reaching the sign-in limit locks the check for the
lockout time, so the cookie cannot be used to guess the password. The count
is separate from the sign-in's, so a thief cannot lock the owner out.
"""

from src.platform.application.dto.context import RequestContext
from src.platform.application.services.login_throttle import LOCKED_MESSAGE
from src.platform.application.services.security_audit import SecurityAudit
from src.platform.domain.entities.user import User
from src.platform.domain.exceptions import LoginLockedError
from src.platform.domain.exceptions import PasswordConfirmationError
from src.platform.domain.value_objects.security_event_type import SecurityEventOutcome
from src.platform.domain.value_objects.security_event_type import SecurityEventType
from src.platform.ports.outbound.login_attempts import ILoginAttemptTracker
from src.platform.ports.outbound.password_hasher import IPasswordHasher
from src.platform.ports.outbound.repositories.settings_repository import ISettingsRepository
from src.platform.ports.outbound.unit_of_work import IUnitOfWork


class PasswordConfirmation:
    def __init__(
        self,
        *,
        hasher: IPasswordHasher,
        attempts: ILoginAttemptTracker,
        settings_repo: ISettingsRepository,
        audit: SecurityAudit,
        uow: IUnitOfWork,
    ) -> None:
        self._hasher = hasher
        self._attempts = attempts
        self._settings = settings_repo
        self._audit = audit
        self._uow = uow

    async def check(self, user: User, password: str, context: RequestContext) -> None:
        """Raises PasswordConfirmationError unless `password` is the user's
        current one, and LoginLockedError after too many wrong ones."""
        key = f"confirm:{user.id}"
        locked_for = await self._attempts.lock_ttl(key)
        if locked_for > 0:
            raise LoginLockedError(LOCKED_MESSAGE, retry_after_seconds=locked_for)
        if await self._hasher.verify(password, user.hashed_password):
            await self._attempts.reset(key)
            return
        security = await self._settings.get_security()
        await self._attempts.record_failure(
            key,
            limit=security.max_login_attempts,
            lockout_seconds=security.lockout_duration_minutes * 60,
        )
        await self._audit.record(
            SecurityEventType.PASSWORD_CONFIRMATION,
            actor=user,
            target=user,
            context=context,
            outcome=SecurityEventOutcome.FAILURE,
        )
        await self._uow.commit()
        raise PasswordConfirmationError("The password is wrong.")
