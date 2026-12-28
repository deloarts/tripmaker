from datetime import date
from datetime import datetime
from datetime import time
from decimal import Decimal
from typing import Any

from sqlalchemy import JSON
from sqlalchemy import Boolean
from sqlalchemy import CheckConstraint
from sqlalchemy import Date
from sqlalchemy import DateTime
from sqlalchemy import ForeignKey
from sqlalchemy import Integer
from sqlalchemy import Numeric
from sqlalchemy import String
from sqlalchemy import Text
from sqlalchemy import Time
from sqlalchemy import UniqueConstraint
from sqlalchemy.orm import Mapped
from sqlalchemy.orm import mapped_column

from src.platform.adapters.outbound.persistence.models.base import Base
from src.platform.adapters.outbound.persistence.models.base import PublicIdMixin
from src.platform.adapters.outbound.persistence.types import UtcDateTime


class TripModel(PublicIdMixin, Base):
    __tablename__ = "trips"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    cover_file_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("stored_files.id", ondelete="SET NULL"), nullable=True, index=True
    )
    start_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    distance_unit: Mapped[str] = mapped_column(String(8), nullable=False)
    daily_drive_limit_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[str] = mapped_column(String(16), nullable=False)
    archived: Mapped[bool] = mapped_column(Boolean, nullable=False)
    # Who sees it besides its members: private or instance.
    visibility: Mapped[str] = mapped_column(String(16), nullable=False, server_default="private")
    draft: Mapped[bool] = mapped_column(Boolean, nullable=False)
    # Counts every change; a write names the version it is based on.
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    created: Mapped[datetime] = mapped_column(UtcDateTime, nullable=False)
    changed: Mapped[datetime] = mapped_column(UtcDateTime, nullable=False)


class TripMemberModel(PublicIdMixin, Base):
    __tablename__ = "trip_members"
    __table_args__ = (
        UniqueConstraint("trip_id", "user_id", name="uq_trip_members_trip_user"),
        UniqueConstraint("trip_id", "group_id", name="uq_trip_members_trip_group"),
        CheckConstraint("(user_id IS NULL) <> (group_id IS NULL)", name="one_subject"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    trip_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True
    )
    group_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("user_groups.id", ondelete="CASCADE"), nullable=True, index=True
    )
    role: Mapped[str] = mapped_column(String(16), nullable=False)
    accepted: Mapped[bool] = mapped_column(Boolean, nullable=False)
    invited_by_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    created: Mapped[datetime] = mapped_column(UtcDateTime, nullable=False)


class StopModel(PublicIdMixin, Base):
    __tablename__ = "trip_stops"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    trip_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True
    )
    position: Mapped[int] = mapped_column(Integer, nullable=False)
    # The place as a value, see domain/value_objects/place.py.
    place: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    nights: Mapped[int] = mapped_column(Integer, nullable=False)
    arrival_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    # Local times at the stop, never converted to UTC.
    arrival_time: Mapped[time | None] = mapped_column(Time, nullable=True)
    departure_time: Mapped[time | None] = mapped_column(Time, nullable=True)
    note: Mapped[str] = mapped_column(Text, nullable=False)


class LegModel(PublicIdMixin, Base):
    __tablename__ = "trip_legs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    trip_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True
    )
    from_stop_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("trip_stops.id", ondelete="CASCADE"), nullable=False, index=True
    )
    to_stop_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("trip_stops.id", ondelete="CASCADE"), nullable=False, index=True
    )
    mode: Mapped[str] = mapped_column(String(16), nullable=False)
    source: Mapped[str] = mapped_column(String(16), nullable=False)
    provider: Mapped[str] = mapped_column(String(32), nullable=False, server_default="")
    distance_m: Mapped[int | None] = mapped_column(Integer, nullable=True)
    duration_s: Mapped[int | None] = mapped_column(Integer, nullable=True)
    days: Mapped[int] = mapped_column(Integer, nullable=False)
    # Longitude and latitude pairs. Nothing queries them in the database.
    geometry: Mapped[list[list[float]]] = mapped_column(JSON, nullable=False)
    via: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False)
    note: Mapped[str] = mapped_column(Text, nullable=False)


