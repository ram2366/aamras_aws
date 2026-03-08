"""
asyncpg connection pool — MediConnect backend DB layer
"""
import os
import ssl
import asyncpg
from contextlib import asynccontextmanager

_pool: asyncpg.Pool | None = None

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://mediconnect:mediconnect_secret@postgres:5432/mediconnect",
)


async def init_db():
    """Create the connection pool. Called once at startup."""
    global _pool

    # RDS requires SSL — detect from URL and create SSL context
    kwargs = {}
    if "sslmode=require" in DATABASE_URL:
        ssl_ctx = ssl.create_default_context()
        ssl_ctx.check_hostname = False
        ssl_ctx.verify_mode = ssl.CERT_NONE
        kwargs["ssl"] = ssl_ctx
        # Strip the sslmode param — asyncpg doesn't understand it in the DSN
        dsn = DATABASE_URL.replace("?sslmode=require", "").replace("&sslmode=require", "")
    else:
        dsn = DATABASE_URL

    _pool = await asyncpg.create_pool(
        dsn,
        min_size=2,
        max_size=10,
        command_timeout=60,
        **kwargs,
    )


async def close_db():
    """Close the connection pool. Called at shutdown."""
    global _pool
    if _pool:
        await _pool.close()
        _pool = None


async def get_db() -> asyncpg.Pool:
    """FastAPI dependency — returns the pool."""
    if _pool is None:
        raise RuntimeError("Database pool not initialised")
    return _pool


@asynccontextmanager
async def acquire():
    """Async context manager for a single connection."""
    async with _pool.acquire() as conn:
        yield conn
