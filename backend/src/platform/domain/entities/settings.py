"""
The admin settings, one dataclass per section. Each section is stored as a
whole and has a default for every field, so a fresh database works before an
administrator has saved anything.
"""

from dataclasses import dataclass
from dataclasses import field
from datetime import datetime

from src.platform.domain.value_objects.display import BannerSeverity
from src.platform.domain.value_objects.display import DateFormat
from src.platform.domain.value_objects.display import TimeFormat
from src.platform.domain.value_objects.display import UnitSystem
from src.platform.domain.value_objects.display import Weekday
from src.platform.domain.value_objects.language import Language
from src.platform.domain.value_objects.trip_visibility import TripVisibility
from src.shared_kernel.domain.value_objects.value_enum import StrValueEnum

DEFAULT_ORS_BASE_URL = "https://api.heigit.org"
# The public Photon server: free and without a key, meant for occasional
# searches, throttled when used heavily and not guaranteed to be available.
DEFAULT_PHOTON_BASE_URL = "https://photon.komoot.io"

# The name a fresh instance shows until an administrator changes it.
DEFAULT_INSTANCE_NAME = "Tripmaker"


@dataclass
class GeneralSettings:
    # Shown in the browser title, the login page and outgoing mail.
    instance_name: str = DEFAULT_INSTANCE_NAME
    # The language of the login page and of new accounts.
    default_language: Language = Language.EN_GB
    # Branding: an accent colour as #rrggbb (empty keeps the theme's own)
    # and a background photo for the sign-in screens, the public id of a
    # stored image. The login page shows it, so it is served without a
    # session.
    accent_color: str = ""
    login_background_file_id: str | None = None
    # Display defaults every user sees.
    unit_system: UnitSystem = UnitSystem.METRIC
    date_format: DateFormat = DateFormat.DMY_DOT
    time_format: TimeFormat = TimeFormat.H24
    first_day_of_week: Weekday = Weekday.MONDAY


# The enum fields of GeneralSettings, for the repository to restore from JSON.
GENERAL_ENUM_FIELDS: dict[str, type[StrValueEnum]] = {
    "default_language": Language,
    "unit_system": UnitSystem,
    "date_format": DateFormat,
    "time_format": TimeFormat,
    "first_day_of_week": Weekday,
}


@dataclass
class SecuritySettings:
    # When on, every account must set up TOTP; a login without it is walked
    # through enrolment before it gets a session.
    enforce_totp: bool = False
    min_password_length: int = 10
    # Idle timeout of a web session.
    session_timeout_minutes: int = 60 * 24 * 7
    # Absolute lifetime of a web session, however active it stays.
    session_max_lifetime_days: int = 30
    # "Trust this device" skips the TOTP step for this many days; 0 turns it off.
    totp_trusted_device_days: int = 30
    # Failed logins per name or address before a lockout; 0 means unlimited.
    max_login_attempts: int = 5
    lockout_duration_minutes: int = 15
    # Whether any request may authenticate with an API key.
    enable_api_key_auth: bool = False
    # Ceiling on the lifetime of a new PAT or API key; 0 lifts the cap.
    token_max_lifetime_days: int = 365


@dataclass
class MapServiceSettings:
    """Which outside services answer searches and compute routes. Every
    provider may be "none": the app then works with pins and places entered
    by hand. Only the place search is on from the start, since it needs no
    key."""

    # none, openrouteservice or photon
    geocoder: str = "photon"
    # none, openrouteservice or valhalla
    router: str = "none"
    # Places near a stop or along a leg: none or openrouteservice.
    place_finder: str = "none"
    # The openrouteservice key, shared by its three services. Stored
    # encrypted; the API never returns it.
    ors_api_key: str = ""
    ors_base_url: str = DEFAULT_ORS_BASE_URL
    photon_base_url: str = DEFAULT_PHOTON_BASE_URL
    # A service an administrator hosts themselves.
    valhalla_base_url: str = ""
    # Requests that leave the instance: one person per hour and everyone
    # together per day, so one person cannot use up a shared free quota.
    # Answers from the cache do not count. 0 lifts a limit.
    user_requests_per_hour: int = 200
    requests_per_day: int = 500


