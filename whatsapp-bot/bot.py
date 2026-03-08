"""
MediConnect WhatsApp Bot — Twilio webhook handler
Conversation state machine stored in Redis
"""
import json
import os
from fastapi import FastAPI, Form, Request, Response
from twilio.twiml.messaging_response import MessagingResponse
import httpx
import redis.asyncio as aioredis
from contextlib import asynccontextmanager

BACKEND_URL       = os.getenv("BACKEND_URL", "http://backend:8000")
REDIS_URL         = os.getenv("REDIS_URL", "redis://redis:6379")
TWILIO_WHATSAPP   = os.getenv("TWILIO_WHATSAPP_NUMBER", "whatsapp:+14155238886")

# ── State machine steps ───────────────────────────────────────────────────────
STEP_GREETING    = "greeting"
STEP_LANGUAGE    = "language"
STEP_SYMPTOMS    = "symptoms"
STEP_PATIENT_AGE = "patient_age"
STEP_PATIENT_SEX = "patient_sex"
STEP_DISTRICT    = "district"
STEP_CONFIRM     = "confirm"
STEP_DONE        = "done"

GREETINGS = {
    "hi": (
        "🌿 *नमस्ते! MediConnect AI में आपका स्वागत है।*\n\n"
        "भाषा चुनें / Choose language:\n1️⃣ हिंदी\n2️⃣ English"
    ),
    "en": (
        "🌿 *Welcome to MediConnect AI!*\n\n"
        "Choose language:\n1️⃣ हिंदी (Hindi)\n2️⃣ English"
    ),
}

PROMPTS_HI = {
    "symptoms": "🤒 मरीज़ के लक्षण बताएं (उदाहरण: बुखार, खांसी, सिरदर्द):",
    "patient_age": "🎂 मरीज़ की उम्र क्या है? (सालों में)",
    "patient_sex": "👤 मरीज़ का लिंग:\n1️⃣ पुरुष\n2️⃣ महिला",
    "district": "📍 जिला का नाम बताएं:",
    "confirm": "✅ डेटा भेज रहे हैं, कृपया प्रतीक्षा करें...",
}

PROMPTS_EN = {
    "symptoms": "🤒 Describe the patient's symptoms (e.g. fever, cough, headache):",
    "patient_age": "🎂 What is the patient's age (in years)?",
    "patient_sex": "👤 Patient's gender:\n1️⃣ Male\n2️⃣ Female",
    "district": "📍 Enter the patient's district:",
    "confirm": "✅ Analysing... please wait.",
}


# ── State helpers ─────────────────────────────────────────────────────────────

async def get_state(redis, phone: str) -> dict:
    raw = await redis.get(f"wa:state:{phone}")
    return json.loads(raw) if raw else {"step": STEP_GREETING, "lang": "en", "data": {}}


async def set_state(redis, phone: str, state: dict):
    await redis.setex(f"wa:state:{phone}", 3600, json.dumps(state))


# ── App ───────────────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.redis = await aioredis.from_url(REDIS_URL, decode_responses=True)
    yield
    await app.state.redis.close()


app = FastAPI(title="MediConnect WhatsApp Bot", lifespan=lifespan)


def _twiml(msg: str) -> Response:
    resp = MessagingResponse()
    resp.message(msg)
    return Response(content=str(resp), media_type="application/xml")


@app.get("/whatsapp/health")
async def health():
    return {"status": "ok"}


