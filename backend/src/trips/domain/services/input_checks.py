"""What a value somebody enters for a trip must look like."""

from src.trips.domain.exceptions import InvalidTripError


def currency_code(value: str, *, fallback: str = "") -> str:
    """An ISO 4217 code by its form. The list of codes changes, so the
    frontend offers the ones the browser knows."""
    code = value.strip().upper() or fallback
    if len(code) != 3 or not code.isascii() or not code.isalpha():
        raise InvalidTripError("The currency must be a three-letter code.")
    return code


def web_address(value: str) -> str:
    url = value.strip()
    if url and not url.lower().startswith(("https://", "http://")):
        raise InvalidTripError("The link must start with https:// or http://.")
    return url


def check_coordinates(lat: float, lon: float) -> None:
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise InvalidTripError("The coordinates are not on the map.")
