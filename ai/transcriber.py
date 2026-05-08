"""
Audio transcription using OpenAI Whisper.
The model is loaded once and reused across calls.
"""

import asyncio
import logging
from pathlib import Path

from config import WHISPER_MODEL, WHISPER_LANGUAGE

logger = logging.getLogger(__name__)

_whisper_model = None  # lazy-loaded


def _load_model():
    global _whisper_model
    if _whisper_model is None:
        import whisper
        logger.info("Loading Whisper model '%s' …", WHISPER_MODEL)
        _whisper_model = whisper.load_model(WHISPER_MODEL)
        logger.info("Whisper model loaded.")
    return _whisper_model


def _transcribe_sync(file_path: str) -> str:
    """Run Whisper transcription synchronously (CPU/GPU blocking call)."""
    model = _load_model()
    options = {}
    if WHISPER_LANGUAGE:
        options["language"] = WHISPER_LANGUAGE

    result = model.transcribe(file_path, **options)
    return result.get("text", "").strip()


async def transcribe(file_path: str) -> str:
    """
    Async wrapper around Whisper transcription.
    Runs in a thread pool to avoid blocking the event loop.
    Returns the full transcript as a string.
    """
    path = Path(file_path)
    if not path.exists():
        raise FileNotFoundError(f"Audio file not found: {file_path}")

    logger.info("Transcribing: %s", file_path)
    loop = asyncio.get_event_loop()
    transcript = await loop.run_in_executor(None, _transcribe_sync, file_path)
    logger.info("Transcription complete (%d chars)", len(transcript))
    return transcript
