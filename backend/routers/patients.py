from fastapi import APIRouter, HTTPException, Request, Depends
from typing import List, Optional
from models.schemas import PatientCreate, PatientResponse
import uuid

router = APIRouter()

@router.get("/search", response_model=List[PatientResponse])
async def search_patients(request: Request, phone: Optional[str] = None, name: Optional[str] = None):
    db = request.app.state.db
    query = "SELECT * FROM patients WHERE 1=1"
    params = []
    
    if phone:
        query += " AND phone LIKE $1"
        params.append(f"%{phone}%")
    elif name:
        query += " AND name ILIKE $1"
        params.append(f"%{name}%")
    else:
        return []

    rows = await db.fetch(query, *params)
    return [dict(r) for r in rows]

@router.post("", response_model=PatientResponse)
async def create_patient(request: Request, patient: PatientCreate):
    db = request.app.state.db
    user_id = request.state.user_id
    
    try:
        row = await db.fetchrow(
            """INSERT INTO patients (name, phone, age, gender, district, state, village, previous_conditions, medications, created_by)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
               RETURNING *""",
            patient.name, patient.phone, patient.age, patient.gender, 
            patient.district, patient.state, patient.village,
            patient.previous_conditions, patient.medications, user_id
        )
        return dict(row)
    except Exception as e:
        if "unique constraint" in str(e).lower():
            raise HTTPException(400, "Patient with this phone number already exists")
        raise HTTPException(500, str(e))

@router.get("/{patient_id}/history")
async def get_patient_history(request: Request, patient_id: str):
    db = request.app.state.db
    # Fetch both assessments and consultation notes
    rows = await db.fetch(
        """
        SELECT 
            'assessment' as type,
            a.id, a.created_at, 
            p.disease as title, 
            p.risk_level as meta,
            p.confidence::TEXT as detail
        FROM assessments a
        JOIN predictions p ON p.assessment_id = a.id
        WHERE a.patient_id = $1
        
        UNION ALL
        
        SELECT 
            'consultation' as type,
            c.id, c.started_at as created_at,
            pred.disease as title,
            'Consultation' as meta,
            cn.soap_notes::TEXT as detail
        FROM consultations c
        LEFT JOIN assessments a ON a.id = c.assessment_id
        LEFT JOIN predictions pred ON pred.assessment_id = a.id
        LEFT JOIN clinical_notes cn ON cn.consultation_id = c.id
        WHERE c.patient_id = $1 AND c.status = 'completed'
        
        ORDER BY created_at DESC
        LIMIT 10
        """,
        uuid.UUID(patient_id)
    )
    return [dict(r) for r in rows]
