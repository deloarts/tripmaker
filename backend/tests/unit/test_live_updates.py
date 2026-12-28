"""The live updates over Redis: one connection for all streams of a process."""

import asyncio
import json
from typing import Any
from typing import cast

from redis.asyncio import Redis

from src.trips.adapters.outbound.external.live_updates import RedisLivePublisher
from src.trips.ports.outbound.live_publisher import trip_channel


class FakePubSub:
    def __init__(self, redis: "FakeRedis") -> None:
        self._redis = redis

    async def psubscribe(self, pattern: str) -> None:
        self._redis.patterns.append(pattern)

    async def get_message(self, **_: Any) -> dict[str, Any] | None:
        message = await self._redis.messages.get()
        if isinstance(message, Exception):
            raise message
        return message

    async def aclose(self) -> None:
        self._redis.closed += 1


class FakeRedis:
    def __init__(self) -> None:
        self.messages: asyncio.Queue[dict[str, Any] | Exception] = asyncio.Queue()
        self.patterns: list[str] = []
        self.closed = 0

    def pubsub(self) -> FakePubSub:
        return FakePubSub(self)

    async def publish(self, channel: str, data: str) -> None:
        self.messages.put_nowait({"channel": channel, "data": data})


async def test_many_streams_share_one_connection_and_hear_only_their_trip() -> None:
    redis = FakeRedis()
    live = RedisLivePublisher(cast(Redis, redis))
    streams = [live.subscribe(trip_channel(n % 2)) for n in range(60)]
    waiting = [asyncio.ensure_future(anext(s)) for s in streams]
    await asyncio.sleep(0)
    await live.publish(trip_channel(0), {"version": 2})
    await live.publish(trip_channel(1), {"version": 7})
    heard = await asyncio.wait_for(asyncio.gather(*waiting), timeout=2)
    assert [h["version"] for h in heard] == [2, 7] * 30
    assert redis.patterns == ["tripmaker:trip:*"]
    for stream in streams:
        await stream.aclose()  # type: ignore[attr-defined]
    await asyncio.sleep(0)
    assert redis.closed == 1

    # The next stream starts over.
    stream = live.subscribe(trip_channel(1))
    task = asyncio.ensure_future(anext(stream))
    await asyncio.sleep(0)
    redis.messages.put_nowait({"channel": trip_channel(1), "data": "not json"})
    redis.messages.put_nowait({"channel": trip_channel(1), "data": json.dumps({"version": 8})})
    assert await asyncio.wait_for(task, timeout=2) == {"version": 8}
    await stream.aclose()  # type: ignore[attr-defined]


async def test_a_lost_connection_ends_the_streams() -> None:
    redis = FakeRedis()
    live = RedisLivePublisher(cast(Redis, redis))
    task = asyncio.ensure_future(anext(live.subscribe(trip_channel(1)), None))
    await asyncio.sleep(0)
    redis.messages.put_nowait(ConnectionError())
    assert await asyncio.wait_for(task, timeout=2) is None
    assert redis.closed == 1
