"""
FastAPI application.
- All data endpoints are under /api/...
- The built React app (frontend/dist/) is served as static files.
"""

import asyncio
import json
import logging
import os
import uuid
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, UploadFile, File
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from database.db import get_session, init_db, list_recordings, get_recording, update_recording, create_recording, AsyncSessionLocal
from database.models import Recording
from api.payments import router as payments_router
from api.redeem import router as redeem_router
from cookies import get_cookies_path, invalidate_cache as invalidate_cookies_cache, get_cookies_from_browser_arg

logger = logging.getLogger(__name__)
FRONTEND_DIST = Path(__file__).parent.parent / "frontend" / "dist"
logger.info("FRONTEND_DIST = %s  exists=%s", FRONTEND_DIST, FRONTEND_DIST.exists())

# ── In-memory progress store ──────────────────────────────────────────────────
# Maps job_id → latest progress dict
_progress: dict[str, dict] = {}


# ── Lifespan ──────────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    logger.info("Database initialised.")
    yield


app = FastAPI(title="Internet DVR", version="2.0.0", lifespan=lifespan)
app.include_router(payments_router)
app.include_router(redeem_router)


# ── Pydantic schemas ──────────────────────────────────────────────────────────

class DownloadRequest(BaseModel):
    url: str
    # Quality & audio
    quality: str = "best"           # "best","2160","1440","1080","720","480","360","audio_only"
    audio_bitrate: str = "best"     # "best","320","192","128"
    # Subtitles
    subtitle_lang: str | None = None  # e.g. "en", "es", "none"
    # Duration trimming
    start_time: str | None = None   # "MM:SS" or "HH:MM:SS"
    end_time: str | None = None
    # AI features
    run_transcription: bool = False
    run_tagging: bool = False


class AIPromptRequest(BaseModel):
    url: str
    prompt: str                     # natural language e.g. "1080p with English subs, first 10 minutes"
    run_transcription: bool = False
    run_tagging: bool = False


class FormatsResponse(BaseModel):
    title: str | None
    duration: float | None
    thumbnail: str | None
    uploader: str | None
    resolutions: list[int]
    subtitles: dict[str, str]
    has_ffmpeg: bool


class AIParseResponse(BaseModel):
    quality: str
    audio_bitrate: str
    subtitle_lang: str | None
    start_time: str | None
    end_time: str | None
    explanation: str


class RecordingOut(BaseModel):
    id: int
    url: str
    platform: str | None
    title: str | None
    uploader: str | None
    description: str | None
    duration: float | None
    thumbnail_url: str | None
    file_path: str | None
    file_size: int | None
    transcript: str | None
    summary: str | None
    tags: str | None
    downloaded_at: str

    model_config = {"from_attributes": True}


# ── Utility ───────────────────────────────────────────────────────────────────

async def _do_download(
    session: AsyncSession,
    req: DownloadRequest,
    job_id: str | None = None,
) -> Recording:
    from downloader import yt_dlp_handler, direct_handler

    def _set_progress(**kwargs):
        if job_id:
            _progress[job_id] = {**_progress.get(job_id, {}), **kwargs}

    url = req.url
    _set_progress(stage="downloading", percent=0, speed="", eta="", title="")

    try:
        if yt_dlp_handler.is_supported(url):
            info, file_path = await yt_dlp_handler.download(
                url,
                quality=req.quality,
                audio_bitrate=req.audio_bitrate,
                subtitle_lang=req.subtitle_lang,
                start_time=req.start_time,
                end_time=req.end_time,
                progress_hook=_set_progress if job_id else None,
            )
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
                "file_size": meta.get("file_size") or (os.path.getsize(file_path) if file_path else None),
            }
    except Exception as exc:
        _set_progress(stage="error", error=str(exc))
        logger.exception("Download failed for %s", url)
        raise HTTPException(status_code=500, detail=str(exc))

    recording = await create_recording(session, **rec_data)
    _set_progress(stage="processing", percent=100, title=recording.title or url)

    if req.run_transcription and recording.file_path:
        _set_progress(stage="transcribing")
        await _run_transcription(session, recording)

    if req.run_tagging and recording.transcript:
        _set_progress(stage="tagging")
        await _run_tagging(session, recording)

    _set_progress(stage="done", recording_id=recording.id)
    return recording



# ── API routes ────────────────────────────────────────────────────────────────

