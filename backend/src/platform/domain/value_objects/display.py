"""How the instance shows units, dates and times by default. Each user's
own language still decides the words; these decide the formats."""

from src.shared_kernel.domain.value_objects.value_enum import StrValueEnum


class UnitSystem(StrValueEnum):
    # Kilometres and metres.
    METRIC = "metric"
    # Miles and feet.
    IMPERIAL = "imperial"


class DateFormat(StrValueEnum):
    # 21.11.2026
    DMY_DOT = "dd.mm.yyyy"
    # 21/11/2026
    DMY_SLASH = "dd/mm/yyyy"
    # 2026-11-21
    ISO = "yyyy-mm-dd"
    # 11/21/2026
    MDY_SLASH = "mm/dd/yyyy"


class TimeFormat(StrValueEnum):
    H24 = "24h"
    H12 = "12h"


class Weekday(StrValueEnum):
    MONDAY = "monday"
    SATURDAY = "saturday"
    SUNDAY = "sunday"


class BannerSeverity(StrValueEnum):
    INFO = "info"
    WARNING = "warning"
    CRITICAL = "critical"
