import json
from fastapi import APIRouter, Request
from services.clinical_docs_service import GroqClinicalDocsService
from models.schemas import Medication, ClinicalNoteCreate

router = APIRouter()
svc = GroqClinicalDocsService()


@router.post("/soap")
async def generate_soap(body: dict):
    transcription = body.get("transcription", "")
    soap = await svc.generate_soap_notes(transcription)
    return soap


@router.post("/prescription")
async def extract_prescription(body: dict):
    transcription = body.get("transcription", "")
    meds = await svc.extract_prescription(transcription)
    return {"medications": [m.model_dump() for m in meds]}


@router.post("/icd10")
async def get_icd10(body: dict):
    diagnosis = body.get("diagnosis", "")
    codes = svc.extract_icd10_codes(diagnosis)
    return {"icd10_codes": codes}


@router.post("/drug-check")
async def drug_check(body: dict):
    meds = [Medication(**m) for m in body.get("medications", [])]
    interactions = svc.check_drug_interactions(meds)
    return {
        "interactions": interactions,
        "has_major_interactions": any(i.get("severity") == "major" for i in interactions),
    }


@router.post("/save")
async def save_clinical_note(request: Request, note: ClinicalNoteCreate):
    db = request.app.state.db
    await db.execute(
        """INSERT INTO clinical_notes (consultation_id, doctor_id, transcription, soap_notes, prescription)
           VALUES ($1, $2, $3, $4, $5)""",
        note.consultation_id,
        note.doctor_id,
        note.transcription,
        json.dumps(note.soap_notes),
        json.dumps([m.model_dump() for m in note.prescription]) if note.prescription else None
    )
    return {"status": "saved"}
