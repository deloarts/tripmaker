"""The HTTP call every map service adapter shares: a short timeout, no
redirects, and one error for everything that can go wrong.

An administrator enters the addresses of self-hosted services, so every
request passes the webhook target guard first. A service on the home network
is normal, but loopback, link-local and cloud metadata addresses and the
stack's own services are refused, so the setting cannot be used to reach
them."""

from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any

import httpx

from src.platform.adapters.outbound.external.webhook.target_guard import WebhookTargetGuard
from src.platform.domain.exceptions import InvalidWebhookConfigurationError
from src.platform.infrastructure.logging.logger import log
from src.trips.domain.exceptions import MapServiceError

TIMEOUT_SECONDS = 12.0
# Names the software and where to read about it, but no person and no
# instance.
USER_AGENT = "Tripmaker (self-hosted; +https://github.com/deloarts/tripmaker)"


class RejectedRequestError(Exception):
    """The service understood the request and refused it (4xx)."""

    def __init__(self, status: int, body: Any) -> None:
        super().__init__(status)
        self.status = status
        self.body = body


class GuardedTransport(httpx.AsyncBaseTransport):
    """Sends a request only to an address the guard allows. It connects to
    the address that was checked, so a second lookup of the name cannot lead
    anywhere else."""

    def __init__(
        self,
        guard: WebhookTargetGuard | None = None,
        inner: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._guard = guard or WebhookTargetGuard()
        self._inner = inner or httpx.AsyncHTTPTransport()

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        try:
            target = await self._guard.resolve(
                str(request.url), allow_private=True, subject="map service"
            )
        except InvalidWebhookConfigurationError as exc:
            # The reason names the host, which only the log may show.
            log.warning("A map service was not asked: %s", exc)
            raise MapServiceError("The address of the map service cannot be used.") from exc
        request.extensions = {**request.extensions, "sni_hostname": target.host}
        *others, last = target.addresses
        # The Host header was set from the name and stays.
        for address in others:
            request.url = request.url.copy_with(host=address)
            try:
                return await self._inner.handle_async_request(request)
            except (httpx.ConnectError, httpx.ConnectTimeout):
                continue
        request.url = request.url.copy_with(host=last)
        return await self._inner.handle_async_request(request)

    async def aclose(self) -> None:
        await self._inner.aclose()


@contextmanager
def reading_answer() -> Iterator[None]:
    """An answer of another shape than expected counts as a failure of the
    service."""
    try:
        yield
    except (AttributeError, KeyError, IndexError, TypeError, ValueError) as exc:
        raise MapServiceError("The map service sent an unexpected answer.") from exc


async def fetch_json(
    method: str,
    url: str,
    *,
    params: dict[str, Any] | None = None,
    json: Any = None,
    headers: dict[str, str] | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> Any:
    try:
        async with httpx.AsyncClient(
            timeout=TIMEOUT_SECONDS, transport=transport or GuardedTransport()
        ) as client:
            response = await client.request(
                method,
                url,
                params=params,
                json=json,
                headers={"User-Agent": USER_AGENT, "Accept": "application/json", **(headers or {})},
            )
    except (httpx.HTTPError, httpx.InvalidURL) as exc:
        log.warning("A map service did not answer: %s", type(exc).__name__)
        raise MapServiceError("The map service did not answer. Try again later.") from exc
    if response.status_code == 401:
        raise MapServiceError("The map service refused the key.")
    if response.status_code == 403:
        # openrouteservice answers a used up daily quota like a wrong key.
        raise MapServiceError("The map service refused the key, or its daily quota is used up.")
    if response.status_code == 429:
        raise MapServiceError("The map service's quota is used up. Try again later.")
    if response.status_code >= 500 or response.is_redirect:
        raise MapServiceError("The map service has a problem. Try again later.")
    try:
        body = response.json()
    except ValueError as exc:
        raise MapServiceError("The map service sent an answer nobody can read.") from exc
    if response.status_code >= 400:
        raise RejectedRequestError(response.status_code, body)
    return body
