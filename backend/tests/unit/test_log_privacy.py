"""Personal data and secrets stay out of the logs."""

import logging
from types import SimpleNamespace

import pytest
from sqlalchemy.exc import IntegrityError

from src.platform.adapters.outbound.persistence.unit_of_work import violated_constraint
from src.platform.infrastructure.logging.access_log import AccessLogFilter


@pytest.mark.parametrize(
    ("address", "logged"),
    [
        ("/api/v1/web/maps/search?q=Baker%20Street&lat=51.5", "/api/v1/web/maps/search"),
        ("/api/v1/public/trips/s3cret", "/api/v1/public/trips/***"),
        ("/api/v1/public/trips/s3cret/map-sources", "/api/v1/public/trips/***/map-sources"),
        ("/api/v1/web/trips/1", "/api/v1/web/trips/1"),
    ],
)
def test_the_access_log_shows_neither_queries_nor_share_tokens(address: str, logged: str) -> None:
    line = '%s - "%s %s HTTP/%s" %d'
    args = ("10.0.0.1", "GET", address, "1.1", 200)
    record = logging.LogRecord("uvicorn.access", logging.INFO, "", 0, line, args, None)
    assert AccessLogFilter().filter(record)
    assert record.getMessage() == f'10.0.0.1 - "GET {logged} HTTP/1.1" 200'


def test_a_violated_constraint_is_logged_by_name_only() -> None:
    class Refused(Exception):
        diag = SimpleNamespace(constraint_name="uq_users_email")

    error = IntegrityError("INSERT", {}, Refused("Key (email)=(anna@example.com) exists"))
    assert violated_constraint(error) == "uq_users_email"
    assert violated_constraint(IntegrityError("INSERT", {}, Exception("anna@example.com"))) == (
        "unnamed"
    )
