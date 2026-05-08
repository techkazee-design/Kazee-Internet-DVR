"""
Search hub — fetches video/audio/movie results from multiple sources using yt-dlp.
No API keys required. Uses yt-dlp's built-in search extractors.

Sources:
  ytsearch   — YouTube
  scsearch   — SoundCloud
  ytsearchmusic — YouTube Music
"""

import asyncio
import logging
from typing import Any

import yt_dlp
from config import COOKIES_FILE

logger = logging.getLogger(__name__)

# How many results to fetch per source
DEFAULT_COUNT = 12

SOURCE_PREFIXES = {
    "youtube":       "ytsearch",
    "music":         "ytmsearch",       # YouTube Music
    "soundcloud":    "scsearch",
}


def _search_sync(query: str, source: str = "youtube", count: int = DEFAULT_COUNT) -> list[dict]:
    """
    Run a yt-dlp search synchronously.
    Returns a list of result dicts with normalised fields.
    """
    prefix = SOURCE_PREFIXES.get(source, "ytsearch")
    search_query = f"{prefix}{count}:{query}"

    opts = {
        "quiet": True,
        "no_warnings": True,
        "extract_flat": True,       # don't download, just get metadata
        "skip_download": True,
        "ignoreerrors": True,
    }

    # Use cookies if available to avoid bot detection
    from pathlib import Path
    if Path(COOKIES_FILE).exists():
        opts["cookiefile"] = COOKIES_FILE

    results = []
    try:
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(search_query, download=False)
            entries = info.get("entries", []) if info else []

            for entry in entries:
                if not entry:
                    continue

                # Build a clean URL
                url = entry.get("url") or entry.get("webpage_url") or ""
                video_id = entry.get("id", "")

                # For YouTube flat extracts, reconstruct the full URL
                if source in ("youtube", "music") and video_id and "youtube.com" not in url and "youtu.be" not in url:
                    url = f"https://www.youtube.com/watch?v={video_id}"

                if not url:
                    continue

                # Thumbnail
                thumbnail = entry.get("thumbnail") or entry.get("thumbnails", [{}])
                if isinstance(thumbnail, list) and thumbnail:
                    thumbnail = thumbnail[-1].get("url", "")

                results.append({
                    "id":          video_id,
                    "url":         url,
                    "title":       entry.get("title") or "Untitled",
                    "uploader":    entry.get("uploader") or entry.get("channel") or "",
                    "duration":    entry.get("duration"),
                    "thumbnail":   thumbnail if isinstance(thumbnail, str) else "",
                    "view_count":  entry.get("view_count"),
                    "source":      source,
                    "description": (entry.get("description") or "")[:200],
                })
    except Exception as e:
        logger.error("Search failed for %r: %s", query, e)

    return results


async def search(query: str, source: str = "youtube", count: int = DEFAULT_COUNT) -> list[dict]:
    """Async wrapper around _search_sync."""
    if not query.strip():
        return []
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, _search_sync, query, source, count)
