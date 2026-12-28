"""/api/v1/web/maps: the map types, and place search and routing through the
services the administrator set up. The browser never calls a service
itself; only the map tiles come straight from their providers."""

from typing import Annotated

from fastapi import APIRouter
from fastapi import Depends
from fastapi import Query
from fastapi import status

from src.platform.adapters.inbound.api.auth_deps import get_current_user
from src.platform.adapters.inbound.api.auth_deps import get_request_context
from src.platform.adapters.inbound.api.auth_deps import require_permission
from src.platform.application.dto.context import RequestContext
from src.platform.domain.entities.user import User
from src.platform.domain.exceptions import DomainError
from src.platform.domain.value_objects.permission import Permission
from src.trips.adapters.inbound.api.deps import get_manage_map_sources
from src.trips.adapters.inbound.api.deps import get_map_services
from src.trips.adapters.inbound.api.deps import get_trip_editor
from src.trips.adapters.inbound.api.schemas.map_schema import FoundPlaceResponse
from src.trips.adapters.inbound.api.schemas.map_schema import MapCapabilitiesResponse
from src.trips.adapters.inbound.api.schemas.map_schema import MapServiceTestResponse
from src.trips.adapters.inbound.api.schemas.map_schema import MapSourceAdminResponse
from src.trips.adapters.inbound.api.schemas.map_schema import MapSourceOrderRequest
from src.trips.adapters.inbound.api.schemas.map_schema import MapSourceRequest
from src.trips.adapters.inbound.api.schemas.map_schema import MapSourceResponse
from src.trips.adapters.inbound.api.schemas.map_schema import MapUsageResponse
from src.trips.adapters.inbound.api.schemas.map_schema import RouteRequest
from src.trips.adapters.inbound.api.schemas.map_schema import RouteResponse
from src.trips.application.services.map_services import MapServices
from src.trips.application.services.trip_editor import TripEditor
from src.trips.application.use_cases.maps.manage_map_sources import ManageMapSources
from src.trips.application.use_cases.maps.manage_map_sources import MapSourceCommand
from src.trips.domain.entities.map_source import MapSource
from src.trips.domain.value_objects.enums import LegMode
from src.trips.domain.value_objects.enums import MapService
from src.trips.domain.value_objects.enums import PlaceCategory

router = APIRouter(prefix="/maps", tags=["maps"])

_write = require_permission(Permission.WRITE_SETTINGS)
_read = require_permission(Permission.READ_SETTINGS)


def map_source_response(source: MapSource) -> MapSourceResponse:
    return MapSourceResponse(
        id=source.public_id,
        name=source.name,
        kind=source.kind,
        role=source.role,
        url=source.resolved(source.url),
        url_dark=source.resolved(source.url_dark),
        attribution=source.attribution,
        max_zoom=source.max_zoom,
        tile_size=source.tile_size,
        allows_offline=source.allows_offline,
    )


def _admin(source: MapSource) -> MapSourceAdminResponse:
    values = map_source_response(source).model_dump() | {
        "url": source.url,
        "url_dark": source.url_dark,
    }
    return MapSourceAdminResponse(**values, api_key=source.api_key, enabled=source.enabled)


# -- Map types ---------------------------------------------------------


@router.get("/sources", response_model=list[MapSourceResponse])
async def list_map_sources(
    _user: User = Depends(get_current_user),
    use_case: ManageMapSources = Depends(get_manage_map_sources),
) -> list[MapSourceResponse]:
    """The enabled map types in the order of the switcher."""
    return [map_source_response(s) for s in await use_case.list_enabled()]


@router.get("/admin/sources", response_model=list[MapSourceAdminResponse])
async def list_all_map_sources(
    _user: User = Depends(_read),
    use_case: ManageMapSources = Depends(get_manage_map_sources),
) -> list[MapSourceAdminResponse]:
    return [_admin(s) for s in await use_case.list_all()]


@router.post(
    "/admin/sources", response_model=MapSourceAdminResponse, status_code=status.HTTP_201_CREATED
)
async def create_map_source(
    body: MapSourceRequest,
    user: User = Depends(_write),
    context: RequestContext = Depends(get_request_context),
    use_case: ManageMapSources = Depends(get_manage_map_sources),
) -> MapSourceAdminResponse:
    return _admin(
        await use_case.create(user, MapSourceCommand(**body.model_dump()), context=context)
    )


@router.put("/admin/sources/order", response_model=list[MapSourceAdminResponse])
async def order_map_sources(
    body: MapSourceOrderRequest,
    user: User = Depends(_write),
    context: RequestContext = Depends(get_request_context),
    use_case: ManageMapSources = Depends(get_manage_map_sources),
) -> list[MapSourceAdminResponse]:
    """The first enabled base map is what everybody starts with."""
    return [
        _admin(s) for s in await use_case.reorder(user, [str(i) for i in body.ids], context=context)
    ]


@router.put("/admin/sources/{source_id}", response_model=MapSourceAdminResponse)
async def update_map_source(
    source_id: str,
    body: MapSourceRequest,
    user: User = Depends(_write),
    context: RequestContext = Depends(get_request_context),
    use_case: ManageMapSources = Depends(get_manage_map_sources),
) -> MapSourceAdminResponse:
    return _admin(
        await use_case.update(
            user, source_id, MapSourceCommand(**body.model_dump()), context=context
        )
    )


