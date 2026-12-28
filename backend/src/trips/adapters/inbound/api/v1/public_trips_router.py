"""/api/v1/public/trips/{token}: a trip through its public link, and the map
types to draw it on. No session, no cookies, counted per client address."""

from fastapi import APIRouter
from fastapi import Depends
from fastapi import Response

from src.platform.adapters.inbound.api.rate_limit import limit_anonymous_requests
from src.trips.adapters.inbound.api.deps import get_manage_map_sources
from src.trips.adapters.inbound.api.deps import get_map_services
from src.trips.adapters.inbound.api.deps import get_read_public_trip
from src.trips.adapters.inbound.api.presenters import public_trip
from src.trips.adapters.inbound.api.schemas.map_schema import MapSourceResponse
from src.trips.adapters.inbound.api.schemas.trip_schema import PublicTripResponse
from src.trips.adapters.inbound.api.v1.maps_router import map_source_response
from src.trips.application.services.map_services import MapServices
from src.trips.application.use_cases.maps.manage_map_sources import ManageMapSources
from src.trips.application.use_cases.trips.public_trip import ReadPublicTrip

router = APIRouter(
    prefix="/trips", tags=["public"], dependencies=[Depends(limit_anonymous_requests)]
)


@router.get("/{token}", response_model=PublicTripResponse)
async def get_public_trip(
    token: str,
    response: Response,
    use_case: ReadPublicTrip = Depends(get_read_public_trip),
    maps: MapServices = Depends(get_map_services),
) -> PublicTripResponse:
    trip, share = await use_case.execute(token)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Robots-Tag"] = "noindex"
    answer = public_trip(trip, share)
    answer.credit = await maps.credit_for(trip)
    return answer


@router.get("/{token}/map-sources", response_model=list[MapSourceResponse])
async def get_public_map_sources(
    token: str,
    use_case: ReadPublicTrip = Depends(get_read_public_trip),
    sources: ManageMapSources = Depends(get_manage_map_sources),
) -> list[MapSourceResponse]:
    """Only a valid link opens them, since a map type may hold a key."""
    await use_case.execute(token)
    return [map_source_response(s) for s in await sources.list_enabled()]
