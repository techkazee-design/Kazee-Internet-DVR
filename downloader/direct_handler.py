"""
Direct file download handler for plain HTTP/HTTPS URLs (mp4, mp3, etc.).
Uses httpx with streaming to avoid loading large files into memory.
"""

import asyncio
import logging
import re
from pathlib import Path
from urllib.parse import urlparse

import httpx

from config import DOWNLOAD_DIR

logger = logging.getLogger(__name__)

CHUNK_SIZE = 1024 * 256  # 256 KB


def _safe_filename(url: str) -> str:
    """Derive a safe local filename from a URL."""
    parsed = urlparse(url)
    name = Path(parsed.path).name or "download"
    # Strip query strings that may have leaked into the name
    name = re.sub(r"[?&=].*", "", name)
    return name or "download.bin"


async def download(url: str, dest_dir: Path = DOWNLOAD_DIR) -> str:
    """
    Stream-download a direct URL to dest_dir.
    Returns the local file path as a string.
    """
    dest_dir.mkdir(parents=True, exist_ok=True)
    filename = _safe_filename(url)
    dest_path = dest_dir / filename

    logger.info("Direct download: %s → %s", url, dest_path)

    async with httpx.AsyncClient(follow_redirects=True, timeout=60.0) as client:
        async with client.stream("GET", url) as response:
            response.raise_for_status()
            with open(dest_path, "wb") as f:
                async for chunk in response.aiter_bytes(CHUNK_SIZE):
                    f.write(chunk)

    logger.info("Direct download complete: %s (%d bytes)", dest_path, dest_path.stat().st_size)
    return str(dest_path)


async def fetch_metadata(url: str) -> dict:
    """
    Perform a HEAD request to gather basic metadata for a direct URL.
    Returns a dict with title, file_size, platform='direct'.
    """
    async with httpx.AsyncClient(follow_redirects=True, timeout=15.0) as client:
        resp = await client.head(url)
        resp.raise_for_status()

    content_length = resp.headers.get("content-length")
    return {
        "title": _safe_filename(url),
        "platform": "direct",
        "file_size": int(content_length) if content_length else None,
        "url": url,
    }