@router.delete("/admin/sources/{source_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_map_source(
    source_id: str,
    user: User = Depends(_write),
    context: RequestContext = Depends(get_request_context),
    use_case: ManageMapSources = Depends(get_manage_map_sources),
) -> None:
    await use_case.delete(user, source_id, context=context)


# -- Services ----------------------------------------------------------


@router.get("/capabilities", response_model=MapCapabilitiesResponse)
async def map_capabilities(
    _user: User = Depends(get_current_user), maps: MapServices = Depends(get_map_services)
) -> MapCapabilitiesResponse:
    return MapCapabilitiesResponse(**await maps.available(), credit=await maps.credit())


@router.get("/admin/usage", response_model=MapUsageResponse)
async def map_usage(
    _user: User = Depends(_read), maps: MapServices = Depends(get_map_services)
) -> MapUsageResponse:
    return MapUsageResponse(**await maps.usage_today())


@router.post("/admin/test", response_model=MapServiceTestResponse)
async def test_map_services(
    user: User = Depends(_write), maps: MapServices = Depends(get_map_services)
) -> MapServiceTestResponse:
    """Asks every configured service one small question, past the cache."""
    available = await maps.available()
    vienna, bratislava = (16.3725, 48.2084), (17.1067, 48.1439)
    result: dict[str, str | None] = {
        MapService.SEARCH: None,
        MapService.ROUTES: None,
        MapService.PLACES: None,
    }
    for service in MapService:
        if not available[service]:
            continue
        try:
            if service == MapService.SEARCH:
                await maps.search(user, "Vienna", limit=1, near=None, fresh=True)
            elif service == MapService.ROUTES:
                await maps.route(user, [vienna, bratislava], LegMode.DRIVE, fresh=True)
            else:
                await maps.places(
                    user,
                    [vienna],
                    radius_m=500,
                    categories=[PlaceCategory.HOTEL],
                    limit=1,
                    fresh=True,
                )
            result[service] = "ok"
        except DomainError as exc:
            result[service] = str(exc)
    return MapServiceTestResponse(**result)


@router.get("/search", response_model=list[FoundPlaceResponse])
async def search_places(
    q: str = Query(min_length=3, max_length=200),
    lat: float | None = Query(None, ge=-90, le=90),
    lon: float | None = Query(None, ge=-180, le=180),
    limit: int = Query(8, ge=1, le=20),
    user: User = Depends(get_current_user),
    maps: MapServices = Depends(get_map_services),
) -> list[FoundPlaceResponse]:
    """Places by name or address; those near `lat` and `lon` come first."""
    near = (lon, lat) if lat is not None and lon is not None else None
    found = await maps.search(user, q, limit=limit, near=near)
    return [FoundPlaceResponse.model_validate(p) for p in found]


@router.get("/reverse", response_model=FoundPlaceResponse | None)
async def reverse_geocode(
    lat: float = Query(ge=-90, le=90),
    lon: float = Query(ge=-180, le=180),
    user: User = Depends(get_current_user),
    maps: MapServices = Depends(get_map_services),
) -> FoundPlaceResponse | None:
    """What is at the point, null when nothing is known there."""
    found = await maps.reverse(user, (lon, lat))
    return FoundPlaceResponse.model_validate(found) if found else None


@router.post("/route", response_model=RouteResponse)
async def compute_route(
    body: RouteRequest,
    user: User = Depends(get_current_user),
    maps: MapServices = Depends(get_map_services),
) -> RouteResponse:
    """The road through the points, such as the round of one day. It is only
    answered, never stored in a trip."""
    points = [(p.lon, p.lat) for p in body.points]
    return RouteResponse.model_validate(await maps.route(user, points, body.mode))


@router.get("/places", response_model=list[FoundPlaceResponse])
async def find_places(
    category: Annotated[list[PlaceCategory], Query(min_length=1, max_length=8)],
    lat: float | None = Query(None, ge=-90, le=90),
    lon: float | None = Query(None, ge=-180, le=180),
    trip_id: str | None = Query(None, description="With `leg_id`: search along this leg."),
    leg_id: str | None = Query(None),
    radius_m: int = Query(2000, ge=100, le=2000),
    limit: int = Query(50, ge=1, le=200),
    user: User = Depends(get_current_user),
    maps: MapServices = Depends(get_map_services),
    editor: TripEditor = Depends(get_trip_editor),
) -> list[FoundPlaceResponse]:
    """Places around a point, or along a leg of a trip the user is in."""
    if trip_id is not None and leg_id is not None:
        leg = (await editor.read(user, trip_id)).leg(leg_id)
        line = [(p[0], p[1]) for p in leg.geometry]
    elif lat is not None and lon is not None:
        line = [(lon, lat)]
    else:
        line = []
    if not line:
        return []
    found = await maps.places(user, line, radius_m=radius_m, categories=category, limit=limit)
    return [FoundPlaceResponse.model_validate(p) for p in found]