@app.get("/api/debug/fs", include_in_schema=False)
async def debug_fs():
    """Temporary debug endpoint — shows filesystem and yt-dlp state on Railway."""
    import os
    import yt_dlp
    cwd = os.getcwd()
    dist = FRONTEND_DIST
    return {
        "cwd": cwd,
        "frontend_dist": str(dist),
        "frontend_dist_exists": dist.exists(),
        "frontend_dist_files": [str(p) for p in dist.iterdir()] if dist.exists() else [],
        "cwd_contents": os.listdir(cwd),
        "yt_dlp_version": yt_dlp.version.__version__,
    }


@app.get("/api/search")
async def search_content(
    q: str,
    source: str = "youtube",
    count: int = 12,
):
    from downloader.search import search
    if not q.strip():
        raise HTTPException(status_code=400, detail="Query is required")
    try:
        results = await search(q.strip(), source=source, count=min(count, 20))
        return results
    except RuntimeError as exc:
        # Return error as JSON so frontend can show it
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


# ── Cookie management ─────────────────────────────────────────────────────────

@app.get("/api/cookies/status")
async def cookies_status():
    """Check whether a valid cookies.txt is loaded."""
    path = get_cookies_path()
    if path and Path(path).exists():
        import time
        stat = Path(path).stat()
        age_hours = round((time.time() - stat.st_mtime) / 3600, 1)
        return {
            "status": "ok",
            "path": path,
            "size_bytes": stat.st_size,
            "age_hours": age_hours,
            "source": _cookie_source(),
        }

    # Check if browser fallback is configured
    browser = get_cookies_from_browser_arg()
    if browser:
        return {
            "status": "browser",
            "message": f"No cookies.txt found, but browser fallback is configured ({browser}). "
                       "Cookies will be pulled live from your browser on each download.",
            "source": f"browser:{browser}",
        }

    return {
        "status": "missing",
        "message": (
            "No cookies.txt found. YouTube downloads will likely fail. "
            "Upload a fresh cookies.txt via the Cookie Manager, "
            "or set the YOUTUBE_COOKIES env var (base64-encoded), "
            "or set DVR_COOKIES_BROWSER=chrome for local browser extraction."
        ),
    }


@app.post("/api/cookies/upload")
async def cookies_upload(file: UploadFile = File(...)):
    """
    Upload a fresh cookies.txt (Netscape format) exported from your browser.
    The file is saved to disk and the cookie cache is invalidated immediately.

    How to export:
      1. Install 'Get cookies.txt LOCALLY' browser extension
      2. Visit youtube.com while logged in
      3. Click the extension → Export → save as cookies.txt
      4. Upload here
    """
    content = await file.read()
    text = content.decode("utf-8", errors="replace")

    # Basic validation — must look like a Netscape cookie file
    if "youtube.com" not in text:
        raise HTTPException(
            status_code=400,
            detail="File does not appear to contain YouTube cookies. "
                   "Make sure you exported from youtube.com.",
        )

    # Write to a stable path and update the env var
    import platform, tempfile
    if platform.system() != "Windows":
        dest = "/tmp/yt_cookies.txt"
    else:
        dest = str(Path(tempfile.gettempdir()) / "yt_cookies.txt")

    with open(dest, "wb") as f:
        f.write(text.replace("\r\n", "\n").encode("utf-8"))

    os.environ["DVR_COOKIES_FILE"] = dest
    invalidate_cookies_cache()
    # Re-resolve so the new file is picked up immediately
    new_path = get_cookies_path()

    logger.info("Cookies updated via upload → %s", new_path)
    return {"status": "ok", "path": new_path, "size_bytes": Path(dest).stat().st_size}


def _cookie_source() -> str:
    if os.getenv("DVR_COOKIES_FILE"):
        return "DVR_COOKIES_FILE env var"
    if os.getenv("YOUTUBE_COOKIES"):
        return "YOUTUBE_COOKIES env var (base64)"
    root = Path(__file__).parent.parent / "cookies.txt"
    if root.exists():
        return "project root cookies.txt"
    return "unknown"


@app.get("/api/formats", response_model=FormatsResponse)
async def get_formats(url: str):
    """
    Fetch available video resolutions and subtitle languages for a URL.
    Call this before showing the download form so the UI can populate dropdowns.
    """
    from downloader.yt_dlp_handler import fetch_formats, is_supported
    if not is_supported(url):
        raise HTTPException(status_code=400, detail="URL not supported by yt-dlp")
    try:
        data = await fetch_formats(url)
        return data
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/ai/status")
async def ai_status():
    """Check which AI features are available on this server."""
    whisper_ok = False
    transformers_ok = False
    try:
        import whisper  # noqa
        whisper_ok = True
    except ModuleNotFoundError:
        pass
    try:
        import transformers  # noqa
        transformers_ok = True
    except ModuleNotFoundError:
        pass
    return {
        "transcription": whisper_ok,
        "tagging": transformers_ok,
        "whisper_model": os.getenv("DVR_WHISPER_MODEL", "base") if whisper_ok else None,
        "message": (
            "All AI features available" if (whisper_ok and transformers_ok)
            else "Some AI features unavailable — see install instructions in README"
        ),
    }


