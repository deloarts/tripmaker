"""
The privacy statement's default draft, written from what this instance
actually does: where files are stored, how long backups and logs keep
data, whether AI agents, webhooks, outside map services, public trip links
and mail are on, and the deletion rules. The administrator edits it before
publishing; the parts in square brackets are theirs to fill in.

A language with a draft of its own registers it in `_DRAFTS`; any other
gets the draft of the fallback language.
"""

from collections.abc import Callable
from dataclasses import dataclass

from src.platform.domain.value_objects.language import FALLBACK_LOCALE


@dataclass(frozen=True)
class PrivacyFacts:
    instance_name: str
    storage_provider: str
    backup_keep_days: int
    backup_hour_utc: int
    security_log_days: int
    agent_calls_days: int
    webhook_deliveries_days: int
    agents_enabled: bool
    agent_token_max_days: int
    webhooks_enabled: bool
    mail_enabled: bool
    public_links_enabled: bool = False
    # Whether trips can be open to everybody who is signed in, and whether
    # new ones start that way.
    open_trips_possible: bool = True
    open_trips_default: bool = False
    # The names of the outside services for search and routes in use.
    map_services: tuple[str, ...] = ()


def privacy_draft(facts: PrivacyFacts, locale: str) -> str:
    return _DRAFTS.get(locale, _DRAFTS[FALLBACK_LOCALE])(facts)


def _english(f: PrivacyFacts) -> str:
    def d(n: int) -> str:
        return "without a time limit" if n == 0 else f"{n} days"

    storage = {
        "postgres": "in the instance's database, together with all other data",
        "local": "as files on a disk of the server, apart from the database",
        "s3": "in an object store (S3 API), apart from the database",
    }.get(f.storage_provider, f.storage_provider)

    parts = [
        f"# Privacy statement of {f.instance_name}",
        "## Who is responsible\n\n[Name and contact of the person who runs this instance.]",
        "## What is stored\n\n"
        "Your account (full name, e-mail address, password hash, language, theme and the map "
        "type you used last), your sign-in sessions, passkeys and trusted devices, and what you "
        "plan: trips with their places, dates, bookings, costs, notes and documents. Only a "
        "session cookie is set; there is no tracking.",
        "## Who sees your trips\n\n"
        + _audience(f)
        + (
            "An owner can also share a trip through a link that anyone who has it can open "
            "without signing in. Such a page shows the route and the plan, and what is booked "
            "and what it costs only as far as the owner chose. Notes, documents, confirmation "
            "numbers and the members never show. The owner can withdraw the link at any time."
            if f.public_links_enabled
            else "Trips cannot be opened without signing in."
        ),
        "## Maps\n\n"
        "Your browser loads the map directly from the provider of the map type you chose. That "
        "provider sees your IP address and which part of the map you look at, but not who you "
        "are here or what your trip holds. The map names the provider at its edge. Your own "
        "position is only used when you ask the map to show it, and stays in your browser.",
    ]
    if f.map_services:
        parts.append(
            "## Search and routes\n\n"
            "What you type into the place search, and the coordinates a route is computed "
            f"between, are sent to {', '.join(f.map_services)} by this server. The service sees "
            "the server's address, not yours, and nothing that names you. Answers are kept for a "
            "while, so the same question is not sent twice."
        )
    parts.append(
        "## Photos and documents\n\n"
        f"Uploaded files are stored {storage}. "
        "Images are re-encoded, which removes their metadata such as location data. Documents "
        "are stored exactly as uploaded."
    )
    parts.append(
        "## Backups\n\n"
        f"The database and the uploaded files are backed up every night at "
        f"{f.backup_hour_utc}:00 UTC. Backups are kept for {d(f.backup_keep_days)}; deleted data "
        "remains in the existing backups until they are rotated out, so it is gone from every "
        f"backup {d(f.backup_keep_days + 1)} after its deletion at the latest."
    )
    logs = [f"The security log (sign-ins and account changes) is kept for {d(f.security_log_days)}"]
    if f.agents_enabled:
        logs.append(f"the agent call log for {d(f.agent_calls_days)}")
    if f.webhooks_enabled:
        logs.append(f"the webhook delivery log for {d(f.webhook_deliveries_days)}")
    parts.append("## Logs\n\n" + ", ".join(logs) + ".")
    if f.agents_enabled:
        parts.append(
            "## AI agents\n\n"
            "You can connect an AI agent of your choice, only with your separate consent. The "
            "agent acts as you and reads what you can read; whatever it reads goes to the AI "
            "provider you use, under that provider's terms. Agent tokens last at most "
            f"{d(f.agent_token_max_days)}. Withdrawing the consent revokes your agent tokens."
        )
    if f.webhooks_enabled:
        parts.append(
            "## Notifications to other systems\n\nThe administrator can send events to other "
            "systems by webhook. An event about a deleted account carries nothing about the "
            "person, and events naming a person are deleted with their account."
        )
    if f.mail_enabled:
        parts.append(
            "## Mail\n\nThe instance sends mail through the administrator's mail server: "
            "reminders about your own trips, which you can switch off in your account, "
            "and operational alerts to the administrators."
        )
    parts.append(
        "## Your data and deleting it\n\n"
        "You can download your data in your account. You can delete your account yourself: a "
        "trip you own passes to another member who may edit it, and is deleted when there is "
        "none. Your profile, credentials, consents and memberships are deleted, and so are your "
        "security log entries except one anonymous entry that an account was deleted. An "
        "administrator deleting an account follows the same rules. Deleted data remains in "
        "backups as described above."
    )
    parts.append("## Your rights\n\n[How to contact the person responsible, and the authority.]")
    return "\n\n".join(parts) + "\n"


def _audience(f: PrivacyFacts) -> str:
    """Who sees a trip without a link."""
    members = (
        "A trip is visible to its members only: the people and groups its owner added. "
        "Administrators of this instance do not see a trip in the app unless they are members. "
    )
    if not f.open_trips_possible:
        return members
    shown = (
        "They see the plan with its places, dates, notes, lists and photos and the names of the "
        "members, but no confirmation numbers, prices, booking contacts or documents, and they "
        "cannot change anything. "
    )
    if f.open_trips_default:
        return (
            "A new trip is visible to everybody who is signed in here, unless its owner limits "
            "it to its members. " + shown
        )
    return members + "The owner can open a trip to everybody who is signed in here. " + shown


_DRAFTS: dict[str, Callable[[PrivacyFacts], str]] = {"en-GB": _english}
