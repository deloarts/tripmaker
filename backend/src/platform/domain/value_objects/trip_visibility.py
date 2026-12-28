"""Who sees a trip besides its members. The settings hold the default for new
trips, so it lives next to them rather than in the trips package."""

from src.shared_kernel.domain.value_objects.value_enum import StrValueEnum


class TripVisibility(StrValueEnum):
    # Nobody else, administrators included.
    PRIVATE = "private"
    # Everybody who is signed in, to look at only.
    INSTANCE = "instance"
