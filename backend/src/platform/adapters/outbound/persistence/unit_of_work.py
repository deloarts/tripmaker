"""Thin wrapper around an AsyncSession for commit and rollback control. A
constraint violation at commit is translated into the port's own error, so
the application layer never sees SQLAlchemy."""

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.platform.ports.outbound.unit_of_work import ConstraintViolationError


def violated_constraint(exc: IntegrityError) -> str:
    """The name of the constraint, for the log. The database's own message
    quotes the values of the row, such as an e-mail address."""
    diagnosis = getattr(exc.orig, "diag", None)
    return getattr(diagnosis, "constraint_name", None) or "unnamed"


class SqlAlchemyUnitOfWork:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def commit(self) -> None:
        try:
            await self._session.commit()
        except IntegrityError as exc:
            await self._session.rollback()
            raise ConstraintViolationError(violated_constraint(exc)) from exc

    async def rollback(self) -> None:
        await self._session.rollback()
