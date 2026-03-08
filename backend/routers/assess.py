"""
Assess router — full assessment pipeline
"""
import json
import os
from datetime import date
from fastapi import APIRouter, HTTPException, Request
from models.schemas import AssessmentRequest, DiagnosisResult, RiskLevel
from services.voice_processor import GroqVoiceProcessor
from services.diagnosis_engine import EnsembleDiagnosisEngine
from services.risk_stratifier import RiskStratifier
from services.knowledge_base import KnowledgeBase
from models.schemas import Symptom, Prediction

router = APIRouter()
voice_proc  = GroqVoiceProcessor()
diag_engine = EnsembleDiagnosisEngine()
risk_strat  = RiskStratifier()

import boto3

AWS_LOCATION_INDEX = os.getenv("AWS_LOCATION_INDEX_NAME", "JanArogyaPlaceIndex")
AWS_REGION         = os.getenv("AWS_REGION", "us-east-1")

_location_client = None

def _get_location_client():
    global _location_client
    if _location_client is None:
        _location_client = boto3.client("location", region_name=AWS_REGION)
    return _location_client


async def _nearby_hospitals(district: str, state: str) -> list:
    """Find nearest PHCs using Amazon Location Service."""
    fallback = [{"name": "Nearest PHC", "address": f"{district}, {state}", "phone": "108"}]
    try:
        client = _get_location_client()
        query = f"hospital PHC CHC {district} {state} India"
        response = client.search_place_index_for_text(
            IndexName=AWS_LOCATION_INDEX,
            Text=query,
            MaxResults=5,
        )
        results = response.get("Results", [])
        if not results:
            return fallback
        hospitals = []
        for res in results:
            place = res["Place"]
            hospitals.append({
                "name":    place.get("Label", "Unknown hospital"),
                "address": f"{place.get('AddressNumber', '')} {place.get('Street', '')}, {place.get('Municipality', '')}".strip(", "),
                "coords":  place.get("Geometry", {}).get("Point"),
            })
        return hospitals
    except Exception:
        return fallback


async def _update_surveillance(db, disease: str, district: str, state: str):
    today = date.today()
    week  = today.isocalendar()[1]
    await db.execute(
        """INSERT INTO surveillance_data (district, state, disease, date, week_number)
           VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (district, disease, date) DO UPDATE SET case_count = surveillance_data.case_count + 1""",
        district, state, disease, today, week,
    )
    # Check outbreak threshold (≥3 in 48h for demo)
    count = await db.fetchval(
        """SELECT SUM(case_count) FROM surveillance_data
           WHERE district=$1 AND disease=$2 AND date >= CURRENT_DATE - INTERVAL '2 days'""",
        district, disease,
    )
    if count and count >= 3:
        await db.execute(
            """INSERT INTO outbreak_alerts (district, state, disease, case_count, threshold, confidence)
               VALUES ($1,$2,$3,$4,$5,0.85)
               ON CONFLICT DO NOTHING""",
            district, state, disease, int(count), 3,
        )


# ── POST /assess ──────────────────────────────────────────────────────────────
@router.post("", response_model=DiagnosisResult)
async def assess(request: Request, body: AssessmentRequest):
    db    = request.app.state.db
    redis = request.app.state.redis
    kb    = KnowledgeBase(None)

    # Load model on first real request
    if not diag_engine._loaded:
        diag_engine.load()

    # Build symptom objects
    symptom_objs = [Symptom(name=s) for s in body.text.split(",") if s.strip()]

    # Run diagnosis ensemble
    result: DiagnosisResult = diag_engine.predict(
        body.text,
        {"patient_age": body.patient_age, "patient_gender": body.patient_gender},
    )

    # Risk stratification
    risk = risk_strat.stratify(symptom_objs, result.top_prediction)
    result.risk_level = risk

    # Treatment plan from knowledge base
    treatment = await kb.get_treatment(result.top_prediction.disease)
    meds = "; ".join(m.get("name", "") for m in treatment.get("medications", []))
    home = " | ".join(treatment.get("home_care", [])[:3])
    result.treatment_plan = f"Medications: {meds}. Home care: {home}"

    # Nearby hospitals
    result.nearest_hospitals = await _nearby_hospitals(body.district, body.state)
    result.district = body.district
    result.state = body.state

    # Persist assessment
    asha_id = request.state.user_id
    patient_id = body.patient_id

    if not patient_id:
        # Fallback to creating a patient if not provided (legacy support)
        patient_id = await db.fetchval(
            """INSERT INTO patients (age, gender, district, state, created_by)
               VALUES ($1,$2,$3,$4,$5) RETURNING id""",
            body.patient_age, body.patient_gender, body.district, body.state, asha_id,
        )

    assessment_id = await db.fetchval(
        """INSERT INTO assessments (patient_id, asha_id, symptoms, language)
           VALUES ($1,$2,$3::jsonb,$4) RETURNING id""",
        patient_id, asha_id, json.dumps([body.text]), body.language,
    )
    await db.execute(
        """INSERT INTO predictions (assessment_id, disease, confidence, top_3_diseases, risk_level, treatment_plan)
           VALUES ($1,$2,$3,$4::jsonb,$5,$6)""",
        assessment_id,
        result.top_prediction.disease,
        result.top_prediction.confidence,
        json.dumps([p.model_dump() for p in result.top_3]),
        risk.value,
        result.treatment_plan,
    )

    # Anonymised surveillance aggregation
    await _update_surveillance(db, result.top_prediction.disease, body.district, body.state)

    result.patient_id = str(patient_id)
    result.assessment_id = str(assessment_id)

    return result


# ── GET /assess/{id} ──────────────────────────────────────────────────────────
@router.get("/{assessment_id}")
async def get_assessment(request: Request, assessment_id: str):
    db = request.app.state.db
    row = await db.fetchrow(
        """SELECT a.*, p.disease, p.confidence, p.risk_level, p.treatment_plan
           FROM assessments a LEFT JOIN predictions p ON p.assessment_id=a.id
           WHERE a.id=$1""",
        assessment_id,
    )
    if not row:
        raise HTTPException(404, "Assessment not found")
    return dict(row)
