"""
Notify router — send WhatsApp/SMS notifications
"""
from fastapi import APIRouter, HTTPException, Request
from services.notification_service import TwilioNotificationService

router = APIRouter()
notifier = TwilioNotificationService()


@router.post("/whatsapp")
async def send_whatsapp(body: dict):
    phone   = body.get("phone", "")
    message = body.get("message", "")
    if not phone or not message:
        raise HTTPException(400, "phone and message required")
    success = await notifier.send_whatsapp(phone, message)
    return {"success": success}


@router.post("/diagnosis-result")
async def send_diagnosis(body: dict):
    """Forward a pre-formatted diagnosis result to a WhatsApp number."""
    from models.schemas import DiagnosisResult, Prediction, RiskLevel
    phone = body.pop("phone", "")
    try:
        result = DiagnosisResult(**body)
        success = await notifier.send_diagnosis_result(phone, result)
        return {"success": success}
    except Exception as e:
        raise HTTPException(400, str(e))
