"""
The languages of the interface and of text written per language (mail
templates, the banner, legal pages). The values are BCP 47 tags, the same
ones the frontend uses. A new language needs a member here, its built-in
texts (mail templates, alert titles) and a locale file in the frontend;
everything else follows this list.
"""

from src.shared_kernel.domain.value_objects.value_enum import StrValueEnum


class Language(StrValueEnum):
    EN_GB = "en-GB"


# What a text falls back to when a language has none.
FALLBACK_LOCALE = Language.EN_GB.value
CONTENT_LOCALES: frozenset[str] = frozenset(language.value for language in Language)


def match_locale(accept_language: str) -> str:
    """The language that fits an Accept-Language header best: the first
    listed tag whose primary language the app knows, else the fallback."""
    for part in accept_language.split(","):
        wanted = part.split(";")[0].strip().lower()
        for language in Language:
            if wanted and wanted.split("-")[0] == language.value.split("-")[0].lower():
                return language.value
    return FALLBACK_LOCALE
