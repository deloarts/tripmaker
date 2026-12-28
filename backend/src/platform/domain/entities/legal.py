"""
A published version of a legal page: the imprint or the privacy statement,
with its text per content locale. Versions are never edited; publishing
creates the next one. A new privacy statement version asks every user to
acknowledge it again before they can go on using the app.
"""

from dataclasses import dataclass
from dataclasses import field
from datetime import datetime

from src.shared_kernel.domain.entities.base import Entity
from src.shared_kernel.domain.value_objects.value_enum import StrValueEnum


class LegalKind(StrValueEnum):
    IMPRINT = "imprint"
    PRIVACY = "privacy"


@dataclass(kw_only=True)
class LegalVersion(Entity):
    kind: LegalKind
    version: int
    # Markdown per content locale.
    texts: dict[str, str] = field(default_factory=dict)
    published_at: datetime
    published_by_id: int | None = None
