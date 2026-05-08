"""
SQLAlchemy ORM models for the DVR database.
"""

from datetime import datetime
from sqlalchemy import String, Text, Integer, Float
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Recording(Base):
    """Represents a single downloaded recording."""

    __tablename__ = "recordings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)

    # Source info
    url: Mapped[str] = mapped_column(String(2048), nullable=False)
    platform: Mapped[str | None] = mapped_column(String(64))   # youtube, twitch, direct, …
    title: Mapped[str | None] = mapped_column(String(512))
    uploader: Mapped[str | None] = mapped_column(String(256))
    description: Mapped[str | None] = mapped_column(Text)
    duration: Mapped[float | None] = mapped_column(Float)       # seconds
    thumbnail_url: Mapped[str | None] = mapped_column(String(2048))

    # Local storage
    file_path: Mapped[str | None] = mapped_column(String(2048))
    file_size: Mapped[int | None] = mapped_column(Integer)      # bytes

    # AI-generated fields
    transcript: Mapped[str | None] = mapped_column(Text)
    summary: Mapped[str | None] = mapped_column(Text)
    tags: Mapped[str | None] = mapped_column(Text)              # comma-separated

    # Timestamps
    downloaded_at: Mapped[str] = mapped_column(
        String(32), default=lambda: datetime.utcnow().isoformat(), nullable=False
    )
    transcribed_at: Mapped[str | None] = mapped_column(String(32))
    summarized_at: Mapped[str | None] = mapped_column(String(32))

    def __repr__(self) -> str:
        return f"<Recording id={self.id} title={self.title!r}>"
