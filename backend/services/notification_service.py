"""
TwilioNotificationService — WhatsApp/SMS with exponential backoff retry
"""
import asyncio
import logging
import os

from twilio.rest import Client

from models.schemas import DiagnosisResult, RiskLevel

logger = logging.getLogger(__name__)

TWILIO_ACCOUNT_SID    = os.getenv("TWILIO_ACCOUNT_SID", "")
TWILIO_AUTH_TOKEN     = os.getenv("TWILIO_AUTH_TOKEN", "")
TWILIO_WHATSAPP_FROM  = os.getenv("TWILIO_WHATSAPP_NUMBER", "whatsapp:+14155238886")

RISK_EMOJI = {
    RiskLevel.EMERGENCY: "🚨 EMERGENCY",
    RiskLevel.URGENT:    "⚠️ URGENT",
    RiskLevel.ROUTINE:   "✅ ROUTINE",
}


class TwilioNotificationService:
    def __init__(self):
        self._client = (
            Client(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
            if TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN
            else None
        )

    # ── Core send with retry ──────────────────────────────────────────────────

    async def send_whatsapp(self, to_number: str, message: str) -> bool:
        to = to_number if to_number.startswith("whatsapp:") else f"whatsapp:{to_number}"
        for attempt in range(3):
            try:
                if not self._client:
                    logger.warning("Twilio not configured — message not sent: %s", message[:80])
                    return False
                self._client.messages.create(
                    from_=TWILIO_WHATSAPP_FROM,
                    to=to,
                    body=message,
                )
                return True
            except Exception as e:
                wait = 2 ** attempt          # 1s, 2s, 4s
                logger.warning("WhatsApp send attempt %d failed: %s (retry in %ds)", attempt + 1, e, wait)
                if attempt < 2:
                    await asyncio.sleep(wait)
        return False

    # ── Rich diagnosis result message ─────────────────────────────────────────

    async def send_diagnosis_result(self, phone: str, result: DiagnosisResult) -> bool:
        emoji_label = RISK_EMOJI.get(result.risk_level, result.risk_level)
        confidence_pct = int(result.ensemble_confidence * 100)
        top2 = ", ".join(
            f"{p.disease} ({int(p.confidence * 100)}%)" for p in result.top_3[1:3]
        )
        hospital = (
            result.nearest_hospitals[0].get("name", "N/A")
            if result.nearest_hospitals
            else "See nearest PHC"
        )
        msg = (
            f"🏥 *MediConnect AI Diagnosis*\n\n"
            f"Risk Level: {emoji_label}\n"
            f"Primary Diagnosis: *{result.top_prediction.disease}* "
            f"({confidence_pct}% confidence)\n"
            f"Other possibilities: {top2 or 'None'}\n\n"
            f"📋 Treatment: {result.treatment_plan[:200]}...\n\n"
            f"🏨 Nearest Hospital: {hospital}\n\n"
            f"_MediConnect AI — For emergencies call 108_"
        )
        return await self.send_whatsapp(phone, msg)