@dataclass
class AgentSettings:
    # Whether AI agents may connect through the MCP surface at all.
    enabled: bool = True
    # Tool calls one token may make per minute.
    calls_per_minute: int = 120
    # Changes to trips one token may make per hour.
    drafts_per_hour: int = 30
    # Ceiling on the lifetime of a token carrying use:mcp; 0 lifts the cap,
    # leaving only the general token cap.
    token_max_lifetime_days: int = 30
    # Whether hosted AI clients (ChatGPT, claude.ai) may connect through
    # OAuth. Off refuses new approvals and every OAuth token; agents with a
    # personal access token are not affected.
    oauth_enabled: bool = True
    # The hosts an OAuth client may redirect to, matched exactly; empty
    # allows any host. Checked at registration and at every approval.
    oauth_redirect_hosts: list[str] = field(default_factory=list)


@dataclass
class MailSettings:
    enabled: bool = False
    host: str = ""
    port: int = 587
    # "starttls" upgrades a plain connection, "tls" connects with TLS
    # straight away (port 465), "none" sends in the clear.
    security: str = "starttls"
    username: str = ""
    # Stored encrypted; the API never returns it.
    password: str = ""
    # The From address.
    sender: str = ""
    # Wrapped around the sender in the From header; empty sends the bare
    # address.
    sender_name: str = ""
    # Reply-To on every mail; empty sends none.
    reply_to: str = ""
    # Off accepts a relay whose certificate the system trust store cannot
    # validate, such as a self-signed one on the home network.
    verify_certificate: bool = True
    # Mails the instance sends per hour at most; operational alerts beyond
    # it are dropped and logged. 0 lifts the limit.
    send_limit_per_hour: int = 60
    # Who receives operational alerts (failed backups, a webhook switched
    # off, maintenance mode, storage warnings).
    alert_recipients: list[str] = field(default_factory=list)


@dataclass
class NotificationSettings:
    # Whether events are sent to the webhook subscriptions at all.
    webhooks_enabled: bool = True
    # Whether a webhook may target an address on a private network, such
    # as a home automation server next to the instance. Loopback,
    # link-local, metadata and the stack's own services are refused anyway.
    allow_private_webhook_targets: bool = True


@dataclass
class BannerSettings:
    """The one in-app banner every page shows while it is active, including
    the login page."""

    enabled: bool = False
    severity: BannerSeverity = BannerSeverity.INFO
    # The message per content locale (such as en-GB); a locale without text
    # falls back to en-GB, then to any text there is.
    messages: dict[str, str] = field(default_factory=dict)
    # An optional window; outside it the banner is off.
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    # Whether a user may close it for themselves.
    dismissible: bool = True


@dataclass
class FeatureSettings:
    """The switches for whole features, in one place. The agent and
    webhook switches are the same values the agents and notifications
    sections show as their `enabled` flags."""

    agents: bool = True
    webhooks: bool = True
    # Whether owners may share a trip through a link that anyone can open
    # without signing in. Off for a fresh instance.
    public_links: bool = False


@dataclass
class PrivacySettings:
    """Who sees new trips. Changing it never touches the trips that exist."""

    default_trip_visibility: TripVisibility = TripVisibility.PRIVATE
    # Whether owners choose for their own trips. While off, a trip gets the
    # default when it is created and whenever its owner saves its details.
    users_may_change_visibility: bool = True

    def visibility_for(self, wanted: TripVisibility | None) -> TripVisibility:
        """What a trip gets when its owner asks for `wanted`, None when they
        left it open."""
        if wanted is None or not self.users_may_change_visibility:
            return self.default_trip_visibility
        return wanted

    def visibility_after(
        self, current: TripVisibility, wanted: TripVisibility | None
    ) -> TripVisibility:
        """What an existing trip has after its owner saved it. While owners may
        not choose, a save closes a trip where the default is private, and never
        opens one that people wrote for themselves."""
        if self.users_may_change_visibility:
            return wanted or current
        if self.default_trip_visibility is TripVisibility.PRIVATE:
            return TripVisibility.PRIVATE
        return current


@dataclass
class MaintenanceSettings:
    """While on, the app is read-only: every write is refused with 503,
    except signing in and out and switching maintenance off."""

    enabled: bool = False
    # Shown in the banner, per content locale; empty uses the built-in text.
    messages: dict[str, str] = field(default_factory=dict)
    since: datetime | None = None


@dataclass
class RetentionSettings:
    """How long logs and histories are kept, in days. The nightly purge
    removes older entries; 0 keeps them forever."""

    security_log_days: int = 365
    agent_calls_days: int = 90
    webhook_deliveries_days: int = 30


@dataclass(frozen=True)
class MailTemplateText:
    subject: str
    body: str


@dataclass
class MailTemplateSettings:
    """Administrator overrides of the built-in mail templates, keyed by
    template key, then content locale. A missing entry uses the default."""

    overrides: dict[str, dict[str, MailTemplateText]] = field(default_factory=dict)
