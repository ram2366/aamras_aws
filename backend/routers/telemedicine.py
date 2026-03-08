"""
Telemedicine router
"""
import uuid
from fastapi import APIRouter, HTTPException, Request
from services.telemedicine_bridge import TwilioTelemedicineBridge

router = APIRouter()


# ── POST /telemedicine/connect ────────────────────────────────────────────────
@router.post("/connect")
async def connect(request: Request, body: dict):
    db       = request.app.state.db
    bridge   = TwilioTelemedicineBridge(db)
    district = body.get("district", "")
    state    = body.get("state", "")
    assessment_id = body.get("assessment_id", "")
    patient_id    = body.get("patient_id", "")
    asha_id  = request.state.user_id

    doctor_id = body.get("doctor_id")
    if doctor_id:
        row = await db.fetchrow("SELECT id, name, district, state FROM users WHERE id=$1 AND role='doctor' AND status='online'", doctor_id)
        doctor = dict(row) if row else None
    else:
        doctor = await bridge.find_available_doctor(district, state)

    if not doctor:
        raise HTTPException(503, "Doctor is no longer available. Please refresh and try another.")

    consult_id = str(uuid.uuid4())
    room = bridge.create_video_room(consult_id)

    await db.execute(
        """INSERT INTO consultations (id, assessment_id, asha_id, doctor_id, patient_id, video_room_id, status)
           VALUES ($1,$2,$3,$4,$5,$6,'pending')""",
        consult_id, assessment_id, asha_id, str(doctor["id"]), patient_id, room["room_name"],
    )

    token = bridge.generate_access_token(str(asha_id), room["room_name"])
    return {
        "consultation_id": consult_id,
        "room_name": room["room_name"],
        "token": token,
        "doctor": {"name": doctor["name"], "district": doctor.get("district")},
    }


# ── GET /telemedicine/doctors ────────────────────────────────────────────────
@router.get("/doctors")
async def get_doctors(request: Request, district: str = "", state: str = ""):
    db = request.app.state.db
    bridge = TwilioTelemedicineBridge(db)
    doctors = await bridge.list_available_doctors(district, state)
    return doctors


# ── GET /telemedicine/token/{consultation_id} ─────────────────────────────────
@router.get("/token/{consultation_id}")
async def get_token(request: Request, consultation_id: str):
    db = request.app.state.db
    row = await db.fetchrow(
        "SELECT video_room_id FROM consultations WHERE id=$1", consultation_id
    )
    if not row:
        raise HTTPException(404, "Consultation not found")
    bridge = TwilioTelemedicineBridge(db)
    await db.execute(
        "UPDATE consultations SET status='active', started_at=NOW() WHERE id=$1 AND status='pending'",
        consultation_id
    )
    token  = bridge.generate_access_token(request.state.user_id, row["video_room_id"])
    return {"token": token, "room_name": row["video_room_id"]}


# ── PUT /telemedicine/{consultation_id}/end ───────────────────────────────────
@router.put("/{consultation_id}/end")
async def end_consultation(request: Request, consultation_id: str):
    db = request.app.state.db
    await db.execute(
        """UPDATE consultations
           SET status='completed', ended_at=NOW(),
               duration_seconds=EXTRACT(EPOCH FROM (NOW()-started_at))::INT
           WHERE id=$1""",
        consultation_id,
    )
    return {"status": "completed"}


# ── GET /telemedicine/queue ───────────────────────────────────────────────────
@router.get("/queue")
async def get_queue(request: Request):
    db = request.app.state.db
    rows = await db.fetch(
        """SELECT c.id, c.status, c.started_at, c.video_room_id,
                  p.id as patient_id, p.age, p.gender, p.district,
                  pred.disease, pred.risk_level
           FROM consultations c
           LEFT JOIN patients p ON p.id = c.patient_id
           LEFT JOIN assessments a ON a.id = c.assessment_id
           LEFT JOIN predictions pred ON pred.assessment_id = a.id
           WHERE c.status IN ('pending','active')
           ORDER BY
             CASE pred.risk_level
               WHEN 'EMERGENCY' THEN 1
               WHEN 'URGENT'    THEN 2
               ELSE                  3
             END ASC,
             c.started_at ASC NULLS LAST
           LIMIT 50""",
    )
    return [dict(r) for r in rows]


# ── GET /telemedicine/history ────────────────────────────────────────────────
@router.get("/history")
async def get_consultation_history(request: Request):
    db = request.app.state.db
    doctor_id = request.state.user_id
    
    rows = await db.fetch(
        """SELECT c.id, c.status, c.started_at, c.ended_at,
                  p.name as patient_name, p.age, p.gender, p.district,
                  pred.disease, pred.risk_level,
                  cn.soap_notes, cn.prescription, cn.transcription
           FROM consultations c
           LEFT JOIN patients p ON p.id = c.patient_id
           LEFT JOIN assessments a ON a.id = c.assessment_id
           LEFT JOIN predictions pred ON pred.assessment_id = a.id
           LEFT JOIN clinical_notes cn ON cn.consultation_id = c.id
           WHERE c.doctor_id = $1 AND c.status = 'completed'
           ORDER BY c.ended_at DESC
           LIMIT 50""",
        str(doctor_id)
    )
    return [dict(r) for r in rows]