@app.post("/api/ai/parse", response_model=AIParseResponse)
async def ai_parse_prompt(body: dict):
    """
    Parse a natural language prompt into download settings.
    Body: { "prompt": "...", "subtitles": {...} }
    """
    from ai.smart_settings import parse_ai_prompt
    prompt = body.get("prompt", "")
    subtitles = body.get("subtitles", {})
    if not prompt:
        raise HTTPException(status_code=400, detail="prompt is required")
    result = parse_ai_prompt(prompt, available_subtitles=subtitles)
    return result


@app.post("/api/download/start")
async def start_download(req: DownloadRequest):
    """
    Start a download job and return a job_id immediately.
    Poll /api/download/progress/{job_id} for live progress via SSE.
    """
    job_id = str(uuid.uuid4())
    _progress[job_id] = {"stage": "queued", "percent": 0}

    async def run():
        async with AsyncSessionLocal() as session:
            try:
                await _do_download(session, req, job_id=job_id)
            except Exception:
                pass  # error already stored in _progress

    asyncio.create_task(run())
    return {"job_id": job_id}


@app.get("/api/download/progress/{job_id}")
async def download_progress(job_id: str):
    """SSE stream — sends progress updates until download is done or errors."""
    async def event_stream():
        while True:
            data = _progress.get(job_id, {"stage": "unknown"})
            yield f"data: {json.dumps(data)}\n\n"
            stage = data.get("stage", "")
            if stage in ("done", "error"):
                _progress.pop(job_id, None)
                break
            await asyncio.sleep(0.5)

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/api/download/poll/{job_id}")
async def download_poll(job_id: str):
    """
    Polling endpoint — returns current progress as JSON.
    Better than SSE for Railway/proxies that cut long connections.
    """
    data = _progress.get(job_id, {"stage": "unknown"})
    # Clean up completed jobs after returning
    if data.get("stage") in ("done", "error"):
        _progress.pop(job_id, None)
    return data


