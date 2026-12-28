"""The fixed vocabularies of a trip."""

from src.shared_kernel.domain.value_objects.value_enum import StrValueEnum


class TripStatus(StrValueEnum):
    IDEA = "idea"
    PLANNED = "planned"
    DONE = "done"


class DistanceUnit(StrValueEnum):
    KM = "km"
    MI = "mi"


class TripRole(StrValueEnum):
    """What a member may do. An owner also manages members, public links and
    the trip itself; an editor changes its content; a viewer only reads."""

    OWNER = "owner"
    EDITOR = "editor"
    VIEWER = "viewer"

    @property
    def rank(self) -> int:
        return {"viewer": 0, "editor": 1, "owner": 2}[self.value]


class LegMode(StrValueEnum):
    DRIVE = "drive"
    FERRY = "ferry"
    TRAIN = "train"
    FLIGHT = "flight"
    BIKE = "bike"
    WALK = "walk"

    @property
    def routable(self) -> bool:
        """Whether a routing service can compute it. The others follow no
        road, so their values are typed in."""
        return self in (LegMode.DRIVE, LegMode.BIKE, LegMode.WALK)


class LegSource(StrValueEnum):
    """Where a leg's distance and duration come from."""

    # A straight line between the stops: only the distance is known.
    STRAIGHT = "straight"
    ROUTED = "routed"
    TYPED = "typed"


class ItemKind(StrValueEnum):
    STAY = "stay"
    RENTAL = "rental"
    ACTIVITY = "activity"
    AREA = "area"
    FOOD = "food"
    TRANSPORT = "transport"
    NOTE = "note"


class BookingStatus(StrValueEnum):
    TO_BOOK = "to_book"
    BOOKED = "booked"
    CANCELLED = "cancelled"


class PaidState(StrValueEnum):
    UNPAID = "unpaid"
    DEPOSIT = "deposit"
    PAID = "paid"


class ListKind(StrValueEnum):
    PACKING = "packing"
    TODO = "todo"


class MapSourceKind(StrValueEnum):
    # The URL of a MapLibre style document.
    STYLE = "style"
    # An XYZ template with {z}, {x} and {y}.
    RASTER = "raster"
    # A WMS GetMap address with {bbox-epsg-3857}.
    WMS = "wms"
    # A single-file archive of vector or raster tiles.
    PMTILES = "pmtiles"


class MapSourceRole(StrValueEnum):
    BASE = "base"
    OVERLAY = "overlay"


class PlaceCategory(StrValueEnum):
    """What the search for places near a stop can look for."""

    HOTEL = "hotel"
    MOTEL = "motel"
    HOSTEL = "hostel"
    GUEST_HOUSE = "guest_house"
    APARTMENT = "apartment"
    CAMPSITE = "campsite"
    RESTAURANT = "restaurant"
    CAFE = "cafe"
    GROCERIES = "groceries"
    FUEL = "fuel"
    CHARGING = "charging"
    PARKING = "parking"
    CAR_RENTAL = "car_rental"
    SIGHT = "sight"
    VIEWPOINT = "viewpoint"
    MUSEUM = "museum"
    BEACH = "beach"
    ATM = "atm"


class MapService(StrValueEnum):
    """What the outside map services are asked for."""

    SEARCH = "search"
    ROUTES = "routes"
    PLACES = "places"


class RouteProblem(StrValueEnum):
    """Why a leg that should follow the road is still a straight line."""

    LIMIT = "limit"
    NO_ROUTE = "no_route"
    UNAVAILABLE = "unavailable"
