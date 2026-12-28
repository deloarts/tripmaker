from src.platform.domain.entities.settings import MapServiceSettings
from src.trips.adapters.outbound.external.openrouteservice import OpenRouteService
from src.trips.adapters.outbound.external.photon import Photon
from src.trips.adapters.outbound.external.valhalla import Valhalla
from src.trips.ports.outbound.map_services import IGeocoder
from src.trips.ports.outbound.map_services import IPlaceFinder
from src.trips.ports.outbound.map_services import IRouter


def _ors(settings: MapServiceSettings) -> OpenRouteService | None:
    if not settings.ors_api_key:
        return None
    return OpenRouteService(base_url=settings.ors_base_url, api_key=settings.ors_api_key)


class MapServiceFactory:
    """The adapters the settings name. A service that is named but lacks its
    key or address counts as not set up."""

    def geocoder(self, settings: MapServiceSettings) -> IGeocoder | None:
        if settings.geocoder == "openrouteservice":
            return _ors(settings)
        if settings.geocoder == "photon" and settings.photon_base_url:
            return Photon(base_url=settings.photon_base_url)
        return None

    def router(self, settings: MapServiceSettings) -> IRouter | None:
        if settings.router == "openrouteservice":
            return _ors(settings)
        if settings.router == "valhalla" and settings.valhalla_base_url:
            return Valhalla(base_url=settings.valhalla_base_url)
        return None

    def place_finder(self, settings: MapServiceSettings) -> IPlaceFinder | None:
        return _ors(settings) if settings.place_finder == "openrouteservice" else None
