"""Pushing a change to every open view of a trip, such as the same trip on
two phones."""

from collections.abc import AsyncIterator
from typing import Any
from typing import Protocol


class ILivePublisher(Protocol):
    async def publish(self, channel: str, event: dict[str, Any]) -> None: ...


class ILiveSubscriber(Protocol):
    def subscribe(self, channel: str) -> AsyncIterator[dict[str, Any]]: ...


class ILiveChannel(ILivePublisher, ILiveSubscriber, Protocol):
    """Both sides of the live channel, as one adapter provides them."""


TRIP_CHANNELS = "tripmaker:trip:"


def trip_channel(trip_public_id: object) -> str:
    return f"{TRIP_CHANNELS}{trip_public_id}"
