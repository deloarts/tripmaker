"""What a trip costs, summed per currency. Nothing is converted, since an
exchange rate would need a service and would change every day."""

from dataclasses import dataclass
from decimal import Decimal

from src.trips.domain.entities.trip import Trip
from src.trips.domain.value_objects.enums import BookingStatus
from src.trips.domain.value_objects.enums import PaidState


@dataclass
class CurrencyTotal:
    currency: str
    total: Decimal = Decimal(0)
    booked: Decimal = Decimal(0)
    paid: Decimal = Decimal(0)


def cost_totals(trip: Trip) -> list[CurrencyTotal]:
    """One entry per currency, the trip's own first. A cancelled booking
    costs nothing."""
    totals: dict[str, CurrencyTotal] = {}
    for item in trip.items:
        booking = item.booking
        if booking is None or booking.price is None or booking.status is BookingStatus.CANCELLED:
            continue
        currency = booking.currency or trip.currency
        total = totals.setdefault(currency, CurrencyTotal(currency))
        total.total += booking.price
        if booking.status is BookingStatus.BOOKED:
            total.booked += booking.price
        if booking.paid is PaidState.PAID:
            total.paid += booking.price
    return sorted(totals.values(), key=lambda t: (t.currency != trip.currency, t.currency))
