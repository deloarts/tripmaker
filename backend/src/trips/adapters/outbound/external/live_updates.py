"""
Live updates over Redis pub/sub: a change to a trip is published on the
trip's channel, and every open stream of that trip, in any worker process,
receives it. The in-memory variant serves the test suite and a single
process.
"""

import asyncio
import json
from collections import defaultdict
from collections.abc import AsyncIterator
from typing import Any

from redis.asyncio import Redis

from src.platform.infrastructure.logging.logger import log
from src.trips.ports.outbound.live_publisher import TRIP_CHANNELS


class RedisLivePublisher:
    """All open streams of a process share one connection to Redis, which
    hears every trip and hands each event to the streams of that trip. With a
    connection each, a few dozen open tabs would use up the pool that signing
    in and the request limits need as well."""

    def __init__(self, redis: Redis) -> None:
        self._redis = redis
        # None ends a stream, whose browser then connects again and refetches.
        self._queues: dict[str, set[asyncio.Queue[dict[str, Any] | None]]] = defaultdict(set)
        self._reader: asyncio.Task[None] | None = None

    async def publish(self, channel: str, event: dict[str, Any]) -> None:
        try:
            await self._redis.publish(channel, json.dumps(event))
        except Exception as exc:
            # A missed signal only delays the other screens until they
            # refetch; it must never fail the change itself.
            log.warning("Could not publish a live update: %s", type(exc).__name__)

    async def subscribe(self, channel: str) -> AsyncIterator[dict[str, Any]]:
        queue: asyncio.Queue[dict[str, Any] | None] = asyncio.Queue()
        self._queues[channel].add(queue)
        if self._reader is None:
            self._reader = asyncio.create_task(self._read())
        try:
            while (event := await queue.get()) is not None:
                yield event
        finally:
            self._queues[channel].discard(queue)
            if not self._queues[channel]:
                del self._queues[channel]
            if not self._queues and self._reader is not None:
                self._reader.cancel()
                self._reader = None

    async def _read(self) -> None:
        pubsub = self._redis.pubsub()
        try:
            await pubsub.psubscribe(f"{TRIP_CHANNELS}*")
            while True:
                message = await pubsub.get_message(ignore_subscribe_messages=True, timeout=1.0)
                if message is None:
                    await asyncio.sleep(0)
                    continue
                try:
                    event = json.loads(message["data"])
                except (TypeError, ValueError):
                    continue
                for queue in self._queues.get(message["channel"], ()):
                    queue.put_nowait(event)
        except Exception as exc:
            log.warning("The live updates lost their connection: %s", type(exc).__name__)
            self._reader = None
            for queues in self._queues.values():
                for queue in queues:
                    queue.put_nowait(None)
        finally:
            await pubsub.aclose()


class InMemoryLivePublisher:
    """Delivers to subscribers of the same process and remembers every event,
    so tests can assert on what was published."""

    def __init__(self) -> None:
        self.published: list[tuple[str, dict[str, Any]]] = []
        self._queues: dict[str, list[asyncio.Queue[dict[str, Any]]]] = defaultdict(list)

    async def publish(self, channel: str, event: dict[str, Any]) -> None:
        self.published.append((channel, event))
        for queue in self._queues.get(channel, []):
            queue.put_nowait(event)

    async def subscribe(self, channel: str) -> AsyncIterator[dict[str, Any]]:
        queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue()
        self._queues[channel].append(queue)
        try:
            while True:
                yield await queue.get()
        finally:
            self._queues[channel].remove(queue)
