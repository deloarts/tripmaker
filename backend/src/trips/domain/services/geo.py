"""Small geographic calculations, without any service."""

from itertools import pairwise
from math import asin
from math import cos
from math import radians
from math import sin
from math import sqrt

_EARTH_RADIUS_M = 6_371_008.8

type Point = tuple[float, float]


def distance_m(a: Point, b: Point) -> int:
    """The great-circle distance between two (longitude, latitude) points."""
    lon1, lat1, lon2, lat2 = map(radians, (*a, *b))
    h = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lon2 - lon1) / 2) ** 2
    return round(2 * _EARTH_RADIUS_M * asin(min(1.0, sqrt(h))))


def path_length_m(points: list[Point]) -> int:
    return sum(distance_m(a, b) for a, b in pairwise(points))


def simplify(points: list[list[float]], tolerance_deg: float) -> list[list[float]]:
    """Fewer points for the same visible line (Ramer, Douglas and Peucker),
    since a route across a continent arrives with tens of thousands."""
    if len(points) < 3:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        first, last = stack.pop()
        x1, y1 = points[first][0], points[first][1]
        dx, dy = points[last][0] - x1, points[last][1] - y1
        length = sqrt(dx * dx + dy * dy)
        farthest, index = 0.0, 0
        for i in range(first + 1, last):
            px, py = points[i][0] - x1, points[i][1] - y1
            off = abs(dx * py - dy * px) / length if length else sqrt(px * px + py * py)
            if off > farthest:
                farthest, index = off, i
        if farthest > tolerance_deg:
            keep[index] = True
            stack.extend(((first, index), (index, last)))
    return [p for p, kept in zip(points, keep, strict=True) if kept]
