"""A map type people can switch to. It is data, so an administrator adds
one without a new release."""

from dataclasses import dataclass

from src.shared_kernel.domain.entities.base import Entity
from src.trips.domain.value_objects.enums import MapSourceKind
from src.trips.domain.value_objects.enums import MapSourceRole


@dataclass(kw_only=True)
class MapSource(Entity):
    name: str
    kind: MapSourceKind
    role: MapSourceRole = MapSourceRole.BASE
    url: str
    # An optional variant for dark mode.
    url_dark: str = ""
    # Required for everything but a style, which carries its own.
    attribution: str = ""
    max_zoom: int = 19
    tile_size: int = 256
    # Replaces {key} in the URLs. Every browser sees it, so it has to be a key
    # the provider restricts to this site.
    api_key: str = ""
    # Whether the provider's terms permit downloading an area for offline use.
    allows_offline: bool = False
    enabled: bool = True
    sort_order: int = 0

    def resolved(self, url: str) -> str:
        return url.replace("{key}", self.api_key)
