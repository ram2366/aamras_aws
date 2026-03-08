from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from enum import Enum
from datetime import datetime
from uuid import UUID


class RiskLevel(str, Enum):
    EMERGENCY = "EMERGENCY"
    URGENT = "URGENT"
    ROUTINE = "ROUTINE"


class UserRole(str, Enum):
    ASHA = "asha"
    DOCTOR = "doctor"
    HEALTH_OFFICER = "health_officer"
    ADMIN = "admin"


class Symptom(BaseModel):
    name: str
    duration: Optional[str] = None
    severity: Optional[str] = None
    location: Optional[str] = None


class TranscriptionResult(BaseModel):
    text: str
    confidence: float
    detected_language: str


class Prediction(BaseModel):
    disease: str
    confidence: float
    model_breakdown: Optional[Dict[str, Any]] = None


class DiagnosisResult(BaseModel):
    top_prediction: Prediction
    top_3: List[Prediction]
    ensemble_confidence: float
    risk_level: RiskLevel
    treatment_plan: str
    nearest_hospitals: List[dict]
    district: Optional[str] = ""
    state: Optional[str] = ""
    patient_id: Optional[str] = ""
    assessment_id: Optional[str] = ""


class SOAPNotes(BaseModel):
    subjective: str
    objective: str
    assessment: str
    plan: str


class Medication(BaseModel):
    name: str
    dosage: str
    frequency: str
    duration: str
    instructions: Optional[str] = None


class Prescription(BaseModel):
    medications: List[Medication]
    doctor_id: str
    patient_id: str
    created_at: datetime


class AssessmentRequest(BaseModel):
    text: str
    language: str = "en"
    patient_id: Optional[str] = None  # Optional for backwards compatibility or lookup
    patient_age: Optional[int] = None
    patient_gender: Optional[str] = None
    district: str
    state: str


class LoginRequest(BaseModel):
    phone: str
    password: str
    role: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    user_id: str
    name: str


class PatientBase(BaseModel):
    name: str
    phone: str
    age: int
    gender: str
    district: str
    state: str
    village: Optional[str] = None
    previous_conditions: Optional[str] = None
    medications: Optional[str] = None


class PatientCreate(PatientBase):
    pass


class PatientResponse(PatientBase):
    id: Any
    created_at: datetime

    class Config:
        from_attributes = True


class ClinicalNoteCreate(BaseModel):
    consultation_id: UUID
    doctor_id: UUID
    patient_id: Optional[UUID] = None
    transcription: str
    soap_notes: Dict[str, str]
    prescription: Optional[List[Medication]] = None
