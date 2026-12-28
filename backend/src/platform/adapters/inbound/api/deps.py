"""
Dependency providers: the database session, the infrastructure adapters and
the use cases built from them. Routes depend on the use case they need, so
a route never constructs a repository itself.

The process-wide adapters are cached. The Redis-backed throttle and replay
guard are separate providers, so the test suite can swap them for the
in-process versions.
"""

import os
import socket
from collections.abc import AsyncIterator
from collections.abc import Callable
from functools import cache

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.platform.adapters.inbound.api.middleware.maintenance import maintenance_state
from src.platform.adapters.inbound.api.privacy_gate import privacy_state
from src.platform.adapters.outbound.external.ark.alert_notifier import MailerAlertNotifier
from src.platform.adapters.outbound.external.ark.ark_http import HttpArkClient
from src.platform.adapters.outbound.external.ark.sources import ArkSourceProvider
from src.platform.adapters.outbound.external.authorization_codes import RedisAuthorizationCodeStore
from src.platform.adapters.outbound.external.login_attempts import RedisLoginAttemptTracker
from src.platform.adapters.outbound.external.mail.render import JinjaMailRenderer
from src.platform.adapters.outbound.external.mail.send_limiter import InMemorySendLimiter
from src.platform.adapters.outbound.external.pillow_image_processor import PillowImageProcessor
from src.platform.adapters.outbound.external.replay_guard import RedisReplayGuard
from src.platform.adapters.outbound.external.request_rate_limiter import RedisRequestRateLimiter
from src.platform.adapters.outbound.external.smtp_mail_service import SmtpMailService
from src.platform.adapters.outbound.external.system.psutil_host import PsutilHostReader
from src.platform.adapters.outbound.external.system.service_probe import ServiceProbe
from src.platform.adapters.outbound.external.webhook.httpx_sender import HttpxWebhookSender
from src.platform.adapters.outbound.external.webhook.target_guard import WebhookTargetGuard
from src.platform.adapters.outbound.persistence.public_id_lookup import SqlAlchemyPublicIdResolver
from src.platform.adapters.outbound.persistence.repositories.active_storage import (
    SqlAlchemyActiveStorage,
)
from src.platform.adapters.outbound.persistence.repositories.agent_call_repository import (
    SqlAlchemyAgentCallRepository,
)
from src.platform.adapters.outbound.persistence.repositories.backup_state import SqlAlchemyAlertLog
from src.platform.adapters.outbound.persistence.repositories.backup_state import (
    SqlAlchemyBackupConfigMirror,
)
from src.platform.adapters.outbound.persistence.repositories.backup_state import (
    SqlAlchemyInstanceFacts,
)
from src.platform.adapters.outbound.persistence.repositories.backup_state import (
    SqlAlchemySourceGeneration,
)
from src.platform.adapters.outbound.persistence.repositories.backup_state import (
    StandaloneBackupConfigMirror,
)
from src.platform.adapters.outbound.persistence.repositories.legal_repository import (
    SqlAlchemyLegalRepository,
)
from src.platform.adapters.outbound.persistence.repositories.notice_repository import (
    SqlAlchemyNoticeRepository,
)
from src.platform.adapters.outbound.persistence.repositories.oauth_repositories import (
    SqlAlchemyOAuthClientRepository,
)
from src.platform.adapters.outbound.persistence.repositories.oauth_repositories import (
    SqlAlchemyOAuthGrantRepository,
)
from src.platform.adapters.outbound.persistence.repositories.oauth_repositories import (
    SqlAlchemyOAuthTokenRepository,
)
from src.platform.adapters.outbound.persistence.repositories.security_repositories import (
    SqlAlchemyApiKeyRepository,
)
from src.platform.adapters.outbound.persistence.repositories.security_repositories import (
    SqlAlchemyPasskeyRepository,
)
from src.platform.adapters.outbound.persistence.repositories.security_repositories import (
    SqlAlchemyPatRepository,
)
from src.platform.adapters.outbound.persistence.repositories.security_repositories import (
    SqlAlchemySecurityEventRepository,
)
from src.platform.adapters.outbound.persistence.repositories.security_repositories import (
    SqlAlchemyTrustedDeviceRepository,
)
from src.platform.adapters.outbound.persistence.repositories.security_repositories import (
    SqlAlchemyUserSessionRepository,
)
from src.platform.adapters.outbound.persistence.repositories.settings_repository import (
    SqlAlchemySettingsRepository,
)
from src.platform.adapters.outbound.persistence.repositories.storage_move_repository import (
    SqlAlchemyStorageMoveRepository,
)
from src.platform.adapters.outbound.persistence.repositories.storage_move_repository import (
    SqlMoveDatabase,
)
from src.platform.adapters.outbound.persistence.repositories.storage_stats_repository import (
    SqlAlchemyStorageStatsReader,
)
from src.platform.adapters.outbound.persistence.repositories.stored_file_registry import (
    SqlAlchemyStoredFileRegistry,
)
from src.platform.adapters.outbound.persistence.repositories.stored_file_repository import (
    SqlAlchemyStoredFileRepository,
)
from src.platform.adapters.outbound.persistence.repositories.user_group_repository import (
    SqlAlchemyUserGroupRepository,
)
from src.platform.adapters.outbound.persistence.repositories.user_repository import (
    SqlAlchemyUserRepository,
)
from src.platform.adapters.outbound.persistence.repositories.webhook_repository import (
    SqlAlchemyWebhookDeliveryRepository,
)
from src.platform.adapters.outbound.persistence.repositories.webhook_repository import (
    SqlAlchemyWebhookSubscriptionRepository,
)
from src.platform.adapters.outbound.persistence.session import SessionLocal
from src.platform.adapters.outbound.persistence.unit_of_work import SqlAlchemyUnitOfWork
from src.platform.adapters.outbound.storage.factory import outside_stores
from src.platform.adapters.outbound.storage.factory import storage_connection
from src.platform.adapters.outbound.storage.factory import stores_for
from src.platform.adapters.outbound.storage.hooks import ArkMoveHook
from src.platform.adapters.outbound.storage.hooks import ArkSwitchGuard
from src.platform.adapters.outbound.storage.hooks import NoMoveHook
from src.platform.adapters.outbound.storage.hooks import NoSwitchGuard
from src.platform.application.services.backup_alerts import BackupAlerts
from src.platform.application.services.backup_loop import BackupLoop
from src.platform.application.services.backup_sources import SourceSync
from src.platform.application.services.file_access import FileAccess
from src.platform.application.services.login_session import LoginSession
from src.platform.application.services.mailer import Mailer
from src.platform.application.services.move_pause import MovePause
from src.platform.application.services.password_confirmation import PasswordConfirmation
from src.platform.application.services.security_audit import SecurityAudit
from src.platform.application.services.storage_mover import StorageMover
from src.platform.application.services.webhook_publisher import WebhookPublisher
from src.platform.application.use_cases.account.avatar import ManageOwnAvatar
from src.platform.application.use_cases.account.legal_and_consents import ManageLegal
from src.platform.application.use_cases.account.legal_and_consents import ManageOwnConsents
from src.platform.application.use_cases.account.legal_and_consents import OwnPrivacy
from src.platform.application.use_cases.account.own_profile import ChangeOwnPassword
from src.platform.application.use_cases.account.own_profile import UpdateOwnProfile
from src.platform.application.use_cases.account.passkeys import ManageOwnPasskeys
from src.platform.application.use_cases.account.sessions import ManageOwnSessions
from src.platform.application.use_cases.account.sessions import ManageOwnTrustedDevices
from src.platform.application.use_cases.account.totp import ManageOwnTotp
from src.platform.application.use_cases.admin.agent_calls import ListAgentCalls
from src.platform.application.use_cases.admin.backups import ManageBackups
from src.platform.application.use_cases.admin.groups import ManageGroups
from src.platform.application.use_cases.admin.mail_templates import ManageMailTemplates
from src.platform.application.use_cases.admin.notices import ManageNotices
from src.platform.application.use_cases.admin.notices import OwnNotices
from src.platform.application.use_cases.admin.operations import PurgeExpired
from src.platform.application.use_cases.admin.operations import Purger
from src.platform.application.use_cases.admin.operations import RunNightlyChecks
from src.platform.application.use_cases.admin.security_events import ListSecurityEvents
from src.platform.application.use_cases.admin.settings import ManageSettings
from src.platform.application.use_cases.admin.storage import ManageStorage
from src.platform.application.use_cases.admin.storage import UsabilityCache
from src.platform.application.use_cases.admin.system import ReadHostStatus
from src.platform.application.use_cases.admin.system import ReadStorageStatus
from src.platform.application.use_cases.admin.tokens import ManageApiKeys
from src.platform.application.use_cases.admin.tokens import ManagePats
from src.platform.application.use_cases.admin.users import ManageUsers
from src.platform.application.use_cases.admin.webhooks import ManageWebhooks
from src.platform.application.use_cases.auth.authenticate_agent import AuthenticateAgent
from src.platform.application.use_cases.auth.logout import Logout
from src.platform.application.use_cases.auth.passkey_login import PasskeyLogin
from src.platform.application.use_cases.auth.password_login import PasswordLogin
from src.platform.application.use_cases.auth.totp_login import TotpLogin
from src.platform.application.use_cases.files.manage_files import ManageFiles
from src.platform.application.use_cases.files.sweep_unused_files import SweepUnusedFiles
from src.platform.application.use_cases.oauth.authorize import AuthorizeOAuthClient
from src.platform.application.use_cases.oauth.grants import ManageOwnOAuthGrants
from src.platform.application.use_cases.oauth.grants import PurgeOAuthRecords
from src.platform.application.use_cases.oauth.register_client import RegisterOAuthClient
from src.platform.application.use_cases.oauth.tokens import IssueOAuthTokens
from src.platform.application.use_cases.resolve.resolve_public_id import ResolvePublicId
from src.platform.const import IMAGE_MAX_EDGE
from src.platform.const import THUMBNAIL_MAX_EDGE
from src.platform.const import VERSION
from src.platform.domain.entities.storage import StorageProvider
from src.platform.infrastructure.config.settings import cfg
from src.platform.infrastructure.logging.logger import recent_logs
from src.platform.infrastructure.logging.ring_buffer import RingBufferHandler
from src.platform.infrastructure.redis_client import get_redis
from src.platform.infrastructure.security.hashing import BcryptPasswordHasher
from src.platform.infrastructure.security.opaque_secret import Sha256SecretHasher
from src.platform.infrastructure.security.token import JwtTokenService
from src.platform.infrastructure.security.totp import PyOtpTotpService
from src.platform.infrastructure.security.webauthn import WebAuthnVerifier
from src.platform.ports.outbound.authorization_codes import IAuthorizationCodeStore
from src.platform.ports.outbound.file_access import IFileAccess
from src.platform.ports.outbound.file_content_store import IFileContentStore
from src.platform.ports.outbound.instance_facts import IInstanceFacts
from src.platform.ports.outbound.login_attempts import ILoginAttemptTracker
from src.platform.ports.outbound.replay_guard import IReplayGuard
from src.platform.ports.outbound.repositories.public_id_resolver import IPublicIdAccess
from src.platform.ports.outbound.request_rate_limiter import IRequestRateLimiter
from src.platform.ports.outbound.storage_moves import IStorageMoveHook
from src.platform.ports.outbound.storage_moves import IStorageSwitchGuard
from src.platform.ports.outbound.webhook_sender import IWebhookSender
from src.platform.ports.outbound.webhook_sender import IWebhookTargetGuard
from src.shared_kernel.domain.services.clock import now_utc

