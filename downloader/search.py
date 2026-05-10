"""
Search hub — fetches results from YouTube/SoundCloud using yt-dlp.
"""

import asyncio
import logging
import os
from pathlib import Path

import yt_dlp

from cookies import get_cookies_path

logger = logging.getLogger(__name__)

DEFAULT_COUNT = 12

SOURCE_PREFIXES = {
    "youtube":    "ytsearch",
    "soundcloud": "scsearch",
}

# YouTube Music doesn't have a working yt-dlp search prefix in newer versions.
# We fall back to a regular YouTube search scoped to music content instead.
MUSIC_FALLBACK = True


def _search_sync(query: str, source: str = "youtube", count: int = DEFAULT_COUNT) -> list[dict]:
    # YouTube Music search prefix is broken in newer yt-dlp — fall back to
    # a regular YouTube search with "music" appended to the query.
    if source == "music":
        prefix = SOURCE_PREFIXES["youtube"]
        search_query = f"{prefix}{count}:{query} music"
    else:
        prefix = SOURCE_PREFIXES.get(source, "ytsearch")
        search_query = f"{prefix}{count}:{query}"

    opts = {
        "quiet": False,          # show errors in logs
        "no_warnings": False,
        "extract_flat": "in_playlist",
        "skip_download": True,
        "ignoreerrors": False,   # don't hide errors
        "noplaylist": False,
    }

    # Get cookies path from central resolver
    cookies_path = get_cookies_path()
    if cookies_path:
        opts["cookiefile"] = cookies_path
        logger.info("Search using cookies from %s", cookies_path)
    else:
        logger.warning("No cookies available — YouTube may block search")

    results = []
    try:
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(search_query, download=False)

        if not info:
            logger.warning("Search returned no info for %r", query)
            return []

        entries = info.get("entries", [])
        logger.info("Search %r returned %d entries", query, len(entries))

        for entry in entries:
            if not entry:
                continue

            video_id = entry.get("id", "")
            url = entry.get("webpage_url") or entry.get("url") or ""

            # Reconstruct YouTube URL from ID if needed
            if source in ("youtube", "music") and video_id:
                if "youtube.com" not in url and "youtu.be" not in url:
                    url = f"https://www.youtube.com/watch?v={video_id}"

            if not url:
                continue

            # Get best thumbnail
            thumbnail = ""
            thumbs = entry.get("thumbnails")
            if thumbs and isinstance(thumbs, list):
                thumbnail = thumbs[-1].get("url", "")
            elif entry.get("thumbnail"):
                thumbnail = entry["thumbnail"]
            elif video_id and source in ("youtube", "music"):
                thumbnail = f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"

            results.append({
                "id":          video_id,
                "url":         url,
                "title":       entry.get("title") or "Untitled",
                "uploader":    entry.get("uploader") or entry.get("channel") or "",
                "duration":    entry.get("duration"),
                "thumbnail":   thumbnail,
                "view_count":  entry.get("view_count"),
                "source":      source,
                "description": (entry.get("description") or "")[:200],
            })

    except yt_dlp.utils.DownloadError as e:
        err = str(e)
        logger.error("yt-dlp search error: %s", err)
        if "Sign in" in err or "bot" in err.lower():
            raise RuntimeError("YouTube bot detection triggered. Cookies may be expired.")
        raise RuntimeError(f"Search failed: {err}")
    except Exception as e:
        logger.exception("Unexpected search error: %s", e)
        raise

    return results


async def search(query: str, source: str = "youtube", count: int = DEFAULT_COUNT) -> list[dict]:
    if not query.strip():
        return []
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, _search_sync, query, source, count)