class PlanItemModel(PublicIdMixin, Base):
    __tablename__ = "trip_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    trip_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # Deleting a stop keeps what was planned there as an item of the trip.
    stop_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("trip_stops.id", ondelete="SET NULL"), nullable=True, index=True
    )
    position: Mapped[int] = mapped_column(Integer, nullable=False)
    kind: Mapped[str] = mapped_column(String(16), nullable=False)
    subtype: Mapped[str] = mapped_column(String(32), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    place: Mapped[dict[str, Any] | None] = mapped_column(JSON(none_as_null=True), nullable=True)
    end_place: Mapped[dict[str, Any] | None] = mapped_column(JSON(none_as_null=True), nullable=True)
    start_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    start_time: Mapped[time | None] = mapped_column(Time, nullable=True)
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    end_time: Mapped[time | None] = mapped_column(Time, nullable=True)
    # Its places on the days it starts and ends, null until somebody orders them.
    day_position: Mapped[int | None] = mapped_column(Integer, nullable=True)
    end_day_position: Mapped[int | None] = mapped_column(Integer, nullable=True)
    note: Mapped[str] = mapped_column(Text, nullable=False)
    url: Mapped[str] = mapped_column(String(2048), nullable=False)
    details: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    draft: Mapped[bool] = mapped_column(Boolean, nullable=False)


class BookingModel(Base):
    __tablename__ = "trip_bookings"

    item_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("trip_items.id", ondelete="CASCADE"), primary_key=True
    )
    status: Mapped[str] = mapped_column(String(16), nullable=False)
    booked_with: Mapped[str] = mapped_column(String(200), nullable=False)
    confirmation: Mapped[str] = mapped_column(String(200), nullable=False)
    price: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    paid: Mapped[str] = mapped_column(String(16), nullable=False)
    # A local time at the place, without a zone.
    cancel_until: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    contact: Mapped[str] = mapped_column(Text, nullable=False)


class ItemDocumentModel(Base):
    __tablename__ = "trip_item_documents"

    item_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("trip_items.id", ondelete="CASCADE"), primary_key=True
    )
    file_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("stored_files.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    position: Mapped[int] = mapped_column(Integer, nullable=False)


class TripListModel(PublicIdMixin, Base):
    __tablename__ = "trip_lists"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    trip_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True
    )
    position: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    kind: Mapped[str] = mapped_column(String(16), nullable=False)


class TripListEntryModel(PublicIdMixin, Base):
    __tablename__ = "trip_list_entries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    list_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("trip_lists.id", ondelete="CASCADE"), nullable=False, index=True
    )
    position: Mapped[int] = mapped_column(Integer, nullable=False)
    text: Mapped[str] = mapped_column(String(500), nullable=False)
    done: Mapped[bool] = mapped_column(Boolean, nullable=False)


class TripPhotoModel(PublicIdMixin, Base):
    __tablename__ = "trip_photos"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    trip_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True
    )
    file_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("stored_files.id", ondelete="CASCADE"), nullable=False, index=True
    )
    position: Mapped[int] = mapped_column(Integer, nullable=False)
    day: Mapped[date | None] = mapped_column(Date, nullable=True)
    caption: Mapped[str] = mapped_column(String(500), nullable=False)


class TripShareModel(PublicIdMixin, Base):
    __tablename__ = "trip_shares"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    trip_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # Kept readable, so an owner can copy the link again. It opens only what
    # the same database holds anyway, read-only.
    token: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    created: Mapped[datetime] = mapped_column(UtcDateTime, nullable=False)
    expires_at: Mapped[datetime | None] = mapped_column(UtcDateTime, nullable=True)
    include_bookings: Mapped[bool] = mapped_column(Boolean, nullable=False)
    include_costs: Mapped[bool] = mapped_column(Boolean, nullable=False)


class TripReminderModel(Base):
    """The reminders already sent, so nobody gets one twice."""

    __tablename__ = "trip_reminders"

    trip_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("trips.id", ondelete="CASCADE"), primary_key=True
    )
    # The kind of the reminder, the item and the day it was about.
    key: Mapped[str] = mapped_column(String(120), primary_key=True)
    sent: Mapped[datetime] = mapped_column(UtcDateTime, nullable=False)
