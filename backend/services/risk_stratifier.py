"""
RiskStratifier — pure Python rule-based risk classification
"""
from typing import List

from models.schemas import RiskLevel, Symptom, Prediction

EMERGENCY_KEYWORDS = [
    "chest pain", "difficulty breathing", "severe bleeding",
    "unconscious", "unconsciousness", "seizure", "stroke",
    "severe headache", "cannot breathe", "heart attack",
    "not breathing", "choking", "drowning",
]

EMERGENCY_DISEASES = [
    "heart attack", "stroke", "sepsis", "meningitis",
    "severe pneumonia", "anaphylaxis",
]


class RiskStratifier:

    def stratify(self, symptoms: List[Symptom], top_prediction: Prediction) -> RiskLevel:
        all_symptom_text = " ".join([s.name.lower() for s in symptoms])

        # Emergency keywords
        for keyword in EMERGENCY_KEYWORDS:
            if keyword in all_symptom_text:
                return RiskLevel.EMERGENCY

        # Emergency disease
        if top_prediction.disease.lower() in EMERGENCY_DISEASES:
            return RiskLevel.EMERGENCY

        # Severity counts
        severe_count = sum(1 for s in symptoms if s.severity == "severe")
        if severe_count >= 1:
            return RiskLevel.URGENT

        # High-risk diseases with high confidence
        if top_prediction.confidence > 0.7:
            high_risk = ["Malaria", "Typhoid", "Tuberculosis", "Cholera", "Dengue"]
            if top_prediction.disease in high_risk:
                return RiskLevel.URGENT

        return RiskLevel.ROUTINE

    def get_response_for_risk(self, risk_level: RiskLevel, district: str) -> dict:
        if risk_level == RiskLevel.EMERGENCY:
            return {
                "action": "CALL AMBULANCE IMMEDIATELY",
                "ambulance_number": "108",
                "message": "🚨 EMERGENCY: Call 108 immediately and go to nearest hospital NOW",
                "color": "red",
            }
        elif risk_level == RiskLevel.URGENT:
            return {
                "action": "Visit PHC within 24 hours",
                "message": "⚠️ URGENT: Please visit your nearest PHC today",
                "color": "orange",
            }
        else:
            return {
                "action": "Home care recommended",
                "message": "✅ ROUTINE: Follow home care instructions below",
                "color": "green",
            }
