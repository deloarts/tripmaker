"""The uvicorn worker class gunicorn runs, with the server header off, the
proxy headers honoured for the trusted proxies only and private addresses
kept out of the access log."""

import logging
from typing import Any
from typing import ClassVar

from uvicorn_worker import UvicornWorker

from src.platform.infrastructure.logging.access_log import AccessLogFilter


class AppUvicornWorker(UvicornWorker):
    CONFIG_KWARGS: ClassVar[dict[str, Any]] = {
        "server_header": False,
        "proxy_headers": True,
    }

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        logging.getLogger("uvicorn.access").addFilter(AccessLogFilter())