@app.post("/api/download", response_model=RecordingOut)
async def download_url(
    req: DownloadRequest,
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """Download with full manual control (blocking — waits for completion)."""
    return await _do_download(session, req)

@app.post("/api/download/ai", response_model=RecordingOut)
async def download_with_ai(
    req: AIPromptRequest,
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """
    AI-powered download: describe what you want in plain English.
    The AI parses the prompt and builds the download settings automatically.
    """
    from ai.smart_settings import parse_ai_prompt
    from downloader.yt_dlp_handler import fetch_formats

    # Fetch available formats so AI can pick a valid subtitle lang
    try:
        fmt_data = await fetch_formats(req.url)
        available_subs = fmt_data.get("subtitles", {})
    except Exception:
        available_subs = {}

    settings = parse_ai_prompt(req.prompt, available_subtitles=available_subs)

    dl_req = DownloadRequest(
        url=req.url,
        quality=settings["quality"] or "best",
        audio_bitrate=settings["audio_bitrate"] or "best",
        subtitle_lang=settings.get("subtitle_lang"),
        start_time=settings.get("start_time"),
        end_time=settings.get("end_time"),
        run_transcription=req.run_transcription,
        run_tagging=req.run_tagging,
    )
    return await _do_download(session, dl_req)


@app.get("/api/recordings/{recording_id}/file")
async def download_file(
    recording_id: int,
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """Stream the recorded file to the browser so it saves to the user's Downloads folder."""
    from fastapi.responses import FileResponse as FR
    rec = await get_recording(session, recording_id)
    if rec is None:
        raise HTTPException(status_code=404, detail="Recording not found")
    if not rec.file_path or not Path(rec.file_path).exists():
        raise HTTPException(status_code=404, detail="File not found on disk")

    file_path = Path(rec.file_path)
    ext = file_path.suffix.lower()

    # Set correct MIME type so browser handles it properly
    mime_map = {
        ".mp4":  "video/mp4",
        ".mp3":  "audio/mpeg",
        ".webm": "video/webm",
        ".mkv":  "video/x-matroska",
        ".m4a":  "audio/mp4",
        ".ogg":  "audio/ogg",
    }
    media_type = mime_map.get(ext, "application/octet-stream")

    return FR(
        path=str(file_path),
        filename=file_path.name,
        media_type=media_type,
    )
@app.get("/api/recordings", response_model=list[RecordingOut])
async def get_recordings(session: Annotated[AsyncSession, Depends(get_session)]):
    return await list_recordings(session)


@app.get("/api/recordings/{recording_id}", response_model=RecordingOut)
async def get_recording_detail(
    recording_id: int,
    session: Annotated[AsyncSession, Depends(get_session)],
):
    rec = await get_recording(session, recording_id)
    if rec is None:
        raise HTTPException(status_code=404, detail="Recording not found")
    return rec


@app.post("/api/recordings/{recording_id}/transcribe", response_model=RecordingOut)
async def transcribe_recording(
    recording_id: int,
    session: Annotated[AsyncSession, Depends(get_session)],
):
    rec = await get_recording(session, recording_id)
    if rec is None:
        raise HTTPException(status_code=404, detail="Recording not found")
    if not rec.file_path:
        raise HTTPException(status_code=400, detail="No local file to transcribe")
    await _run_transcription(session, rec)
    return rec


@app.post("/api/recordings/{recording_id}/tag", response_model=RecordingOut)
async def tag_recording(
    recording_id: int,
    session: Annotated[AsyncSession, Depends(get_session)],
):
    rec = await get_recording(session, recording_id)
    if rec is None:
        raise HTTPException(status_code=404, detail="Recording not found")
    if not rec.transcript:
        raise HTTPException(status_code=400, detail="No transcript — transcribe first")
    await _run_tagging(session, rec)
    return rec


# ── Serve React frontend ──────────────────────────────────────────────────────

if FRONTEND_DIST.exists():
    # Serve everything in dist/ as static files (JS, CSS, favicon, etc.)
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")

    # Serve favicon and any other root-level static files
    @app.get("/favicon.svg", include_in_schema=False)
    async def favicon():
        f = FRONTEND_DIST / "favicon.svg"
        return FileResponse(f) if f.exists() else HTTPException(status_code=404)

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str):
        # Never intercept API routes
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found")
        # Serve index.html for all frontend routes (SPA)
        index = FRONTEND_DIST / "index.html"
        if index.exists():
            return FileResponse(index)
        return {"error": "Frontend not built", "dist_path": str(FRONTEND_DIST)}
else:
    logger.warning("FRONTEND_DIST not found at %s — serving API only", FRONTEND_DIST)

    @app.get("/", include_in_schema=False)
    async def no_frontend():
        return {
            "message": "API running. Frontend not built.",
            "dist_expected_at": str(FRONTEND_DIST),
            "docs": "/docs",
        }


# ── Internal helpers ──────────────────────────────────────────────────────────

async def _run_transcription(session: AsyncSession, rec: Recording) -> None:
    try:
        from ai.transcriber import transcribe
    except ModuleNotFoundError as exc:
        logger.warning("Transcription unavailable — missing dependency: %s", exc)
        raise HTTPException(
            status_code=503,
            detail="Transcription unavailable: openai-whisper is not installed. "
                   "Run: pip install openai-whisper",
        )
    try:
        transcript = await transcribe(rec.file_path)
        await update_recording(session, rec.id, transcript=transcript, transcribed_at=datetime.utcnow().isoformat())
        rec.transcript = transcript
    except Exception as exc:
        logger.exception("Transcription failed for recording %d", rec.id)
        raise HTTPException(status_code=500, detail=f"Transcription failed: {exc}")


async def _run_tagging(session: AsyncSession, rec: Recording) -> None:
    try:
        from ai.tagger import summarize, tag
    except ModuleNotFoundError as exc:
        logger.warning("Tagging unavailable — missing dependency: %s", exc)
        raise HTTPException(
            status_code=503,
            detail="Tagging unavailable: transformers is not installed. "
                   "Run: pip install transformers",
        )
    try:
        summary = await summarize(rec.transcript)
        tags = await tag(rec.transcript)
        await update_recording(session, rec.id, summary=summary, tags=", ".join(tags), summarized_at=datetime.utcnow().isoformat())
        rec.summary = summary
        rec.tags = ", ".join(tags)
    except Exception as exc:
        logger.exception("Tagging failed for recording %d", rec.id)
        raise HTTPException(status_code=500, detail=f"Tagging failed: {exc}")