# -- Database ---------------------------------------------------------


async def get_db() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:
        yield session


def content_stores(db: AsyncSession) -> dict[StorageProvider, IFileContentStore]:
    """Every file store, the `postgres` one on the request's session."""
    return stores_for(db)


class Platform:
    """The repositories of one request, all on the request's session."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.uow = SqlAlchemyUnitOfWork(db)
        self.users = SqlAlchemyUserRepository(db)
        self.groups = SqlAlchemyUserGroupRepository(db)
        self.sessions = SqlAlchemyUserSessionRepository(db)
        self.trusted_devices = SqlAlchemyTrustedDeviceRepository(db)
        self.passkeys = SqlAlchemyPasskeyRepository(db)
        self.pats = SqlAlchemyPatRepository(db)
        self.api_keys = SqlAlchemyApiKeyRepository(db)
        self.security_events = SqlAlchemySecurityEventRepository(db)
        self.settings = SqlAlchemySettingsRepository(db)
        self.active_storage = SqlAlchemyActiveStorage(db, StorageProvider(cfg.storage.provider))
        self.files = SqlAlchemyStoredFileRepository(db, content_stores(db), self.active_storage)
        self.agent_calls = SqlAlchemyAgentCallRepository(db)
        self.oauth_clients = SqlAlchemyOAuthClientRepository(db)
        self.oauth_grants = SqlAlchemyOAuthGrantRepository(db)
        self.oauth_tokens = SqlAlchemyOAuthTokenRepository(db)
        self.audit = SecurityAudit(self.security_events)
        self.webhook_subscriptions = SqlAlchemyWebhookSubscriptionRepository(db)
        self.webhook_deliveries = SqlAlchemyWebhookDeliveryRepository(db)
        self.notices = SqlAlchemyNoticeRepository(db)
        self.legal = SqlAlchemyLegalRepository(db)
        # Any use case may publish a webhook event in its own transaction.
        self.webhooks = WebhookPublisher(
            subscriptions=self.webhook_subscriptions,
            deliveries=self.webhook_deliveries,
            settings_repo=self.settings,
        )


def get_platform(db: AsyncSession = Depends(get_db)) -> Platform:
    return Platform(db)


# -- Process-wide adapters --------------------------------------------


@cache
def tokens() -> JwtTokenService:
    return JwtTokenService()


@cache
def hasher() -> BcryptPasswordHasher:
    return BcryptPasswordHasher()


@cache
def secrets() -> Sha256SecretHasher:
    return Sha256SecretHasher()


@cache
def totp() -> PyOtpTotpService:
    return PyOtpTotpService()


@cache
def passkey_verifier() -> WebAuthnVerifier:
    return WebAuthnVerifier(cfg.domain)


@cache
def image_processor() -> PillowImageProcessor:
    return PillowImageProcessor(IMAGE_MAX_EDGE, THUMBNAIL_MAX_EDGE)


@cache
def mail_service() -> SmtpMailService:
    return SmtpMailService(WebhookTargetGuard())


def get_login_attempts() -> ILoginAttemptTracker:
    return RedisLoginAttemptTracker(get_redis())


def get_replay_guard() -> IReplayGuard:
    return RedisReplayGuard(get_redis())


def get_request_rate_limiter() -> IRequestRateLimiter:
    return RedisRequestRateLimiter(get_redis())


def get_authorization_codes() -> IAuthorizationCodeStore:
    return RedisAuthorizationCodeStore(get_redis())


# -- Use cases --------------------------------------------------------


def _login_session(p: Platform) -> LoginSession:
    return LoginSession(
        user_repo=p.users,
        session_repo=p.sessions,
        trusted_device_repo=p.trusted_devices,
        settings_repo=p.settings,
        tokens=tokens(),
        secrets=secrets(),
        audit=p.audit,
        uow=p.uow,
    )


def get_password_login(
    p: Platform = Depends(get_platform),
    attempts: ILoginAttemptTracker = Depends(get_login_attempts),
) -> PasswordLogin:
    return PasswordLogin(
        user_repo=p.users,
        settings_repo=p.settings,
        trusted_device_repo=p.trusted_devices,
        attempts=attempts,
        hasher=hasher(),
        tokens=tokens(),
        secrets=secrets(),
        login_session=_login_session(p),
        audit=p.audit,
        uow=p.uow,
    )


def get_totp_login(
    p: Platform = Depends(get_platform),
    attempts: ILoginAttemptTracker = Depends(get_login_attempts),
    replay: IReplayGuard = Depends(get_replay_guard),
) -> TotpLogin:
    return TotpLogin(
        user_repo=p.users,
        settings_repo=p.settings,
        attempts=attempts,
        replay=replay,
        totp=totp(),
        tokens=tokens(),
        login_session=_login_session(p),
        audit=p.audit,
        uow=p.uow,
    )


def get_passkey_login(
    p: Platform = Depends(get_platform),
    replay: IReplayGuard = Depends(get_replay_guard),
) -> PasskeyLogin:
    return PasskeyLogin(
        user_repo=p.users,
        passkey_repo=p.passkeys,
        verifier=passkey_verifier(),
        replay=replay,
        tokens=tokens(),
        login_session=_login_session(p),
        audit=p.audit,
        uow=p.uow,
    )


def get_logout(p: Platform = Depends(get_platform)) -> Logout:
    return Logout(session_repo=p.sessions, audit=p.audit, uow=p.uow)


def get_update_own_profile(p: Platform = Depends(get_platform)) -> UpdateOwnProfile:
    return UpdateOwnProfile(user_repo=p.users, uow=p.uow)


def get_password_confirmation(
    p: Platform = Depends(get_platform),
    attempts: ILoginAttemptTracker = Depends(get_login_attempts),
) -> PasswordConfirmation:
    return PasswordConfirmation(
        hasher=hasher(), attempts=attempts, settings_repo=p.settings, audit=p.audit, uow=p.uow
    )


def get_change_own_password(
    p: Platform = Depends(get_platform),
    confirmation: PasswordConfirmation = Depends(get_password_confirmation),
) -> ChangeOwnPassword:
    return ChangeOwnPassword(
        user_repo=p.users,
        session_repo=p.sessions,
        trusted_device_repo=p.trusted_devices,
        settings_repo=p.settings,
        confirmation=confirmation,
        hasher=hasher(),
        audit=p.audit,
        uow=p.uow,
        oauth_grants=manage_own_oauth_grants(p),
    )


def get_manage_own_totp(
    p: Platform = Depends(get_platform),
    replay: IReplayGuard = Depends(get_replay_guard),
    confirmation: PasswordConfirmation = Depends(get_password_confirmation),
) -> ManageOwnTotp:
    return ManageOwnTotp(
        user_repo=p.users,
        settings_repo=p.settings,
        trusted_device_repo=p.trusted_devices,
        totp=totp(),
        replay=replay,
        confirmation=confirmation,
        login_session=_login_session(p),
        audit=p.audit,
        uow=p.uow,
    )


def get_manage_own_sessions(p: Platform = Depends(get_platform)) -> ManageOwnSessions:
    return ManageOwnSessions(
        session_repo=p.sessions, settings_repo=p.settings, audit=p.audit, uow=p.uow
    )


def get_manage_own_trusted_devices(
    p: Platform = Depends(get_platform),
) -> ManageOwnTrustedDevices:
    return ManageOwnTrustedDevices(trusted_device_repo=p.trusted_devices, audit=p.audit, uow=p.uow)


def get_manage_own_passkeys(
    p: Platform = Depends(get_platform), replay: IReplayGuard = Depends(get_replay_guard)
) -> ManageOwnPasskeys:
    return ManageOwnPasskeys(
        passkey_repo=p.passkeys,
        verifier=passkey_verifier(),
        replay=replay,
        tokens=tokens(),
        settings_repo=p.settings,
        audit=p.audit,
        uow=p.uow,
    )


def get_manage_pats(p: Platform = Depends(get_platform)) -> ManagePats:
    return ManagePats(
        pat_repo=p.pats, settings_repo=p.settings, secrets=secrets(), audit=p.audit, uow=p.uow
    )


def get_manage_api_keys(p: Platform = Depends(get_platform)) -> ManageApiKeys:
    return ManageApiKeys(
        key_repo=p.api_keys,
        user_repo=p.users,
        settings_repo=p.settings,
        secrets=secrets(),
        audit=p.audit,
        uow=p.uow,
    )


def get_manage_users(p: Platform = Depends(get_platform)) -> ManageUsers:
    return ManageUsers(
        user_repo=p.users,
        group_repo=p.groups,
        session_repo=p.sessions,
        trusted_device_repo=p.trusted_devices,
        settings_repo=p.settings,
        hasher=hasher(),
        key_repo=p.api_keys,
        event_repo=p.security_events,
        file_repo=p.files,
        images=image_processor(),
        audit=p.audit,
        uow=p.uow,
        webhooks=p.webhooks,
        mailer=mailer(p),
    )


def get_manage_groups(p: Platform = Depends(get_platform)) -> ManageGroups:
    return ManageGroups(group_repo=p.groups, user_repo=p.users, audit=p.audit, uow=p.uow)


def get_manage_settings(p: Platform = Depends(get_platform)) -> ManageSettings:
    return ManageSettings(
        settings_repo=p.settings,
        mail=mail_service(),
        audit=p.audit,
        uow=p.uow,
        files=p.files,
        file_access=file_access(p),
        webhooks=p.webhooks,
        mailer=mailer(p),
        on_maintenance_changed=maintenance_state.forget,
    )


# -- Mail, operations, legal and consents -----------------------------


@cache
def mail_renderer() -> JinjaMailRenderer:
    return JinjaMailRenderer()


@cache
def send_limiter() -> InMemorySendLimiter:
    return InMemorySendLimiter()


def instance_facts(db: AsyncSession) -> IInstanceFacts:
    return SqlAlchemyInstanceFacts(db)


def get_instance_facts(p: Platform = Depends(get_platform)) -> IInstanceFacts:
    return instance_facts(p.db)


def mailer(p: Platform) -> Mailer:
    return Mailer(
        settings_repo=p.settings,
        mail=mail_service(),
        renderer=mail_renderer(),
        limiter=send_limiter(),
        domain=cfg.domain,
    )


def get_manage_mail_templates(p: Platform = Depends(get_platform)) -> ManageMailTemplates:
    return ManageMailTemplates(
        settings_repo=p.settings,
        renderer=mail_renderer(),
        mailer=mailer(p),
        audit=p.audit,
        uow=p.uow,
    )


def purge_expired(p: Platform) -> PurgeExpired:
    return PurgeExpired(
        settings_repo=p.settings,
        events=p.security_events,
        agent_calls=p.agent_calls,
        deliveries=p.webhook_deliveries,
        uow=p.uow,
        extra=[
            *(factory(p.db) for factory in RETENTION_PURGERS),
            PurgeOAuthRecords(
                client_repo=p.oauth_clients, grant_repo=p.oauth_grants, token_repo=p.oauth_tokens
            ),
        ],
    )


def nightly_checks(p: Platform) -> RunNightlyChecks:
    return RunNightlyChecks(
        settings_repo=p.settings,
        storage=read_storage_status(p),
        mailer=mailer(p),
        uow=p.uow,
    )


def manage_legal(p: Platform) -> ManageLegal:
    return ManageLegal(
        legal=p.legal,
        settings_repo=p.settings,
        user_repo=p.users,
        facts=instance_facts(p.db),
        active_storage=p.active_storage,
        audit=p.audit,
        uow=p.uow,
        on_published=privacy_state.forget,
    )


def get_manage_legal(p: Platform = Depends(get_platform)) -> ManageLegal:
    return manage_legal(p)


def get_own_privacy(p: Platform = Depends(get_platform)) -> OwnPrivacy:
    return OwnPrivacy(legal=p.legal, user_repo=p.users, uow=p.uow)


# Another package registers the purge steps of its own records
# (src/bootstrap). Platform never imports the trips package.
RetentionPurgerFactory = Callable[[AsyncSession], Purger]
RETENTION_PURGERS: list[RetentionPurgerFactory] = []


def register_retention_purger(factory: RetentionPurgerFactory) -> None:
    RETENTION_PURGERS.append(factory)


# Each package registers the read rule and page of the kinds its public ids
# resolve to (src/bootstrap); a kind without a rule never resolves.
PublicIdAccessFactory = Callable[[AsyncSession], IPublicIdAccess]
_public_id_access: dict[str, PublicIdAccessFactory] = {}


def register_public_id_access(kind: str, factory: PublicIdAccessFactory) -> None:
    _public_id_access[kind] = factory


def get_resolve_public_id(p: Platform = Depends(get_platform)) -> ResolvePublicId:
    return ResolvePublicId(
        resolver=SqlAlchemyPublicIdResolver(p.db),
        access={kind: factory(p.db) for kind, factory in _public_id_access.items()},
    )


def get_manage_own_consents(p: Platform = Depends(get_platform)) -> ManageOwnConsents:
    return ManageOwnConsents(
        user_repo=p.users,
        pat_repo=p.pats,
        audit=p.audit,
        uow=p.uow,
        oauth_grants=manage_own_oauth_grants(p),
    )


def get_recent_logs() -> RingBufferHandler:
    return recent_logs


# -- Admin area: host, storage, webhooks, notices ---------------------


@cache
def host_reader() -> PsutilHostReader:
    return PsutilHostReader()


@cache
def webhook_guard() -> WebhookTargetGuard:
    return WebhookTargetGuard()


@cache
def _webhook_sender() -> HttpxWebhookSender:
    return HttpxWebhookSender(webhook_guard())


def get_webhook_sender() -> IWebhookSender:
    return _webhook_sender()


def get_webhook_guard() -> IWebhookTargetGuard:
    return webhook_guard()


def get_read_host_status(p: Platform = Depends(get_platform)) -> ReadHostStatus:
    return ReadHostStatus(
        host=host_reader(),
        probe=ServiceProbe(p.db, get_redis()),
        app_version=VERSION,
        settings_repo=p.settings,
        uow=p.uow,
    )


def read_storage_status(p: Platform) -> ReadStorageStatus:
    return ReadStorageStatus(
        stats=SqlAlchemyStorageStatsReader(p.db),
        active=p.active_storage,
        stores=content_stores(p.db),
        usability=storage_usability(),
        endpoint_url=cfg.storage.endpoint_url,
    )


def get_read_storage_status(p: Platform = Depends(get_platform)) -> ReadStorageStatus:
    return read_storage_status(p)


# -- Storage switch ---------------------------------------------------


@cache
def storage_usability() -> UsabilityCache:
    return UsabilityCache()


def storage_switch_guard() -> IStorageSwitchGuard:
    """Pauses the backups before a switch; lets every switch through while
    no backup service is connected."""
    pause = move_pause()
    return NoSwitchGuard() if pause is None else ArkSwitchGuard(pause)


def storage_move_hook() -> IStorageMoveHook:
    pause = move_pause()
    return NoMoveHook() if pause is None else ArkMoveHook(pause)


# -- Backups through Ark ----------------------------------------------
#
# Without ARK_URL (development only) nothing of it runs: the switch and the
# move go ahead without pausing anything, and the admin area says that this
# server makes no backups.


@cache
def ark_client() -> HttpArkClient | None:
    ark = cfg.ark
    return HttpArkClient(ark.url, ark.token or "") if ark.enabled else None


@cache
def source_sync() -> SourceSync | None:
    client = ark_client()
    if client is None:
        return None
    return SourceSync(
        client,
        ArkSourceProvider(SessionLocal, cfg.storage),
        SqlAlchemySourceGeneration(SessionLocal),
        key=cfg.security.secret_key.encode(),
    )


@cache
def move_pause() -> MovePause | None:
    """One per process, since it renews the pause of the move this process
    runs."""
    client, sync = ark_client(), source_sync()
    if client is None or sync is None:
        return None
    return MovePause(client, sync)


@cache
def backup_loop() -> BackupLoop | None:
    client, sync = ark_client(), source_sync()
    if client is None or sync is None:
        return None
    alerts = BackupAlerts(
        client,
        SqlAlchemyAlertLog(SessionLocal),
        MailerAlertNotifier(SessionLocal, lambda db: mailer(Platform(db))),
        now_utc,
    )
    return BackupLoop(client, sync, alerts, StandaloneBackupConfigMirror(SessionLocal))


def get_manage_backups(p: Platform = Depends(get_platform)) -> ManageBackups:
    return ManageBackups(
        ark=ark_client(),
        mirror=SqlAlchemyBackupConfigMirror(p.db),
        audit=p.audit,
        uow=p.uow,
    )


@cache
def storage_mover() -> StorageMover:
    """This process's mover. Every gunicorn worker runs one; the lease in
    `storage_moves` lets one work at a time."""
    return StorageMover(
        SqlMoveDatabase(SessionLocal, outside_stores(), StorageProvider(cfg.storage.provider)),
        storage_move_hook(),
        owner=f"{socket.gethostname()}:{os.getpid()}",
    )


def get_storage_mover() -> StorageMover:
    return storage_mover()


def get_manage_storage(p: Platform = Depends(get_platform)) -> ManageStorage:
    return ManageStorage(
        files=SqlAlchemyStoredFileRegistry(p.db),
        moves=SqlAlchemyStorageMoveRepository(p.db),
        stores=content_stores(p.db),
        active=p.active_storage,
        audit=p.audit,
        connection=storage_connection(cfg.storage),
        usability=storage_usability(),
        guard=storage_switch_guard(),
        uow=p.uow,
    )


def get_manage_webhooks(
    p: Platform = Depends(get_platform),
    sender: IWebhookSender = Depends(get_webhook_sender),
    guard: IWebhookTargetGuard = Depends(get_webhook_guard),
) -> ManageWebhooks:
    return ManageWebhooks(
        subscriptions=p.webhook_subscriptions,
        deliveries=p.webhook_deliveries,
        settings_repo=p.settings,
        sender=sender,
        guard=guard,
        audit=p.audit,
        uow=p.uow,
    )


def get_manage_notices(p: Platform = Depends(get_platform)) -> ManageNotices:
    return ManageNotices(notices=p.notices, user_repo=p.users, audit=p.audit, uow=p.uow)


def get_own_notices(p: Platform = Depends(get_platform)) -> OwnNotices:
    return OwnNotices(notices=p.notices, uow=p.uow)


def get_list_security_events(p: Platform = Depends(get_platform)) -> ListSecurityEvents:
    return ListSecurityEvents(repo=p.security_events)


# Each package registers the rule for the files its records refer to
# (src/bootstrap); Platform itself knows avatars and branding images.
FileAccessFactory = Callable[[AsyncSession], IFileAccess]
_file_access: list[FileAccessFactory] = []


def register_file_access(factory: FileAccessFactory) -> None:
    if factory not in _file_access:
        _file_access.append(factory)


def file_access(p: Platform) -> FileAccess:
    return FileAccess(
        user_repo=p.users,
        settings_repo=p.settings,
        features=[factory(p.db) for factory in _file_access],
    )


def sweep_unused_files(p: Platform) -> SweepUnusedFiles:
    return SweepUnusedFiles(file_repo=p.files, access=file_access(p), uow=p.uow)


def get_manage_files(p: Platform = Depends(get_platform)) -> ManageFiles:
    return ManageFiles(
        file_repo=p.files, images=image_processor(), access=file_access(p), uow=p.uow
    )


def get_manage_own_avatar(p: Platform = Depends(get_platform)) -> ManageOwnAvatar:
    return ManageOwnAvatar(
        user_repo=p.users, file_repo=p.files, images=image_processor(), uow=p.uow
    )


def get_list_agent_calls(p: Platform = Depends(get_platform)) -> ListAgentCalls:
    return ListAgentCalls(repo=p.agent_calls)


def get_authenticate_agent(p: Platform = Depends(get_platform)) -> AuthenticateAgent:
    return AuthenticateAgent(
        pat_repo=p.pats,
        key_repo=p.api_keys,
        user_repo=p.users,
        settings_repo=p.settings,
        secrets=secrets(),
        uow=p.uow,
        legal=p.legal,
        oauth_clients=p.oauth_clients,
        oauth_grants=p.oauth_grants,
        oauth_tokens=p.oauth_tokens,
    )


# -- OAuth for hosted AI clients --------------------------------------


def get_register_oauth_client(p: Platform = Depends(get_platform)) -> RegisterOAuthClient:
    return RegisterOAuthClient(
        client_repo=p.oauth_clients,
        settings_repo=p.settings,
        secrets=secrets(),
        audit=p.audit,
        uow=p.uow,
    )


def get_authorize_oauth_client(
    p: Platform = Depends(get_platform),
    codes: IAuthorizationCodeStore = Depends(get_authorization_codes),
) -> AuthorizeOAuthClient:
    return AuthorizeOAuthClient(
        client_repo=p.oauth_clients,
        settings_repo=p.settings,
        codes=codes,
        secrets=secrets(),
        audit=p.audit,
        uow=p.uow,
        issuer=cfg.domain,
    )


def get_issue_oauth_tokens(
    p: Platform = Depends(get_platform),
    codes: IAuthorizationCodeStore = Depends(get_authorization_codes),
) -> IssueOAuthTokens:
    return IssueOAuthTokens(
        client_repo=p.oauth_clients,
        grant_repo=p.oauth_grants,
        token_repo=p.oauth_tokens,
        user_repo=p.users,
        settings_repo=p.settings,
        codes=codes,
        secrets=secrets(),
        audit=p.audit,
        uow=p.uow,
    )


def manage_own_oauth_grants(p: Platform) -> ManageOwnOAuthGrants:
    return ManageOwnOAuthGrants(
        grant_repo=p.oauth_grants,
        token_repo=p.oauth_tokens,
        client_repo=p.oauth_clients,
        audit=p.audit,
        uow=p.uow,
    )


def get_manage_own_oauth_grants(p: Platform = Depends(get_platform)) -> ManageOwnOAuthGrants:
    return manage_own_oauth_grants(p)