@app.post("/whatsapp/webhook")
async def webhook(request: Request, Body: str = Form(...), From: str = Form(...)):
    redis = request.app.state.redis
    phone = From.replace("whatsapp:", "").strip()
    msg   = Body.strip()

    state = await get_state(redis, phone)
    step  = state["step"]
    lang  = state.get("lang", "en")
    data  = state.get("data", {})
    prompts = PROMPTS_HI if lang == "hi" else PROMPTS_EN

    # ── Greeting / reset ──────────────────────────────────────────────────────
    if step == STEP_GREETING or msg.lower() in ("hi", "hello", "start", "नमस्ते"):
        await set_state(redis, phone, {"step": STEP_LANGUAGE, "lang": "en", "data": {}})
        return _twiml(GREETINGS["en"])

    # ── Language selection ────────────────────────────────────────────────────
    if step == STEP_LANGUAGE:
        lang = "hi" if msg.strip() in ("1", "1️⃣", "hindi", "हिंदी") else "en"
        prompts = PROMPTS_HI if lang == "hi" else PROMPTS_EN
        state.update({"step": STEP_SYMPTOMS, "lang": lang})
        await set_state(redis, phone, state)
        return _twiml(prompts["symptoms"])

    # ── Symptoms ──────────────────────────────────────────────────────────────
    if step == STEP_SYMPTOMS:
        data["symptoms"] = msg
        state.update({"step": STEP_PATIENT_AGE, "data": data})
        await set_state(redis, phone, state)
        return _twiml(prompts["patient_age"])

    # ── Age ───────────────────────────────────────────────────────────────────
    if step == STEP_PATIENT_AGE:
        try:
            data["age"] = int(msg.split()[0])
        except ValueError:
            return _twiml("❌ Please enter a valid age (numbers only).")
        state.update({"step": STEP_PATIENT_SEX, "data": data})
        await set_state(redis, phone, state)
        return _twiml(prompts["patient_sex"])

    # ── Sex ───────────────────────────────────────────────────────────────────
    if step == STEP_PATIENT_SEX:
        data["gender"] = "male" if msg.strip() in ("1", "1️⃣", "male", "पुरुष") else "female"
        state.update({"step": STEP_DISTRICT, "data": data})
        await set_state(redis, phone, state)
        return _twiml(prompts["district"])

    # ── District ──────────────────────────────────────────────────────────────
    if step == STEP_DISTRICT:
        data["district"] = msg
        state.update({"step": STEP_CONFIRM, "data": data})
        await set_state(redis, phone, state)

        # ── Call backend /api/assess ──────────────────────────────────────────
        try:
            async with httpx.AsyncClient(timeout=30) as client:
                resp = await client.post(
                    f"{BACKEND_URL}/api/assess",
                    json={
                        "text": data["symptoms"],
                        "language": lang,
                        "patient_age": data.get("age", 30),
                        "patient_gender": data.get("gender", "unknown"),
                        "district": data.get("district", "unknown"),
                        "state": "India",
                    },
                )
                result = resp.json()
        except Exception as e:
            await set_state(redis, phone, {"step": STEP_GREETING, "lang": "en", "data": {}})
            return _twiml(f"⚠️ Service error. Please try again. ({str(e)[:80]})")

        # Format response
        risk     = result.get("risk_level", "ROUTINE")
        disease  = result.get("top_prediction", {}).get("disease", "Unknown")
        conf     = int(result.get("ensemble_confidence", 0) * 100)
        treatment = result.get("treatment_plan", "")[:200]
        risk_emoji = {"EMERGENCY": "🚨 EMERGENCY", "URGENT": "⚠️ URGENT", "ROUTINE": "✅ ROUTINE"}.get(risk, risk)

        reply = (
            f"🏥 *MediConnect AI Diagnosis*\n\n"
            f"Risk: {risk_emoji}\n"
            f"Diagnosis: *{disease}* ({conf}% confidence)\n\n"
            f"📋 {treatment}\n\n"
        )
        if risk == "EMERGENCY":
            reply += "🚨 *Call 108 IMMEDIATELY!*"
        elif risk == "URGENT":
            reply += "⚠️ Visit your nearest PHC today."
        else:
            reply += "✅ Follow home care instructions above."

        reply += "\n\nType *hi* to start a new assessment."

        await set_state(redis, phone, {"step": STEP_GREETING, "lang": "en", "data": {}})
        return _twiml(reply)

    # ── Fallback ──────────────────────────────────────────────────────────────
    await set_state(redis, phone, {"step": STEP_GREETING, "lang": "en", "data": {}})
    return _twiml("Type *hi* to start.")
