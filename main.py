"""
Internet DVR — entry point.

Usage:
  python main.py                        # start the web server
  python main.py download <url>         # CLI download (no server)
  python main.py download <url> --ai    # CLI download + transcribe + tag
"""

import asyncio
import logging
import os
import sys

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


async def cli_download(url: str, run_ai: bool = False) -> None:
    """Standalone CLI download without starting the web server."""
    from database.db import init_db, AsyncSessionLocal, create_recording, update_recording
    from downloader import yt_dlp_handler, direct_handler
    import os
    from datetime import datetime

    await init_db()

    async with AsyncSessionLocal() as session:
        print(f"⬇  Downloading: {url}")

        if yt_dlp_handler.is_supported(url):
            info, file_path = await yt_dlp_handler.download(url)
            rec_data = {
                "url": url,
                "platform": info.get("extractor_key", "unknown").lower(),
                "title": info.get("title"),
                "uploader": info.get("uploader"),
                "description": info.get("description"),
                "duration": info.get("duration"),
                "thumbnail_url": info.get("thumbnail"),
                "file_path": file_path,
                "file_size": os.path.getsize(file_path) if file_path and os.path.exists(file_path) else None,
            }
        else:
            meta = await direct_handler.fetch_metadata(url)
            file_path = await direct_handler.download(url)
            rec_data = {
                "url": url,
                "platform": "direct",
                "title": meta.get("title"),
                "file_path": file_path,
                "file_size": os.path.getsize(file_path) if file_path and os.path.exists(file_path) else None,
            }

        recording = await create_recording(session, **rec_data)
        print(f"✅ Saved: {recording.title!r} → {recording.file_path}")

        if run_ai and recording.file_path:
            from ai.transcriber import transcribe
            from ai.tagger import summarize, tag

            print("🎙  Transcribing…")
            transcript = await transcribe(recording.file_path)
            await update_recording(session, recording.id, transcript=transcript, transcribed_at=datetime.utcnow())
            print(f"   Transcript: {transcript[:200]}…")

            print("🏷  Tagging…")
            summary_text = await summarize(transcript)
            tags = await tag(transcript)
            await update_recording(
                session, recording.id,
                summary=summary_text,
                tags=", ".join(tags),
                summarized_at=datetime.utcnow(),
            )
            print(f"   Summary: {summary_text}")
            print(f"   Tags: {', '.join(tags)}")


def start_server() -> None:
    import uvicorn
    from config import API_HOST, API_PORT
    from cookies import get_cookies_path

    # Resolve cookies at startup — cookies.py will validate DVR_COOKIES_FILE,
    # delete it if bad, then fall through to YOUTUBE_COOKIES or cookies.txt.
    cookies_path = get_cookies_path()
    if cookies_path:
        logger.info("Cookies ready at %s", cookies_path)
    else:
        logger.warning(
            "No cookies configured — YouTube may block requests. "
            "Set YOUTUBE_COOKIES (base64) or DVR_COOKIES_FILE env var, "
            "or place cookies.txt in the project root."
        )

    # Railway injects PORT env var — use it if available
    port = int(os.getenv("PORT", API_PORT))
    host = "0.0.0.0"  # must bind to 0.0.0.0 on Railway

    logger.info("Starting Kazee Internet DVR on http://%s:%d", host, port)
    uvicorn.run("api.app:app", host=host, port=port, reload=False)


if __name__ == "__main__":
    args = sys.argv[1:]

    if args and args[0] == "download":
        if len(args) < 2:
            print("Usage: python main.py download <url> [--ai]")
            sys.exit(1)
        url = args[1]
        run_ai = "--ai" in args
        asyncio.run(cli_download(url, run_ai=run_ai))
    else:
        start_server()
