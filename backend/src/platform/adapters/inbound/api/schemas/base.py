"""The base every API schema inherits: unknown fields are refused, so a
typo in a request is an error instead of a silent no-op."""

from typing import Any

from pydantic import BaseModel
from pydantic import ConfigDict
from pydantic import model_validator


def _holds_nul(value: Any) -> bool:
    if isinstance(value, str):
        return "\0" in value
    if isinstance(value, dict):
        return any(_holds_nul(v) for v in value.values())
    return isinstance(value, list) and any(isinstance(v, str) and "\0" in v for v in value)


class RequestSchema(BaseModel):
    model_config = ConfigDict(extra="forbid")

    @model_validator(mode="before")
    @classmethod
    def _refuse_nul(cls, data: Any) -> Any:
        """Postgres stores no NUL character, and no text needs one."""
        if isinstance(data, dict) and _holds_nul(data):
            raise ValueError("Text must not contain a NUL character.")
        return data


class ResponseSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Page[T](ResponseSchema):
    items: list[T]
    total: int
