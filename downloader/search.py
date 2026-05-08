"""
Search hub — fetches results from YouTube/SoundCloud using yt-dlp.
"""

import asyncio
import logging
import os
from pathlib import Path

import yt_dlp

logger = logging.getLogger(__name__)

DEFAULT_COUNT = 12

SOURCE_PREFIXES = {
    "youtube":    "ytsearch",
    "music":      "ytmsearch",
    "soundcloud": "scsearch",
}


def _search_sync(query: str, source: str = "youtube", count: int = DEFAULT_COUNT) -> list[dict]:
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

    # Get cookies path — generate fresh if needed
    cookies_path = os.getenv("DVR_COOKIES_FILE", "")
    if not cookies_path:
        try:
            from generate_cookies import write_cookies
            cookies_path = write_cookies("/tmp/cookies.txt")
            os.environ["DVR_COOKIES_FILE"] = cookies_path
            logger.info("Generated cookies at %s", cookies_path)
        except Exception as e:
            logger.warning("Could not generate cookies: %s", e)

    if cookies_path and Path(cookies_path).exists():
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
