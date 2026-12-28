"""The errors of the trips package. Each inherits a semantic base from
Platform, which decides its HTTP status."""

from src.platform.domain.exceptions import BadRequestError
from src.platform.domain.exceptions import ConflictError
from src.platform.domain.exceptions import ForbiddenError
from src.platform.domain.exceptions import InvalidInputError
from src.platform.domain.exceptions import NotFoundError
from src.platform.domain.exceptions import ServiceUnavailableError


class TripNotFoundError(NotFoundError):
    """No trip with this id that the caller is a member of."""


class TripElementNotFoundError(NotFoundError):
    """The trip has no stop, leg, item, list or other element with this id."""


class TripRoleError(ForbiddenError):
    """The caller's role in the trip does not allow the action."""


class TripChangedError(ConflictError):
    """The trip changed since the caller loaded it, so the write is refused
    instead of overwriting somebody else's change."""


class InvalidTripError(InvalidInputError):
    """A value of a trip breaks a rule, such as an unknown currency."""


class LastOwnerError(ConflictError):
    """A trip keeps at least one owner."""


class MemberExistsError(ConflictError):
    """The person or group is a member already."""


class MapSourceNotFoundError(NotFoundError):
    """No map type with this id."""


class InvalidMapSourceError(InvalidInputError):
    """The address or the attribution of a map type is not usable."""


class LastBaseMapError(ConflictError):
    """At least one base map stays enabled, or the planner has no map."""


class MapServiceMissingError(BadRequestError):
    """No service is set up for this kind of request."""


class MapServiceError(ServiceUnavailableError):
    """The map service did not answer, refused the request or ran out of its
    quota."""


class NoRouteError(InvalidInputError):
    """The routing service knows no way between the points."""


class ShareNotFoundError(NotFoundError):
    """No public link with this token, or it was revoked or has expired."""


class PublicLinksDisabledError(ForbiddenError):
    """Public links are switched off for the instance."""


class InvalidGpxError(InvalidInputError):
    """The file is not a GPX document with at least one usable point."""


class InvalidTripFileError(InvalidInputError):
    """The file is no trip file of a known version, or a value in it breaks a
    rule of trips."""


class LastAdministratorError(ConflictError):
    """The only remaining administrator cannot delete their own account."""


class SelfDeletionConfirmationError(ForbiddenError):
    """The typed address or the proof of identity does not match."""
