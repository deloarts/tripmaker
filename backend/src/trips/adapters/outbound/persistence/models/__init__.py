"""Importing this package registers every table of the trips package."""

from src.trips.adapters.outbound.persistence.models.map_models import (
    MapAnswerModel as MapAnswerModel,
)
from src.trips.adapters.outbound.persistence.models.map_models import (
    MapSourceModel as MapSourceModel,
)
from src.trips.adapters.outbound.persistence.models.map_models import MapUsageModel as MapUsageModel
from src.trips.adapters.outbound.persistence.models.trip_models import TripModel as TripModel
