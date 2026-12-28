"""A place on the map. It is a value copied into the stop or plan item that
uses it, so a trip never depends on a search service staying available."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Place:
    name: str
    lat: float
    lon: float
    address: str = ""
    # ISO 3166-1 alpha-2, upper case, empty when unknown.
    country_code: str = ""
    # The IANA zone the place's local times are in, derived from the
    # coordinates; empty in the middle of an ocean.
    time_zone: str = ""
    # The service the place was found with and its id there, both empty for a
    # place entered by hand.
    provider: str = ""
    provider_id: str = ""
    # Left out of the map, such as the airport at home.
    hidden: bool = False

    @property
    def point(self) -> tuple[float, float]:
        """Longitude and latitude, the order GeoJSON uses."""
        return (self.lon, self.lat)
