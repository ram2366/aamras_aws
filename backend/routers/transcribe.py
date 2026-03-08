"""
Transcribe router — POST /api/transcribe
"""
from fastapi import APIRouter, Depends, Request, UploadFile, File, HTTPException
from services.voice_processor import GroqVoiceProcessor
from models.schemas import TranscriptionResult

router = APIRouter()
processor = GroqVoiceProcessor()

ALLOWED_TYPES = {"audio/mpeg", "audio/wav", "audio/ogg", "audio/webm", "audio/mp4", "audio/m4a"}
MAX_BYTES = 25 * 1024 * 1024


@router.post("", response_model=TranscriptionResult)
async def transcribe(
    request: Request,
    file: UploadFile = File(...),
    language: str = "en",
):
    if file.content_type and file.content_type not in ALLOWED_TYPES:
        raise HTTPException(415, f"Unsupported media type: {file.content_type}")

    audio_bytes = await file.read()
    if len(audio_bytes) > MAX_BYTES:
        raise HTTPException(413, "Audio exceeds 25 MB limit")

    try:
        return await processor.transcribe(audio_bytes, language)
    except Exception as e:
        raise HTTPException(503, f"Transcription service error: {str(e)}")
