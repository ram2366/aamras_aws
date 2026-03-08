"""
AWSVoiceProcessor — replaces Groq Whisper with AWS Transcribe Medical.

Keeps the same public interface as the old GroqVoiceProcessor.
Flow:
  1. Upload audio bytes to S3 (temp object)
  2. Start an AWS Transcribe Medical job
  3. Poll until complete (max 60s for short clips)
  4. Fetch transcript from the S3 result URI
  5. Return TranscriptionResult

Falls back to a demo response if AWS is not configured.
"""
import json
import logging
import os
import time
import uuid
import asyncio
import boto3
from botocore.exceptions import BotoCoreError, ClientError

from models.schemas import TranscriptionResult
from services.s3_service import S3Service

logger = logging.getLogger(__name__)

AWS_REGION = os.getenv("AWS_REGION") or os.getenv("AWS_DEFAULT_REGION", "us-east-1")
S3_BUCKET   = os.getenv("AWS_S3_BUCKET", "mediconnect-audio")

# AWS Transcribe Medical language codes
LANGUAGE_MAP = {
    "hi":    "hi-IN",   # Hindi
    "en":    "en-IN",   # Indian English
    "mr":    "en-IN",   # Marathi → fallback to en-IN (not natively supported)
    "ta":    "en-IN",   # Tamil  → fallback
    "te":    "en-IN",   # Telugu → fallback
    "bn":    "en-IN",   # Bengali → fallback
}

MAX_BYTES      = 25 * 1024 * 1024   # 25 MB
POLL_INTERVAL  = 3                   # seconds between status checks
MAX_WAIT       = 120                 # max seconds to wait for job


class AWSVoiceProcessor:

    def __init__(self):
        try:
            self._transcribe = boto3.client("transcribe", region_name=AWS_REGION)
            self._s3 = S3Service()
            logger.info("✅ AWS Transcribe client ready")
        except Exception as e:
            logger.warning("AWS Transcribe init failed: %s — demo mode", e)
            self._transcribe = None
            self._s3 = None

    async def transcribe(self, audio_bytes: bytes, language: str = "en") -> TranscriptionResult:
        if len(audio_bytes) > MAX_BYTES:
            raise ValueError("Audio file exceeds 25 MB limit")

        # ── Demo mode ─────────────────────────────────────────────────────────
        if not self._transcribe or not self._s3:
            return TranscriptionResult(
                text="[Demo] AWS Transcribe not configured. Set AWS credentials to enable transcription.",
                confidence=0.0,
                detected_language=language,
            )

        lang_code = LANGUAGE_MAP.get(language, "en-IN")
        job_name  = f"mc-{uuid.uuid4().hex[:16]}"

        try:
            # 1. Upload audio to S3
            s3_key = self._s3.upload_audio(audio_bytes, prefix="transcribe-input")
            s3_uri = self._s3.get_s3_uri(s3_key)

            # 2. Start Transcribe Medical job
            # Using standard Transcribe (not Medical) for broader language support
            self._transcribe.start_transcription_job(
                TranscriptionJobName=job_name,
                Media={"MediaFileUri": s3_uri},
                OutputBucketName=S3_BUCKET,
                OutputKey=f"transcribe-output/{job_name}.json",
                IdentifyLanguage=True,
                Settings={
                    "ShowSpeakerLabels": False,
                    "ShowAlternatives": True,
                    "MaxAlternatives": 2,
                },
            )
            logger.info("Started Transcribe job: %s (auto-detecting language)", job_name)

            # 3. Poll for completion
            elapsed = 0
            while elapsed < MAX_WAIT:
                await asyncio.sleep(POLL_INTERVAL)
                elapsed += POLL_INTERVAL
                status = self._transcribe.get_transcription_job(
                    TranscriptionJobName=job_name
                )
                state = status["TranscriptionJob"]["TranscriptionJobStatus"]

                if state == "COMPLETED":
                    # 4. Fetch transcript from S3
                    result_key = f"transcribe-output/{job_name}.json"
                    obj = self._s3._client.get_object(Bucket=S3_BUCKET, Key=result_key)
                    transcript_data = json.loads(obj["Body"].read())
                    transcript_text = (
                        transcript_data["results"]["transcripts"][0]["transcript"]
                    )
                    # Confidence from first alternative
                    items = transcript_data["results"].get("items", [])
                    confidences = [
                        float(i["alternatives"][0].get("confidence", 0.9))
                        for i in items
                        if i.get("type") == "pronunciation" and i.get("alternatives")
                    ]
                    avg_conf = sum(confidences) / len(confidences) if confidences else 0.9

                    logger.info("Transcription complete: '%s...'", transcript_text[:50])
                    return TranscriptionResult(
                        text=transcript_text,
                        confidence=round(avg_conf, 3),
                        detected_language=lang_code,
                    )

                elif state == "FAILED":
                    reason = status["TranscriptionJob"].get("FailureReason", "unknown")
                    raise RuntimeError(f"Transcribe job failed: {reason}")

            raise TimeoutError(f"Transcribe job did not complete within {MAX_WAIT}s")

        except (BotoCoreError, ClientError) as e:
            logger.error("AWS Transcribe error: %s", e)
            raise
        except Exception as e:
            logger.error("Transcription failed: %s", e)
            raise


# ── Backward-compat alias ────────────────────────────────────────────────────
GroqVoiceProcessor = AWSVoiceProcessor
