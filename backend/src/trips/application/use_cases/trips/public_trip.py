"""Reading a trip through its public link, without an account."""

from src.platform.ports.outbound.feature_switches import IFeatureSwitches
from src.shared_kernel.domain.services.clock import now_utc
from src.trips.domain.entities.trip import Trip
from src.trips.domain.entities.trip import TripShare
from src.trips.domain.exceptions import ShareNotFoundError
from src.trips.ports.outbound.repositories.trip_repository import ITripRepository


class ReadPublicTrip:
    def __init__(self, *, trip_repo: ITripRepository, features: IFeatureSwitches) -> None:
        self._trips = trip_repo
        self._features = features

    async def execute(self, token: str) -> tuple[Trip, TripShare]:
        """The trip and the link that opened it. The caller leaves out what
        the link does not include. A revoked, expired or unknown link and
        switched-off links all answer the same."""
        unknown = ShareNotFoundError("This link does not exist or is no longer valid.")
        if not (await self._features.get_features()).public_links:
            raise unknown
        trip = await self._trips.get_by_share_token(token)
        if trip is None:
            raise unknown
        share = next((s for s in trip.shares if s.token == token), None)
        if share is None or not share.is_live(now_utc()) or trip.draft:
            raise unknown
        return trip, share
