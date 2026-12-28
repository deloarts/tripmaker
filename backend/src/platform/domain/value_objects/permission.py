"""Canonical permission strings. Using these instead of literals turns
typos into import-time errors.

Reading a trip needs no permission: its members see it. Permissions are
granted directly to a user or through the groups they belong to; there are
no denials."""

from typing import ClassVar


class Permission:
    # Settings. Reading them needs a permission of its own, since they hold
    # the mail server and the security policy.
    READ_SETTINGS = "read:settings"
    WRITE_SETTINGS = "write:settings"

    # Accounts. There is no open sign-up: an administrator with write:users
    # creates every account, edits, deactivates and deletes it, resets its
    # second factor and signs it out everywhere.
    WRITE_USERS = "write:users"

    # Groups: freely named permission bundles. Write covers creating,
    # renaming, deleting and changing members and permissions.
    WRITE_GROUPS = "write:groups"

    # The instance-wide security log. Every user always sees their own.
    READ_SECURITY_LOG = "read:security_log"

    # Creating trips. What somebody may do with a trip then follows from
    # their role in it. There is no permission over everybody's trips: a
    # trip is private to its members, administrators included.
    WRITE_TRIPS = "write:trips"

    # Connecting an AI agent through the MCP surface with a personal access
    # token or an API key. The agent still needs the permissions of each
    # tool it calls, such as write:trips to change a trip.
    USE_MCP = "use:mcp"

    # Personal access tokens: a user's own scoped bearer tokens, which act
    # as that user with a subset of their permissions.
    WRITE_PAT = "write:pat"

    # API keys: admin-issued credentials for a separate service account
    # with its own permission set, capped at the creator's permissions.
    MANAGE_API_KEYS = "manage:api_keys"

    ALL: ClassVar[list[str]] = [
        READ_SETTINGS,
        WRITE_SETTINGS,
        WRITE_USERS,
        WRITE_GROUPS,
        READ_SECURITY_LOG,
        WRITE_TRIPS,
        USE_MCP,
        WRITE_PAT,
        MANAGE_API_KEYS,
    ]
