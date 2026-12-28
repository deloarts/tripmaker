"""GPX 1.1, the format navigation devices and hiking apps exchange."""

from dataclasses import dataclass
from xml.etree import ElementTree
from xml.sax.saxutils import escape

from src.trips.domain.entities.trip import Trip
from src.trips.domain.exceptions import InvalidGpxError

MAX_POINTS = 200


@dataclass(frozen=True)
class GpxPoint:
    name: str
    lat: float
    lon: float
    note: str = ""


def _text(element: ElementTree.Element, name: str) -> str:
    child = element.find(f"{{*}}{name}")
    return (child.text or "").strip() if child is not None else ""


def read_gpx(data: bytes) -> list[GpxPoint]:
    """The waypoints of the file, else the points of its routes, else the
    ends of its tracks, which have far too many points to be stops."""
    # A GPX file needs no document type, and entities declared in one could
    # expand without end.
    if b"<!DOCTYPE" in data or b"<!ENTITY" in data or b"\x00" in data:
        raise InvalidGpxError("The file is not a plain GPX document.")
    try:
        root = ElementTree.fromstring(data)
    except ElementTree.ParseError as exc:
        raise InvalidGpxError("The file is not a GPX document.") from exc
    found = root.findall("{*}wpt") or root.findall("{*}rte/{*}rtept")
    if not found:
        for track in root.findall("{*}trk"):
            points = track.findall("{*}trkseg/{*}trkpt")
            found.extend([points[0], points[-1]] if len(points) > 1 else points)
    if not found or len(found) > MAX_POINTS:
        raise InvalidGpxError(f"The file needs between 1 and {MAX_POINTS} points.")
    try:
        result = [
            GpxPoint(
                name=_text(p, "name")[:200],
                lat=float(p.attrib["lat"]),
                lon=float(p.attrib["lon"]),
                note=_text(p, "desc")[:5000],
            )
            for p in found
        ]
    except (KeyError, ValueError) as exc:
        raise InvalidGpxError("A point in the file has no position.") from exc
    if any(not (-90 <= p.lat <= 90 and -180 <= p.lon <= 180) for p in result):
        raise InvalidGpxError("A point in the file is not on the map.")
    return result


def _xml(text: str) -> str:
    """Escaped, without the control characters XML 1.0 forbids."""
    return escape("".join(c for c in text if c >= " " or c in "\t\n\r"))


def write_gpx(trip: Trip) -> str:
    """The stops and located items as waypoints and the legs as one track."""
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<gpx version="1.1" creator="tripmaker" xmlns="http://www.topografix.com/GPX/1/1">',
        f"  <metadata><name>{_xml(trip.title)}</name></metadata>",
    ]
    points = [(s.place, s.place.name, s.note) for s in trip.stops]
    points += [(i.place, i.title, i.note) for i in trip.items if i.place is not None]
    for place, name, note in points:
        lines.append(f'  <wpt lat="{place.lat}" lon="{place.lon}">')
        lines.append(f"    <name>{_xml(name)}</name>")
        if note:
            lines.append(f"    <desc>{_xml(note)}</desc>")
        lines.append("  </wpt>")
    if trip.legs:
        lines.append(f"  <trk><name>{_xml(trip.title)}</name>")
        for leg in trip.legs:
            lines.append("    <trkseg>")
            lines.extend(f'      <trkpt lat="{lat}" lon="{lon}"/>' for lon, lat in leg.geometry)
            lines.append("    </trkseg>")
        lines.append("  </trk>")
    lines.append("</gpx>")
    return "\n".join(lines) + "\n"
