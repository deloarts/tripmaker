"""Whether a whole feature is switched on, for any package to check. The
settings repository implements it; the trips package checks public
links through it."""

from typing import Protocol

from src.platform.domain.entities.settings import FeatureSettings


class IFeatureSwitches(Protocol):
    async def get_features(self) -> FeatureSettings: ...
