"""
Async database engine, session factory, and helper functions.
"""

from datetime import datetime
from typing import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from config import DATABASE_URL
from database.models import Base, Recording

# ── Engine & session factory ──────────────────────────────────────────────────
engine = create_async_engine(DATABASE_URL, echo=False)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)


async def init_db() -> None:
    """Create all tables if they don't exist yet."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def get_session() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency that yields a DB session."""
    async with AsyncSessionLocal() as session:
        yield session


# ── CRUD helpers ──────────────────────────────────────────────────────────────

async def create_recording(session: AsyncSession, **kwargs) -> Recording:
    rec = Recording(**kwargs)
    session.add(rec)
    await session.commit()
    await session.refresh(rec)
    return rec


async def get_recording(session: AsyncSession, recording_id: int) -> Recording | None:
    return await session.get(Recording, recording_id)


async def list_recordings(session: AsyncSession) -> list[Recording]:
    from sqlalchemy import select
    result = await session.execute(select(Recording).order_by(Recording.downloaded_at.desc()))
    return list(result.scalars().all())


async def update_recording(session: AsyncSession, recording_id: int, **kwargs) -> Recording | None:
    rec = await session.get(Recording, recording_id)
    if rec is None:
        return None
    for key, value in kwargs.items():
        setattr(rec, key, value)
    await session.commit()
    await session.refresh(rec)
    return rec