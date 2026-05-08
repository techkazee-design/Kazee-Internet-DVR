"""
SQLAlchemy ORM models for the DVR database.
"""

from datetime import datetime
from sqlalchemy import String, Text, Integer, Float, Boolean
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Recording(Base):
    """Represents a single downloaded recording."""

    __tablename__ = "recordings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    url: Mapped[str] = mapped_column(String(2048), nullable=False)
    platform: Mapped[str | None] = mapped_column(String(64))
    title: Mapped[str | None] = mapped_column(String(512))
    uploader: Mapped[str | None] = mapped_column(String(256))
    description: Mapped[str | None] = mapped_column(Text)
    duration: Mapped[float | None] = mapped_column(Float)
    thumbnail_url: Mapped[str | None] = mapped_column(String(2048))
    file_path: Mapped[str | None] = mapped_column(String(2048))
    file_size: Mapped[int | None] = mapped_column(Integer)
    transcript: Mapped[str | None] = mapped_column(Text)
    summary: Mapped[str | None] = mapped_column(Text)
    tags: Mapped[str | None] = mapped_column(Text)
    downloaded_at: Mapped[str] = mapped_column(String(32), default=lambda: datetime.utcnow().isoformat(), nullable=False)
    transcribed_at: Mapped[str | None] = mapped_column(String(32))
    summarized_at: Mapped[str | None] = mapped_column(String(32))

    def __repr__(self) -> str:
        return f"<Recording id={self.id} title={self.title!r}>"


class Subscription(Base):
    """Tracks premium subscriptions per user session/email."""

    __tablename__ = "subscriptions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(256), nullable=False, index=True)
    stripe_customer_id: Mapped[str | None] = mapped_column(String(128))
    stripe_subscription_id: Mapped[str | None] = mapped_column(String(128))
    plan: Mapped[str | None] = mapped_column(String(32))          # "monthly" | "yearly"
    status: Mapped[str] = mapped_column(String(32), default="inactive")  # active | inactive | cancelled
    is_premium: Mapped[bool] = mapped_column(Boolean, default=False)
    current_period_end: Mapped[str | None] = mapped_column(String(32))
    created_at: Mapped[str] = mapped_column(String(32), default=lambda: datetime.utcnow().isoformat())
    updated_at: Mapped[str] = mapped_column(String(32), default=lambda: datetime.utcnow().isoformat())

    def __repr__(self) -> str:
        return f"<Subscription email={self.email!r} status={self.status!r}>"
