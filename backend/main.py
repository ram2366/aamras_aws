"""
MediConnect AI — FastAPI entry point
"""
import os
from contextlib import asynccontextmanager
from datetime import datetime, timezone

import redis.asyncio as aioredis
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from jose import JWTError, jwt

from db.database import init_db, close_db, get_db
from routers import auth, assess, transcribe, predict, telemedicine, clinical_docs, knowledge, surveillance, notify, patients
from routers.cases import router as cases_router
# ── Config ────────────────────────────────────────────────────────────────────
REDIS_URL     = os.getenv("REDIS_URL", "redis://redis:6379")
JWT_SECRET    = os.getenv("JWT_SECRET_KEY", "changeme")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")

OPEN_PATHS    = {"/health", "/api/auth/login", "/api/auth/register", "/docs", "/openapi.json", "/redoc"}
OPEN_PREFIXES = ("/api/webhooks/", "/whatsapp/")

# ── App ───────────────────────────────────────────────────────────────────────
app = FastAPI(title="MediConnect AI", version="1.0.0", redirect_slashes=False)

# ── Lazy DB + Redis init (works in both Lambda and Docker) ────────────────────
_db_initialised = False

async def _ensure_connections():
    global _db_initialised
    if _db_initialised:
        return
    await init_db()
    app.state.db = await get_db()
    redis_kwargs = {"decode_responses": True}
    if REDIS_URL.startswith("rediss://"):
        redis_kwargs["ssl_cert_reqs"] = "none"
    app.state.redis = await aioredis.from_url(REDIS_URL, **redis_kwargs)
    _db_initialised = True

# ── CORS ──────────────────────────────────────────────────────────────────────
ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "*").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Middleware: lazy init + JWT ───────────────────────────────────────────────
@app.middleware("http")
async def setup_and_auth(request: Request, call_next):
    # Always ensure DB/Redis are ready before any request
    await _ensure_connections()

    path = request.url.path
    if request.method == "OPTIONS" or path in OPEN_PATHS or any(path.startswith(p) for p in OPEN_PREFIXES):
        return await call_next(request)

    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return JSONResponse({"detail": "Missing auth token"}, status_code=status.HTTP_401_UNAUTHORIZED)

    token = auth_header.split(" ", 1)[1]
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        request.state.user_id = payload.get("sub")
        request.state.role    = payload.get("role")
    except JWTError:
        return JSONResponse({"detail": "Invalid or expired token"}, status_code=status.HTTP_401_UNAUTHORIZED)

    return await call_next(request)

# ── Routers ───────────────────────────────────────────────────────────────────
app.include_router(auth.router,          prefix="/api/auth",         tags=["auth"])
app.include_router(transcribe.router,    prefix="/api/transcribe",   tags=["transcribe"])
app.include_router(assess.router,        prefix="/api/assess",       tags=["assess"])
app.include_router(predict.router,       prefix="/api/predict",      tags=["predict"])
app.include_router(telemedicine.router,  prefix="/api/telemedicine", tags=["telemedicine"])
app.include_router(clinical_docs.router, prefix="/api/docs",         tags=["clinical_docs"])
app.include_router(knowledge.router,     prefix="/api/knowledge",    tags=["knowledge"])
app.include_router(surveillance.router,  prefix="/api/surveillance", tags=["surveillance"])
app.include_router(notify.router,        prefix="/api/notify",       tags=["notify"])
app.include_router(cases_router, prefix="/api/cases", tags=["cases"])
app.include_router(patients.router, prefix="/api/patients", tags=["patients"])

# ── Health ────────────────────────────────────────────────────────────────────
@app.get("/health")
async def health():
    return {"status": "ok", "timestamp": datetime.now(timezone.utc)}

# ── Lambda handler (Mangum) ───────────────────────────────────────────────────
try:
    from mangum import Mangum
    handler = Mangum(app, lifespan="off", api_gateway_base_path="/prod")
except ImportError:
    pass
