"""The time zone of a point, looked up in polygons shipped with the
timezonefinder package, so no request leaves the server."""

from functools import cache

from timezonefinder import TimezoneFinder


@cache
def _finder() -> TimezoneFinder:
    # Reads its index on first use, which takes a moment and some memory.
    return TimezoneFinder()


class OfflineTimeZoneLookup:
    def zone_at(self, lat: float, lon: float) -> str:
        zone = _finder().timezone_at(lat=lat, lng=lon)
        # Zones of the open sea carry an offset and no name people know.
        return "" if zone is None or zone.startswith("Etc/") else zone
