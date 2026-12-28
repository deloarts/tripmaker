"""
Daily reminders of the planned trips: a free cancellation about to end, a
booking still open shortly before it is needed, and a check-in tomorrow.
Each goes out once, to the owners and editors by mail and as a webhook
event. A mail that cannot be sent is logged and not repeated.
"""

import logging
from dataclasses import dataclass
from datetime import date
from datetime import datetime
from datetime import timedelta
from enum import StrEnum

from src.platform.application.services.mailer import Mailer
from src.platform.application.services.webhook_publisher import WebhookPublisher
from src.platform.domain.entities.user import User
from src.platform.domain.value_objects.language import FALLBACK_LOCALE
from src.platform.domain.value_objects.mail import MailTemplateKind
from src.platform.ports.outbound.repositories.settings_repository import ISettingsRepository
from src.platform.ports.outbound.repositories.user_group_repository import IUserGroupRepository
from src.platform.ports.outbound.repositories.user_repository import IUserRepository
from src.platform.ports.outbound.unit_of_work import IUnitOfWork
from src.shared_kernel.domain.services.clock import now_utc
from src.trips.application.webhook_events import TRIP_REMINDER
from src.trips.domain.entities.trip import PlanItem
from src.trips.domain.entities.trip import Trip
from src.trips.domain.services.schedule import local_time
from src.trips.domain.value_objects.enums import BookingStatus
from src.trips.domain.value_objects.enums import ItemKind
from src.trips.domain.value_objects.enums import TripRole
from src.trips.ports.outbound.repositories.trip_repository import ITripRepository

log = logging.getLogger("tripmaker.reminders")

CANCEL_DAYS_AHEAD = 3
BOOK_DAYS_AHEAD = 14
# Reminders are remembered this long, well past every date they are about.
KEEP_SENT = timedelta(days=400)


class ReminderKind(StrEnum):
    CANCEL = "cancel"
    TO_BOOK = "to_book"
    CHECK_IN = "check_in"


_TEXTS: dict[str, dict[ReminderKind, str]] = {
    "en-GB": {
        ReminderKind.CANCEL: "{title}: free cancellation ends on {day}.",
        ReminderKind.TO_BOOK: "{title}: not booked yet, and it starts on {day}.",
        ReminderKind.CHECK_IN: "{title}: check-in is tomorrow, {day}.",
    }
}


@dataclass(frozen=True)
class Reminder:
    kind: ReminderKind
    item: PlanItem
    day: date

    @property
    def key(self) -> str:
        return f"{self.kind}:{self.item.public_id}:{self.day.isoformat()}"

    def text(self, locale: str) -> str:
        texts = _TEXTS.get(locale, _TEXTS[FALLBACK_LOCALE])
        # The ISO form reads the same in every language.
        return texts[self.kind].format(title=self.item.title, day=self.day.isoformat())


def due_reminders(trip: Trip, now: datetime) -> list[Reminder]:
    """What is due on the present day at the place of each item."""
    due: list[Reminder] = []
    for item in trip.items:
        today = local_time(trip, item, now).date()
        booking = item.booking
        if item.draft or (booking is not None and booking.status is BookingStatus.CANCELLED):
            continue
        if booking is not None and booking.cancel_until is not None:
            last = booking.cancel_until.date()
            if today <= last <= today + timedelta(days=CANCEL_DAYS_AHEAD):
                due.append(Reminder(ReminderKind.CANCEL, item, last))
        start = item.start_date
        if start is None:
            continue
        soon = today <= start <= today + timedelta(days=BOOK_DAYS_AHEAD)
        if booking is not None and booking.status is BookingStatus.TO_BOOK and soon:
            due.append(Reminder(ReminderKind.TO_BOOK, item, start))
        elif item.kind is ItemKind.STAY and start == today + timedelta(days=1):
            due.append(Reminder(ReminderKind.CHECK_IN, item, start))
    return due


class SendTripReminders:
    def __init__(
        self,
        *,
        trip_repo: ITripRepository,
        user_repo: IUserRepository,
        group_repo: IUserGroupRepository,
        settings_repo: ISettingsRepository,
        mailer: Mailer,
        webhooks: WebhookPublisher,
        uow: IUnitOfWork,
    ) -> None:
        self._trips = trip_repo
        self._users = user_repo
        self._groups = group_repo
        self._settings = settings_repo
        self._mailer = mailer
        self._webhooks = webhooks
        self._uow = uow

    async def run(self, now: datetime | None = None) -> int:
        """Sends what is due and returns how many reminders that were."""
        now = now or now_utc()
        sent = 0
        for trip in await self._trips.dated():
            fresh = [
                r
                for r in due_reminders(trip, now)
                if await self._trips.claim_reminder(trip.id, r.key, now)
            ]
            if not fresh:
                continue
            for reminder in fresh:
                await self._webhooks.publish(
                    TRIP_REMINDER.key,
                    {
                        "trip_id": str(trip.public_id),
                        "trip_title": trip.title,
                        "kind": reminder.kind.value,
                        "item_id": str(reminder.item.public_id),
                        "item_title": reminder.item.title,
                        "day": reminder.day.isoformat(),
                    },
                )
            # Committed before the mails, so a crash in between never sends
            # them a second time.
            await self._uow.commit()
            await self._mail(trip, fresh)
            sent += len(fresh)
        await self._trips.purge_reminders(now - KEEP_SENT)
        await self._uow.commit()
        return sent

    async def _recipients(self, trip: Trip) -> list[User]:
        members = [m for m in trip.members if m.accepted and m.role is not TripRole.VIEWER]
        ids = {m.user_id for m in members if m.user_id is not None}
        for group in await self._groups.get_many([m.group_id for m in members if m.group_id]):
            ids.update(group.member_ids)
        people = sorted(await self._users.get_many(ids), key=lambda u: u.id)
        return [
            u for u in people if u.is_active and u.reminders_by_mail and not u.is_service_account
        ]

    async def _mail(self, trip: Trip, reminders: list[Reminder]) -> None:
        if not (await self._settings.get_mail()).enabled:
            return
        for user in await self._recipients(trip):
            locale = user.language.value
            try:
                await self._mailer.send_template(
                    MailTemplateKind.TRIP_REMINDER,
                    to=user.email,
                    locale=locale,
                    context={
                        "full_name": user.full_name,
                        "trip": trip.title,
                        "reminders": [r.text(locale) for r in reminders],
                        "trip_url": self._mailer.link(f"/trips/{trip.public_id}"),
                    },
                )
            except Exception as exc:
                log.warning("A trip reminder could not be mailed: %s", type(exc).__name__)
