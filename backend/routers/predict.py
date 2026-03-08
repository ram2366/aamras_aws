"""
Predict router — standalone predict endpoint (no DB persistence)
"""
from fastapi import APIRouter, Request
from models.schemas import AssessmentRequest, DiagnosisResult
from services.diagnosis_engine import EnsembleDiagnosisEngine
from services.risk_stratifier import RiskStratifier
from models.schemas import Symptom

router = APIRouter()
engine = EnsembleDiagnosisEngine()
strat  = RiskStratifier()


@router.post("", response_model=DiagnosisResult)
async def predict(request: Request, body: AssessmentRequest):
    if not engine._loaded:
        engine.load()

    symptom_objs = [Symptom(name=s.strip()) for s in body.text.split(",") if s.strip()]
    result = engine.predict(body.text, {"patient_age": body.patient_age, "patient_gender": body.patient_gender})
    result.risk_level = strat.stratify(symptom_objs, result.top_prediction)
    return result
