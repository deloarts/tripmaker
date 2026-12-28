"""Range checks for the admin settings, applied before a section is saved."""

import re

from src.platform.domain.entities.settings import AgentSettings
from src.platform.domain.entities.settings import BannerSettings
from src.platform.domain.entities.settings import GeneralSettings
from src.platform.domain.entities.settings import MailSettings
from src.platform.domain.entities.settings import MaintenanceSettings
from src.platform.domain.entities.settings import MapServiceSettings
from src.platform.domain.entities.settings import RetentionSettings
from src.platform.domain.entities.settings import SecuritySettings
from src.platform.domain.exceptions import InvalidSettingsError
from src.platform.domain.services.oauth_rules import normalise_hosts
from src.platform.domain.value_objects.language import CONTENT_LOCALES

MAIL_SECURITY_MODES = frozenset({"starttls", "tls", "none"})


_HEX_COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")
BANNER_MAX_LENGTH = 500


def validate_general(settings: GeneralSettings) -> None:
    if not settings.instance_name.strip():
        raise InvalidSettingsError("The instance name must not be empty.")
    if settings.accent_color and not _HEX_COLOR.match(settings.accent_color):
        raise InvalidSettingsError("The accent colour must be #rrggbb or empty.")


def validate_banner(settings: BannerSettings) -> None:
    unknown = set(settings.messages) - CONTENT_LOCALES
    if unknown:
        raise InvalidSettingsError(f"Unknown banner languages: {', '.join(sorted(unknown))}.")
    if any(len(text) > BANNER_MAX_LENGTH for text in settings.messages.values()):
        raise InvalidSettingsError(
            f"A banner message holds at most {BANNER_MAX_LENGTH} characters."
        )
    if settings.enabled and not any(t.strip() for t in settings.messages.values()):
        raise InvalidSettingsError("An active banner needs a message.")
    if settings.starts_at and settings.ends_at and settings.ends_at <= settings.starts_at:
        raise InvalidSettingsError("The banner must end after it starts.")


def validate_security(settings: SecuritySettings) -> None:
    if not 8 <= settings.min_password_length <= 72:
        raise InvalidSettingsError("The minimum password length must be between 8 and 72.")
    if settings.session_timeout_minutes < 5:
        raise InvalidSettingsError("The session timeout must be at least 5 minutes.")
    if settings.session_max_lifetime_days < 1:
        raise InvalidSettingsError("The session lifetime must be at least one day.")
    # Zero would never lock, which would switch the login throttle off.
    if settings.max_login_attempts < 1:
        raise InvalidSettingsError("The login attempts before a lockout must be at least 1.")
    for name in (
        "totp_trusted_device_days",
        "lockout_duration_minutes",
        "token_max_lifetime_days",
    ):
        if getattr(settings, name) < 0:
            raise InvalidSettingsError(f"{name} must not be negative.")


def validate_mail(settings: MailSettings) -> None:
    if settings.security not in MAIL_SECURITY_MODES:
        raise InvalidSettingsError("The mail security must be starttls, tls or none.")
    if not 1 <= settings.port <= 65535:
        raise InvalidSettingsError("The mail port must be between 1 and 65535.")
    if settings.enabled and not (settings.host.strip() and settings.sender.strip()):
        raise InvalidSettingsError("Mail needs a server and a sender address.")
    if settings.send_limit_per_hour < 0:
        raise InvalidSettingsError("The hourly mail limit must not be negative.")
    for address in [settings.sender, settings.reply_to, *settings.alert_recipients]:
        if address and ("@" not in address or any(c.isspace() for c in address.strip())):
            raise InvalidSettingsError(f"{address!r} is not a mail address.")


GEOCODERS = ("none", "openrouteservice", "photon")
ROUTERS = ("none", "openrouteservice", "valhalla")
PLACE_FINDERS = ("none", "openrouteservice")


def validate_map_services(settings: MapServiceSettings) -> None:
    chosen = (
        ("geocoder", settings.geocoder, GEOCODERS),
        ("router", settings.router, ROUTERS),
        ("place finder", settings.place_finder, PLACE_FINDERS),
    )
    for label, value, known in chosen:
        if value not in known:
            raise InvalidSettingsError(f"The {label} must be one of: {', '.join(known)}.")
    used = {value for _, value, _ in chosen}
    if "openrouteservice" in used and not settings.ors_api_key.strip():
        raise InvalidSettingsError("openrouteservice needs an API key.")
    urls = {
        "openrouteservice": settings.ors_base_url,
        "photon": settings.photon_base_url,
        "valhalla": settings.valhalla_base_url,
    }
    for name, url in urls.items():
        if name in used and not url.strip():
            raise InvalidSettingsError(f"{name} needs the address of its server.")
        if url.strip() and not re.match(r"^https?://[^\s/?#@]+(/[^\s?#]*)?$", url.strip()):
            raise InvalidSettingsError(f"The address of {name} must be an http or https address.")
    if settings.user_requests_per_hour < 0 or settings.requests_per_day < 0:
        raise InvalidSettingsError("The request limits must not be negative.")


def validate_agents(settings: AgentSettings) -> None:
    if not 1 <= settings.calls_per_minute <= 10_000:
        raise InvalidSettingsError("The calls per minute must be between 1 and 10000.")
    if not 0 <= settings.drafts_per_hour <= 10_000:
        raise InvalidSettingsError("The drafts per hour must be between 0 and 10000.")
    if settings.token_max_lifetime_days < 0:
        raise InvalidSettingsError("The agent token lifetime must not be negative.")
    if len(settings.oauth_redirect_hosts) > 50:
        raise InvalidSettingsError("At most 50 redirect hosts may be listed.")
    try:
        settings.oauth_redirect_hosts = normalise_hosts(settings.oauth_redirect_hosts)
    except ValueError as e:
        raise InvalidSettingsError(
            f"{e.args[0]!r} is not a host name. List bare host names such as chatgpt.com, "
            "without scheme, path, port or wildcard."
        ) from e


RETENTION_MAX_DAYS = 3650


def validate_retention(settings: RetentionSettings) -> None:
    for name in (
        "security_log_days",
        "agent_calls_days",
        "webhook_deliveries_days",
    ):
        if not 0 <= getattr(settings, name) <= RETENTION_MAX_DAYS:
            raise InvalidSettingsError(f"{name} must be between 0 and {RETENTION_MAX_DAYS} days.")


def validate_maintenance(settings: MaintenanceSettings) -> None:
    unknown = set(settings.messages) - CONTENT_LOCALES
    if unknown:
        raise InvalidSettingsError(f"Unknown languages: {', '.join(sorted(unknown))}.")
    if any(len(t) > BANNER_MAX_LENGTH for t in settings.messages.values()):
        raise InvalidSettingsError(
            f"A maintenance message holds at most {BANNER_MAX_LENGTH} characters."
        )
