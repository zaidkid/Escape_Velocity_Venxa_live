"""Async SQLAlchemy engine, session factory, and FastAPI dependency."""

from collections.abc import AsyncIterator

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.config import database_url

DATABASE_URL = database_url()

engine = create_async_engine(
    DATABASE_URL or "postgresql+psycopg://invalid:invalid@localhost/vinxa_live",
    pool_size=5, max_overflow=10, pool_timeout=10, pool_recycle=1800,
    pool_pre_ping=True, connect_args={"connect_timeout": 5},
)
SessionFactory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


async def get_session() -> AsyncIterator[AsyncSession]:
    if not DATABASE_URL:
        raise HTTPException(status_code=503, detail="DATABASE_URL is not configured")
    async with SessionFactory() as session:
        yield session
