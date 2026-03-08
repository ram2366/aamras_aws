"""
TwilioTelemedicineBridge — video room creation, access tokens, doctor lookup, case summary
"""
import json
import logging
import os

import boto3
from twilio.jwt.access_token import AccessToken
from twilio.jwt.access_token.grants import VideoGrant
from twilio.rest import Client

logger = logging.getLogger(__name__)

TWILIO_ACCOUNT_SID = os.getenv("TWILIO_ACCOUNT_SID", "")
TWILIO_AUTH_TOKEN  = os.getenv("TWILIO_AUTH_TOKEN", "")
TWILIO_API_KEY     = os.getenv("TWILIO_API_KEY", "")
TWILIO_API_SECRET  = os.getenv("TWILIO_API_SECRET", "")
AWS_REGION = os.getenv("AWS_REGION") or os.getenv("AWS_DEFAULT_REGION", "us-east-1")
BEDROCK_MODEL      = os.getenv("BEDROCK_MODEL_ID", "us.amazon.nova-pro-v1:0")


class TwilioTelemedicineBridge:

    def __init__(self, db_pool=None):
        self._db = db_pool
        self._twilio = (
            Client(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
            if TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN
            else None
        )
        try:
            self._bedrock = boto3.client("bedrock-runtime", region_name=AWS_REGION)
        except Exception:
            self._bedrock = None

    # ── Doctor lookup ─────────────────────────────────────────────────────────

    async def find_available_doctor(self, district: str, state: str) -> dict | None:
        if not self._db:
            return None
        row = await self._db.fetchrow(
            """
            SELECT id, name, phone, district, state
            AND last_active > NOW() - INTERVAL '2 minutes'
            FROM users
            WHERE role = 'doctor' AND status = 'online'
            ORDER BY
                CASE WHEN district = $1 THEN 10 ELSE 0 END +
                CASE WHEN state    = $2 THEN  5 ELSE 0 END DESC
            LIMIT 1
            """,
            district,
            state,
        )
        return dict(row) if row else None

    async def list_available_doctors(self, district: str, state: str) -> list:
        if not self._db:
            return []
        rows = await self._db.fetch(
            """
            SELECT id, name, phone, district, state, status
            FROM users
            WHERE role = 'doctor' AND status = 'online'
            AND last_active > NOW() - INTERVAL '2 minutes'
            ORDER BY
                CASE WHEN district = $1 THEN 10 ELSE 0 END +
                CASE WHEN state    = $2 THEN  5 ELSE 0 END DESC
            LIMIT 10
            """,
            district,
            state,
        )
        return [dict(r) for r in rows]

    # ── Video room ────────────────────────────────────────────────────────────

    def create_video_room(self, consultation_id: str) -> dict:
        room_name = f"mediconnect-{consultation_id[:8]}"
        if not self._twilio:
            return {"room_sid": "DEMO_SID", "room_name": room_name}
        try:
            room = self._twilio.video.v1.rooms.create(
                unique_name=room_name,
                record_participants_on_connect=False,
            )
            return {"room_sid": room.sid, "room_name": room.unique_name}
        except Exception as e:
            logger.warning("Twilio create room failed: %s", e)
            return {"room_sid": "DEMO_SID", "room_name": room_name}

    # ── Access token ──────────────────────────────────────────────────────────

    def generate_access_token(self, user_id: str, room_name: str) -> str:
        if not all([TWILIO_ACCOUNT_SID, TWILIO_API_KEY, TWILIO_API_SECRET]):
            return "DEMO_TOKEN"
        token = AccessToken(
            TWILIO_ACCOUNT_SID,
            TWILIO_API_KEY,
            TWILIO_API_SECRET,
            identity=str(user_id),

            ttl=3600,
        )
        token.add_grant(VideoGrant(room=room_name))
        return token.to_jwt()

    # ── Case summary (Bedrock) ────────────────────────────────────────────────

    async def generate_case_summary(
        self,
        symptoms: list,
        diagnosis: str,
        risk_level: str,
        patient_age: int,
    ) -> str:
        if not self._bedrock:
            return "Case summary unavailable — AWS Bedrock not configured."
        try:
            body = json.dumps({
                "messages": [{
                    "role": "user",
                    "content": [{
                        "text": (
                            f"Write a 3-paragraph clinical case summary for a doctor.\n"
                            f"Patient age: {patient_age}\n"
                            f"Symptoms: {', '.join(symptoms)}\n"
                            f"Diagnosis: {diagnosis}\n"
                            f"Risk: {risk_level}"
                        )
                    }]
                }],
                "system": [{"text": "You are a clinical case summariser writing for a doctor. Be concise and factual."}],
                "inferenceConfig": {"temperature": 0.3, "maxTokens": 512}
            })
            r = self._bedrock.invoke_model(
                modelId=BEDROCK_MODEL, body=body,
                contentType="application/json", accept="application/json"
            )
            result = json.loads(r["body"].read())
            return result["output"]["message"]["content"][0]["text"].strip()
        except Exception as e:
            logger.warning("Bedrock case summary failed: %s", e)
            return f"Case summary unavailable: {e}"
