"""
"Download my data": everything the signed-in user holds in the app, as one
JSON document: the profile, the consents and every trip they are a member
of. Of the other members it names the display name and the role only, and
files appear by name, since they can be downloaded in the app.
"""

from dataclasses import asdict
from typing import Any

from src.platform.domain.entities.user import User
from src.platform.ports.outbound.repositories.user_repository import IUserRepository
from src.shared_kernel.domain.services.clock import now_utc
from src.trips.domain.entities.trip import Leg
from src.trips.domain.entities.trip import PlanItem
from src.trips.domain.entities.trip import Trip
from src.trips.domain.services.access import role_of
from src.trips.ports.outbound.repositories.trip_repository import ITripRepository

FORMAT = "trip-planner-personal-data"
FORMAT_VERSION = 1


class ExportOwnData:
    def __init__(self, *, trip_repo: ITripRepository, user_repo: IUserRepository) -> None:
        self._trips = trip_repo
        self._users = user_repo

    async def execute(self, user: User) -> dict[str, Any]:
        trips = await self._trips.complete_for(user.id, user.group_ids)
        return {
            "format": FORMAT,
            "version": FORMAT_VERSION,
            "exported_at": now_utc(),
            "profile": self._profile(user),
            "consents": [{"kind": "ai_agents", "granted_at": user.consent_ai_agents_at}],
            "trips": [await self._trip(t, user) for t in trips if role_of(t, user) is not None],
        }

    @staticmethod
    def _profile(user: User) -> dict[str, Any]:
        return {
            "id": str(user.public_id),
            "full_name": user.full_name,
            "nickname": user.nickname,
            "show_nickname": user.show_nickname,
            "email": user.email,
            "created": user.created,
            "last_logged_in": user.last_logged_in,
            "language": user.language.value,
            "theme": {
                "preset": user.theme_preset.value,
                "surface": user.theme_surface.value,
                "primary": user.theme_primary.value,
                "dark_mode": user.theme_dark_mode,
            },
            "map_source_id": user.map_source_id,
            "reminders_by_mail": user.reminders_by_mail,
            "permissions": user.permissions,
            "two_factor_enabled": user.totp_enabled,
            "privacy_acknowledged_version": user.privacy_acknowledged_version,
            "privacy_acknowledged_at": user.privacy_acknowledged_at,
        }

    async def _trip(self, trip: Trip, user: User) -> dict[str, Any]:
        members = []
        for member in trip.members:
            person = await self._users.get(member.user_id) if member.user_id else None
            if person is not None:
                members.append({"name": person.display_name, "role": member.role.value})
        role = role_of(trip, user)
        return {
            "id": str(trip.public_id),
            "title": trip.title,
            "description": trip.description,
            "start_date": trip.start_date,
            "end_date": trip.end_date,
            "currency": trip.currency,
            "status": trip.status.value,
            "archived": trip.archived,
            "visibility": trip.visibility.value,
            "own_role": role.value if role else None,
            "members": members,
            "stops": [_plain(s) for s in trip.stops],
            "legs": [_leg(leg) for leg in trip.legs],
            "items": [_item(i) for i in trip.items],
            "lists": [
                {
                    "title": entry_list.title,
                    "kind": entry_list.kind.value,
                    "entries": [{"text": e.text, "done": e.done} for e in entry_list.entries],
                }
                for entry_list in trip.lists
            ],
            "photos": [{"day": p.day, "caption": p.caption} for p in trip.photos],
        }


def _plain(entity: Any) -> dict[str, Any]:
    data = asdict(entity)
    data.pop("id")
    data["id"] = str(data.pop("public_id"))
    return data


def _leg(leg: Leg) -> dict[str, Any]:
    data = _plain(leg)
    data.pop("geometry")
    return data


def _item(item: PlanItem) -> dict[str, Any]:
    data = _plain(item)
    data["documents"] = len(data.pop("document_ids"))
    return data
