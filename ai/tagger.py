"""
AI-powered summarisation and topic tagging using HuggingFace Transformers.
Both pipelines are lazy-loaded on first use.
"""

import asyncio
import logging

from config import SUMMARIZER_MODEL, TAGGER_MODEL

logger = logging.getLogger(__name__)

_summarizer = None
_tagger = None

MAX_SUMMARY_INPUT = 1024   # tokens (BART limit)
MAX_SUMMARY_LENGTH = 150
MIN_SUMMARY_LENGTH = 40


def _get_summarizer():
    global _summarizer
    if _summarizer is None:
        from transformers import pipeline
        logger.info("Loading summariser model '%s' …", SUMMARIZER_MODEL)
        _summarizer = pipeline("summarization", model=SUMMARIZER_MODEL)
        logger.info("Summariser ready.")
    return _summarizer


def _get_tagger():
    global _tagger
    if _tagger is None:
        from transformers import pipeline
        logger.info("Loading tagger model '%s' …", TAGGER_MODEL)
        _tagger = pipeline("text-classification", model=TAGGER_MODEL, top_k=5)
        logger.info("Tagger ready.")
    return _tagger


def _summarize_sync(text: str) -> str:
    summarizer = _get_summarizer()
    # Truncate to avoid exceeding model limits
    truncated = text[:MAX_SUMMARY_INPUT * 4]  # rough char estimate
    result = summarizer(
        truncated,
        max_length=MAX_SUMMARY_LENGTH,
        min_length=MIN_SUMMARY_LENGTH,
        do_sample=False,
    )
    return result[0]["summary_text"].strip()


def _tag_sync(text: str) -> list[str]:
    tagger = _get_tagger()
    truncated = text[:512 * 4]
    results = tagger(truncated)
    # results is a list of lists when top_k > 1
    labels = []
    for item in (results[0] if isinstance(results[0], list) else results):
        if item["score"] > 0.3:
            labels.append(item["label"])
    return labels


async def summarize(text: str) -> str:
    """Return an AI-generated summary of the provided text."""
    if not text or len(text) < 50:
        return text
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, _summarize_sync, text)


async def tag(text: str) -> list[str]:
    """Return a list of topic tags for the provided text."""
    if not text:
        return []
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, _tag_sync, text)
