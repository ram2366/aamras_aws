"""
Auth router — register, login, me, status
"""
import os
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from jose import jwt
from passlib.context import CryptContext

from models.schemas import LoginRequest, LoginResponse

router = APIRouter()
pwd_ctx = CryptContext(schemes=["bcrypt"], bcrypt__rounds=12, deprecated="auto")

JWT_SECRET    = os.getenv("JWT_SECRET_KEY", "changeme")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
JWT_EXPIRY_H  = int(os.getenv("JWT_EXPIRY_HOURS", "24"))


def _issue_token(user_id: str, role: str, name: str) -> str:
    payload = {
        "sub":  str(user_id),
        "role": role,
        "name": name,
        "exp":  datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRY_H),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


# ── Register ──────────────────────────────────────────────────────────────────
@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register(request: Request, body: dict):
    db = request.app.state.db
    phone    = body.get("phone", "").strip()
    password = body.get("password", "")
    name     = body.get("name", "")
    role     = body.get("role", "asha")
    language = body.get("language", "en")
    district = body.get("district", "")
    state    = body.get("state", "")

    if not phone or not password or not name:
        raise HTTPException(400, "phone, password and name are required")

    existing = await db.fetchval(
        "SELECT id FROM users WHERE phone=$1",
        phone
    )
    if existing:
        raise HTTPException(409, "Phone already registered")

    pw_hash = pwd_ctx.hash(password)
    user_id = await db.fetchval(
        """INSERT INTO users (phone, password_hash, role, name, language, district, state)
           VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id""",
        phone, pw_hash, role, name, language, district, state,
    )
    token = _issue_token(str(user_id), role, name)
    return {
        "access_token": token,
        "token_type": "bearer",
        "role": role,
        "user_id": str(user_id),
        "name": name,
        "district": district,
        "state": state,
        "language": language,
        "user": {
            "id": str(user_id), "name": name, "role": role,
            "district": district, "state": state, "language": language,
        }
    }


# ── Login ─────────────────────────────────────────────────────────────────────
@router.post("/login")
async def login(request: Request, body: LoginRequest):
    db = request.app.state.db

    # Fetch user by phone AND role (secure unified login)
    row = await db.fetchrow(
        "SELECT * FROM users WHERE phone=$1 AND role=$2",
        body.phone,
        body.role,
    )

    if not row:
        raise HTTPException(401, "Invalid credentials or role mismatch")

    if not pwd_ctx.verify(body.password, row["password_hash"]):
        raise HTTPException(401, "Invalid credentials")

    await db.execute(
        "UPDATE users SET last_active=NOW(), status='online' WHERE id=$1",
        row["id"],
    )

    token = _issue_token(str(row["id"]), row["role"], row["name"])

    return {
        "access_token": token,
        "token_type": "bearer",
        "role": row["role"],
        "user_id": str(row["id"]),
        "name": row["name"],
        "district": row.get("district", ""),
        "state": row.get("state", ""),
        "language": row.get("language", "en"),
        "user": {
            "id": str(row["id"]), "name": row["name"], "role": row["role"],
            "district": row.get("district", ""), "state": row.get("state", ""),
            "language": row.get("language", "en"),
        }
    }


# ── Me ────────────────────────────────────────────────────────────────────────
@router.get("/me")
async def me(request: Request):
    db = request.app.state.db
    user_id = request.state.user_id
    row = await db.fetchrow(
        "SELECT id,name,phone,role,language,district,state,status,created_at FROM users WHERE id=$1",
        user_id,
    )
    if not row:
        raise HTTPException(404, "User not found")
    return dict(row)


# ── Status update ─────────────────────────────────────────────────────────────
@router.put("/status")
async def update_status(request: Request, body: dict):
    db = request.app.state.db
    new_status = body.get("status", "offline")
    if new_status not in ("online", "offline", "busy"):
        raise HTTPException(400, "status must be online, offline, or busy")
    await db.execute(
        "UPDATE users SET status=$1, last_active=NOW() WHERE id=$2",
        new_status, request.state.user_id,
    )
    return {"status": new_status}
