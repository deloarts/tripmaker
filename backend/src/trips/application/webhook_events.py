"""The webhook events of the trips package."""

from src.platform.domain.value_objects.webhook_event import WebhookEventType

TRIP_REMINDER = WebhookEventType(
    "trip.reminder",
    "A planned trip needs attention: a free cancellation ends, a booking is still open or a "
    "check-in is tomorrow.",
)
