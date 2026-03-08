"""
KnowledgeBase — loads icmr_protocols.json, caches in Redis with 24h TTL.
Falls back to AI-generated treatment plan via Amazon Bedrock when disease
is not found in the static ICMR protocols file.
"""
import json
import logging
import os
import boto3
import asyncio
from pathlib import Path
from functools import partial

logger = logging.getLogger(__name__)

DATA_FILE  = Path(__file__).parent.parent / "data" / "icmr_protocols.json"
CACHE_TTL  = 86_400  # 24 hours
BEDROCK_MODEL = os.getenv("BEDROCK_MODEL_ID", "amazon.nova-pro-v1:0")
AWS_REGION    = os.getenv("AWS_REGION", "us-east-1")

GENERIC_PROTOCOL = {
    "medications": [
        {"name": "Paracetamol", "dosage": "500mg", "frequency": "Every 6 hours as needed", "duration": "3-5 days", "purpose": "Fever and pain relief"}
    ],
    "home_care": [
        "Rest adequately and drink plenty of fluids",
        "Monitor temperature regularly",
        "Eat light, easily digestible meals",
    ],
    "when_to_seek_help": [
        "Fever above 103°F (39.4°C) for more than 2 days",
        "Difficulty breathing or chest pain",
        "Symptoms worsening after 3 days",
        "Altered consciousness or confusion",
    ],
    "prevention": [
        "Maintain good hand hygiene",
        "Drink safe, clean water",
        "Eat freshly cooked food",
    ],
}

_bedrock_client = None

def _get_bedrock():
    global _bedrock_client
    if _bedrock_client is None:
        _bedrock_client = boto3.client("bedrock-runtime", region_name=AWS_REGION)
    return _bedrock_client


def _call_bedrock_sync(disease: str) -> dict:
    """
    Synchronous Bedrock call — generates a treatment protocol for the given disease.
    Returns a dict matching the icmr_protocols.json schema.
    """
    prompt = f"""You are a clinical assistant supporting ASHA workers in rural India.
Generate a practical treatment protocol for: {disease}

Follow ICMR primary healthcare guidelines. Return ONLY valid JSON with this exact structure:
{{
  "medications": [
    {{"name": "...", "dosage": "...", "frequency": "...", "duration": "...", "purpose": "..."}}
  ],
  "home_care": ["step 1", "step 2", "step 3"],
  "when_to_seek_help": ["warning sign 1", "warning sign 2"],
  "prevention": ["tip 1", "tip 2"]
}}

Rules:
- Use generic drug names (no brand names)
- Use simple language an ASHA worker can understand
- Include emergency referral in when_to_seek_help if life-threatening
- Maximum 4 medications, 5 home care steps, 4 warning signs, 3 prevention tips
- Return ONLY the JSON, no explanation"""

    body = json.dumps({
        "messages": [{"role": "user", "content": [{"text": prompt}]}],
        "inferenceConfig": {"maxTokens": 800, "temperature": 0.2},
    })

    client = _get_bedrock()
    response = client.invoke_model(
        modelId=BEDROCK_MODEL,
        body=body,
        contentType="application/json",
        accept="application/json",
    )
    raw = json.loads(response["body"].read())

    # Extract text from response
    content = raw.get("output", {}).get("message", {}).get("content", [])
    text = content[0].get("text", "") if content else ""

    # Strip markdown fences if present
    text = text.strip()
    if text.startswith("```"):
        text = text.split("```")[1]
        if text.startswith("json"):
            text = text[4:]
    text = text.strip().rstrip("`").strip()

    return json.loads(text)


class KnowledgeBase:
    def __init__(self, redis_client=None):
        self._redis = redis_client
        self._protocols: dict = {}
        self._load()

    def _load(self):
        try:
            with open(DATA_FILE) as f:
                self._protocols = json.load(f)
            logger.info("Loaded %d ICMR protocols", len(self._protocols))
        except Exception as e:
            logger.error("Failed to load icmr_protocols.json: %s", e)
            self._protocols = {}

    async def get_treatment(self, disease: str) -> dict:
        key = f"treatment:{disease.lower().strip()}"

        # 1. Try Redis cache first
        if self._redis:
            try:
                cached = await self._redis.get(key)
                if cached:
                    return json.loads(cached)
            except Exception:
                pass

        # 2. Look up in static ICMR protocols (exact match)
        result = self._protocols.get(disease.lower().strip())

        # 3. Fuzzy partial match in static protocols
        if not result:
            for k, v in self._protocols.items():
                if k in disease.lower() or disease.lower() in k:
                    result = v
                    break

        # 4. AI-generated treatment plan via Amazon Bedrock
        if not result:
            logger.info("Generating AI treatment plan for: %s", disease)
            try:
                loop = asyncio.get_event_loop()
                result = await loop.run_in_executor(
                    None, partial(_call_bedrock_sync, disease)
                )
                logger.info("AI-generated treatment plan for '%s'", disease)
            except Exception as e:
                logger.warning("Bedrock treatment generation failed (%s): %s", disease, e)
                result = GENERIC_PROTOCOL

        # 5. Cache result in Redis for 24h
        if self._redis:
            try:
                await self._redis.setex(key, CACHE_TTL, json.dumps(result))
            except Exception:
                pass

        return result
