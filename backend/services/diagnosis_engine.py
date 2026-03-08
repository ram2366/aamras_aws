"""
BedrockDiagnosisEngine — replaces local BERT with Amazon Bedrock Nova Pro.

Keeps the same public interface as the old EnsembleDiagnosisEngine so
no router code needs to change.

Model: amazon.nova-pro-v1:0 (via bedrock-runtime in ap-south-1)
Fallback: deterministic mock when AWS is not configured / unavailable.
"""
import json
import logging
import os

import boto3
from botocore.exceptions import BotoCoreError, ClientError

from models.schemas import DiagnosisResult, Prediction, RiskLevel

logger = logging.getLogger(__name__)

AWS_REGION = os.getenv("AWS_REGION") or os.getenv("AWS_DEFAULT_REGION", "us-east-1")
BEDROCK_MODEL  = os.getenv("BEDROCK_MODEL_ID", "amazon.nova-pro-v1:0")

# ── System prompt sent to Nova Pro ────────────────────────────────────────────
SYSTEM_PROMPT = """You are a clinical decision-support AI embedded in MediConnect,
a rural telemedicine platform used by ASHA workers in India.
You help ASHA workers (non-clinical community health workers) triage patients and
suggest possible diagnoses. A licensed doctor always makes the final decision.

When given patient symptoms and demographics, return ONLY a JSON object with:
{
  "top_disease": "<disease name>",
  "confidence": <float 0-1>,
  "top_3": [
    {"disease": "<name>", "confidence": <float>},
    {"disease": "<name>", "confidence": <float>},
    {"disease": "<name>", "confidence": <float>}
  ],
  "risk_level": "<EMERGENCY|URGENT|ROUTINE>",
  "treatment_plan": "<brief ICMR-aligned treatment summary in 2-3 sentences>",
  "icd10_code": "<code>"
}

Risk level rules:
- EMERGENCY: chest pain, difficulty breathing, seizure, stroke, unconscious, severe bleeding
- URGENT: Malaria, Typhoid, Dengue with high confidence, or any severe symptom
- ROUTINE: mild, self-limiting illness

Return ONLY the JSON. No extra text, no markdown fences."""


class BedrockDiagnosisEngine:
    """Singleton — creates Bedrock client once, reused across requests."""

    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._loaded = False
        return cls._instance

    def load(self):
        if self._loaded:
            return
        try:
            self._client = boto3.client("bedrock-runtime", region_name=AWS_REGION)
            logger.info("✅ Bedrock client initialised (model: %s, region: %s)", BEDROCK_MODEL, AWS_REGION)
        except Exception as e:
            logger.error("❌ Bedrock client init failed: %s — using fallback", e)
            self._client = None
        self._loaded = True

    # ── Internal Bedrock call ─────────────────────────────────────────────────

    def _invoke(self, symptoms: str, age: int | str, gender: str) -> dict:
        user_msg = (
            f"Patient: {age}-year-old {gender}\n"
            f"Symptoms: {symptoms}\n\n"
            f"Provide a clinical triage assessment."
        )
        body = {
            "messages": [{"role": "user", "content": [{"text": user_msg}]}],
            "system": [{"text": SYSTEM_PROMPT}],
            "inferenceConfig": {
                "temperature": 0.2,
                "maxTokens": 512,
            },
        }
        try:
            response = self._client.invoke_model(
                modelId=BEDROCK_MODEL,
                body=json.dumps(body),
                contentType="application/json",
                accept="application/json",
            )
            raw = json.loads(response["body"].read())
            text = raw["output"]["message"]["content"][0]["text"].strip()

            # Strip markdown code fences if Nova Pro wraps them
            if text.startswith("```"):
                text = text.split("```")[1]
                if text.startswith("json"):
                    text = text[4:]

            return json.loads(text)

        except (BotoCoreError, ClientError) as e:
            logger.error("Bedrock invoke failed: %s", e)
            raise
        except json.JSONDecodeError as e:
            logger.error("Bedrock returned non-JSON: %s", e)
            raise

    # ── Fallback when Bedrock is unavailable ──────────────────────────────────

    @staticmethod
    def _fallback(symptom_text: str) -> dict:
        text_lower = symptom_text.lower()
        if any(k in text_lower for k in ["chest pain", "breathing", "seizure", "unconscious"]):
            disease, risk = "Cardiac Emergency", "EMERGENCY"
        elif any(k in text_lower for k in ["fever", "chills", "malaria"]):
            disease, risk = "Malaria", "URGENT"
        elif any(k in text_lower for k in ["dengue", "platelet", "rash"]):
            disease, risk = "Dengue Fever", "URGENT"
        else:
            disease, risk = "Viral Fever", "ROUTINE"

        return {
            "top_disease": disease,
            "confidence": 0.75,
            "top_3": [
                {"disease": disease, "confidence": 0.75},
                {"disease": "Dengue Fever", "confidence": 0.15},
                {"disease": "Typhoid", "confidence": 0.10},
            ],
            "risk_level": risk,
            "treatment_plan": (
                "Rest and adequate hydration. Take Paracetamol 500mg every 6 hours for fever. "
                "Visit nearest PHC if symptoms worsen or persist beyond 48 hours. "
                "[Demo mode — AWS Bedrock not configured]"
            ),
            "icd10_code": "R50.9",
        }

    # ── Public predict — same signature as old EnsembleDiagnosisEngine ────────

    def predict(self, symptom_text: str, patient_context: dict) -> DiagnosisResult:
        if not self._loaded:
            self.load()

        age    = patient_context.get("patient_age", "unknown")
        gender = patient_context.get("patient_gender", "unknown")

        # Call Bedrock or fall back
        try:
            if self._client is None:
                raise RuntimeError("Bedrock client not available")
            data = self._invoke(symptom_text, age, gender)
        except Exception as e:
            logger.warning("Using fallback diagnosis: %s", e)
            data = self._fallback(symptom_text)

        # Build top-3 Prediction objects
        top3_raw = data.get("top_3", [])
        # Ensure we always have exactly 3 entries
        while len(top3_raw) < 3:
            top3_raw.append({"disease": "Unspecified", "confidence": 0.0})

        top3 = [
            Prediction(
                disease=p["disease"],
                confidence=float(p["confidence"]),
                model_breakdown={"bedrock": float(p["confidence"])},
            )
            for p in top3_raw[:3]
        ]

        # Map risk level string → enum
        risk_map = {
            "EMERGENCY": RiskLevel.EMERGENCY,
            "URGENT":    RiskLevel.URGENT,
            "ROUTINE":   RiskLevel.ROUTINE,
        }
        risk = risk_map.get(data.get("risk_level", "ROUTINE").upper(), RiskLevel.ROUTINE)

        return DiagnosisResult(
            top_prediction=top3[0],
            top_3=top3,
            ensemble_confidence=float(data.get("confidence", top3[0].confidence)),
            risk_level=risk,
            treatment_plan=data.get("treatment_plan", ""),
            nearest_hospitals=[],  # filled by assess router
        )


# ── Backward-compat alias so routers using EnsembleDiagnosisEngine still work ─
EnsembleDiagnosisEngine = BedrockDiagnosisEngine
