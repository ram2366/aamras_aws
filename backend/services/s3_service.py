"""
S3Service — thin wrapper around boto3 S3 for audio uploads and presigned URLs.
Used by voice_processor.py to store audio before AWS Transcribe processes it.
"""
import logging
import os
import uuid

import boto3
from botocore.exceptions import BotoCoreError, ClientError

logger = logging.getLogger(__name__)

AWS_REGION  = os.getenv("AWS_REGION", "ap-south-1")
S3_BUCKET   = os.getenv("AWS_S3_BUCKET", "mediconnect-audio")


class S3Service:

    def __init__(self):
        try:
            self._client = boto3.client("s3", region_name=AWS_REGION)
            logger.info("✅ S3 client ready (bucket: %s)", S3_BUCKET)
        except Exception as e:
            logger.warning("S3 init failed: %s", e)
            self._client = None

    def upload_audio(self, audio_bytes: bytes, prefix: str = "audio") -> str:
        """
        Upload raw audio bytes to S3.
        Returns the S3 object key (e.g. 'audio/abc123.ogg').
        Raises RuntimeError if S3 is not configured.
        """
        if not self._client:
            raise RuntimeError("S3 client not configured — set AWS credentials")

        key = f"{prefix}/{uuid.uuid4()}.ogg"
        try:
            self._client.put_object(
                Bucket=S3_BUCKET,
                Key=key,
                Body=audio_bytes,
                ContentType="audio/ogg",
            )
            logger.info("Uploaded audio to s3://%s/%s", S3_BUCKET, key)
            return key
        except (BotoCoreError, ClientError) as e:
            logger.error("S3 upload failed: %s", e)
            raise

    def get_presigned_url(self, key: str, expiry_seconds: int = 3600) -> str:
        """Return a temporary pre-signed URL to download/stream an audio file."""
        if not self._client:
            return ""
        return self._client.generate_presigned_url(
            "get_object",
            Params={"Bucket": S3_BUCKET, "Key": key},
            ExpiresIn=expiry_seconds,
        )

    def get_s3_uri(self, key: str) -> str:
        """Return the s3:// URI for a given key (used by Transcribe)."""
        return f"s3://{S3_BUCKET}/{key}"
