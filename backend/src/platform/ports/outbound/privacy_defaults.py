"""Who sees new trips, as the administrator set it. The settings repository
implements it; the trips package asks it whenever it makes a trip."""

from typing import Protocol

from src.platform.domain.entities.settings import PrivacySettings


class IPrivacyDefaults(Protocol):
    async def get_privacy(self) -> PrivacySettings: ...
