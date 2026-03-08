"""
BedrockClinicalDocsService — replaces Groq/LLaMA with Amazon Bedrock Nova Pro.

Same public method signatures as old GroqClinicalDocsService.
Local JSON lookups (ICD-10, drug interactions) are unchanged.
"""
import json
import logging
import os
import re
from pathlib import Path
from typing import List

import boto3
from botocore.exceptions import BotoCoreError, ClientError

from models.schemas import SOAPNotes, Medication

logger = logging.getLogger(__name__)

AWS_REGION = os.getenv("AWS_REGION") or os.getenv("AWS_DEFAULT_REGION", "us-east-1")
BEDROCK_MODEL = os.getenv("BEDROCK_MODEL_ID", "amazon.nova-pro-v1:0")
DATA_DIR      = Path(__file__).parent.parent / "data"


class BedrockClinicalDocsService:

    def __init__(self):
        try:
            self._client = boto3.client("bedrock-runtime", region_name=AWS_REGION)
            logger.info("✅ Bedrock clinical docs client ready")
        except Exception as e:
            logger.warning("Bedrock init failed: %s — demo mode", e)
            self._client = None

        self._icd10: list[dict] = []
        self._interactions: list[dict] = []
        self._load_data()

    def _load_data(self):
        try:
            with open(DATA_DIR / "icd10_codes.json") as f:
                self._icd10 = json.load(f)
        except Exception as e:
            logger.warning("Could not load icd10_codes.json: %s", e)
        try:
            with open(DATA_DIR / "drug_interactions.json") as f:
                self._interactions = json.load(f)
        except Exception as e:
            logger.warning("Could not load drug_interactions.json: %s", e)

    # ── Core Bedrock call ─────────────────────────────────────────────────────

    def _chat(self, system: str, user: str) -> str:
        if not self._client:
            return "[Demo mode — AWS Bedrock not configured]"
        try:
            body = {
                "messages": [{"role": "user", "content": [{"text": user}]}],
                "system": [{"text": system}],
                "inferenceConfig": {"temperature": 0.2, "maxTokens": 1024},
            }
            resp = self._client.invoke_model(
                modelId=BEDROCK_MODEL,
                body=json.dumps(body),
                contentType="application/json",
                accept="application/json",
            )
            raw = json.loads(resp["body"].read())
            return raw["output"]["message"]["content"][0]["text"].strip()
        except (BotoCoreError, ClientError) as e:
            logger.warning("Bedrock clinical docs error: %s — returning demo", e)
            return "[Bedrock unavailable — demo mode]"

    # ── SOAP Notes ────────────────────────────────────────────────────────────

    async def generate_soap_notes(self, transcription: str) -> SOAPNotes:
        system = (
            "You are a medical documentation assistant. "
            "Generate structured SOAP notes from consultation transcripts. "
            "Always respond in English."
        )
        user = (
            f"Generate SOAP notes from this consultation:\n{transcription}\n\n"
            "Format EXACTLY as:\n"
            "SUBJECTIVE: [patient's reported symptoms and history]\n"
            "OBJECTIVE: [observable findings, vitals if mentioned]\n"
            "ASSESSMENT: [diagnosis and clinical reasoning]\n"
            "PLAN: [treatment plan, medications, follow-up]"
        )
        raw = self._chat(system, user)

        if "demo mode" in raw.lower() or "not configured" in raw.lower():
            return SOAPNotes(
                subjective=f"Patient reported: {transcription[:200]}",
                objective="Vitals not recorded (remote assessment via ASHA worker)",
                assessment="Pending physician review — AI pre-screening only",
                plan="Follow ICMR protocol; refer to nearest PHC if symptoms worsen",
            )

        def _extract(label: str) -> str:
            m = re.search(rf"{label}:\s*(.*?)(?=\n[A-Z]{{2,}}:|$)", raw, re.DOTALL | re.IGNORECASE)
            return m.group(1).strip() if m else ""

        return SOAPNotes(
            subjective=_extract("SUBJECTIVE") or f"Patient reported: {transcription[:200]}",
            objective=_extract("OBJECTIVE") or "Not recorded",
            assessment=_extract("ASSESSMENT") or "Pending review",
            plan=_extract("PLAN") or "Follow ICMR protocol",
        )

    # ── Prescription Extraction ───────────────────────────────────────────────

    async def extract_prescription(self, transcription: str) -> List[Medication]:
        system = "You are a pharmacy assistant. Extract medication details from consultation text."
        user = (
            f"Extract all medications from this text as a JSON array.\n"
            f"Each item: name, dosage, frequency, duration, instructions.\n\n{transcription}\n\n"
            f"Return ONLY valid JSON array, no other text."
        )
        raw = self._chat(system, user)
        try:
            # Strip markdown fences if present
            if "```" in raw:
                raw = raw.split("```")[1]
                if raw.startswith("json"):
                    raw = raw[4:]
            match = re.search(r"\[.*\]", raw, re.DOTALL)
            data = json.loads(match.group() if match else raw)
            return [Medication(**item) for item in data]
        except Exception:
            return []

    # ── Case Summary ──────────────────────────────────────────────────────────

    async def generate_case_summary(
        self, symptoms: list, diagnosis: str, risk_level: str
    ) -> str:
        system = "You are a clinical summarisation assistant. Write concise professional case summaries."
        user = (
            f"Write a 3-paragraph clinical case summary for a doctor.\n"
            f"Symptoms: {', '.join(symptoms)}\n"
            f"Diagnosis: {diagnosis}\n"
            f"Risk Level: {risk_level}"
        )
        return self._chat(system, user)

    # ── ICD-10 Extraction (local — no AI needed) ──────────────────────────────

    def extract_icd10_codes(self, diagnosis: str) -> List[str]:
        diagnosis_lower = diagnosis.lower()
        codes = [
            entry["code"]
            for entry in self._icd10
            if entry.get("description", "").lower() in diagnosis_lower
            or diagnosis_lower in entry.get("description", "").lower()
        ]
        return codes[:5] if codes else ["R69"]

    # ── Drug Interaction Check (local — no AI needed) ─────────────────────────

    def check_drug_interactions(self, medications: List[Medication]) -> List[dict]:
        names = [m.name.lower() for m in medications]
        found = []
        for interaction in self._interactions:
            d1 = interaction.get("drug1", "").lower()
            d2 = interaction.get("drug2", "").lower()
            if any(d1 in n for n in names) and any(d2 in n for n in names):
                found.append(interaction)
        return found


# ── Backward-compat alias ─────────────────────────────────────────────────────
GroqClinicalDocsService = BedrockClinicalDocsService
