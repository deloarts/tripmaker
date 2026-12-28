"""
Keeps private addresses out of the access log. A query holds what people
searched for and where, and the address of a public trip page holds the
secret of its link, so the log gets the path alone, with that secret masked.
"""

import logging
import re

_SHARE_TOKEN = re.compile(r"^(/api/v1/public/trips/)[^/]+")


def loggable_path(address: str) -> str:
    path = address.partition("?")[0]
    return _SHARE_TOKEN.sub(r"\1***", path)


class AccessLogFilter(logging.Filter):
    """Rewrites the records of uvicorn's access logger, whose arguments are
    the client, the method, the address, the HTTP version and the status."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.args, tuple) and len(record.args) == 5:
            client, method, address, version, status = record.args
            record.args = (client, method, loggable_path(str(address)), version, status)
        return True
