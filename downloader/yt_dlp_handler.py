"""
Download handler that wraps yt-dlp.
- Video always outputs .mp4
- Audio-only always outputs .mp3 (converted via ffmpeg)
- Supports quality, bitrate, subtitles, duration trimming
"""

import asyncio
import logging
import os
import shutil
from pathlib import Path
from typing import Any

import yt_dlp

from config import DOWNLOAD_DIR, YTDLP_OUTPUT_TEMPLATE
from cookies import get_cookies_path, get_cookies_from_browser_arg

logger = logging.getLogger(__name__)

# ── ffmpeg detection ──────────────────────────────────────────────────────────
_FFMPEG_KNOWN = r"C:\Users\sc813\Downloads\ffmpeg-8.0.1-essentials_build\ffmpeg-8.0.1-essentials_build\bin\ffmpeg.exe"

def _find_ffmpeg() -> str | None:
    # On Railway/Linux ffmpeg is on PATH via nixpacks
    found = shutil.which("ffmpeg")
    if found:
        return found
    # Windows fallback — local dev machine
    _FFMPEG_KNOWN = r"C:\Users\sc813\Downloads\ffmpeg-8.0.1-essentials_build\ffmpeg-8.0.1-essentials_build\bin\ffmpeg.exe"
    if Path(_FFMPEG_KNOWN).exists():
        return _FFMPEG_KNOWN
    return None

FFMPEG_PATH = _find_ffmpeg()
HAS_FFMPEG  = FFMPEG_PATH is not None
logger.info("ffmpeg: %s", FFMPEG_PATH or "NOT FOUND")


# ── Node.js detection (for yt-dlp EJS/JS challenge solver) ───────────────────

def _find_node() -> str | None:
    """
    Find the Node.js binary. yt-dlp needs this to solve YouTube's JS challenges
    (n-parameter and signature decryption). Without it, many YouTube downloads fail.

    yt-dlp's own runtime detection sometimes misses Node on Windows when running
    as a Python module, so we locate it explicitly and pass it via js_runtimes.
    """
    # 1. Explicit env var override
    explicit = os.getenv("DVR_NODE_PATH", "").strip()
    if explicit and Path(explicit).exists():
        return explicit

    # 2. shutil.which — works when node is on PATH
    found = shutil.which("node")
    if found:
        return found

    # 3. Common Windows install locations
    for candidate in [
        r"C:\Program Files\nodejs\node.exe",
        r"C:\Program Files (x86)\nodejs\node.exe",
    ]:
        if Path(candidate).exists():
            return candidate

    return None

NODE_PATH = _find_node()
logger.info("node: %s", NODE_PATH or "NOT FOUND — YouTube JS challenges may fail")

# ── Deno detection (preferred JS runtime for yt-dlp on Railway) ───────────────
def _find_deno() -> str | None:
    found = shutil.which("deno")
    if found:
        return found
    # Deno installed via install.sh goes here
    for candidate in ["/root/.deno/bin/deno", "/home/app/.deno/bin/deno"]:
        if Path(candidate).exists():
            return candidate
    return None

DENO_PATH = _find_deno()
logger.info("deno: %s", DENO_PATH or "NOT FOUND")


# ── Format string builder ─────────────────────────────────────────────────────

def build_format_string(quality: str = "best") -> str:
    """
    Build yt-dlp format selector.

    Always ends with a plain 'best' fallback so platforms like TikTok,
    Instagram, Twitter etc. that only offer pre-merged formats still work.
    """
    if quality == "audio_only":
        if HAS_FFMPEG:
            return "bestaudio[ext=m4a]/bestaudio[ext=mp3]/bestaudio/best"
        else:
            return "bestaudio[ext=m4a]/bestaudio/best"

    if not HAS_FFMPEG:
        # No ffmpeg — must use pre-merged single file formats only
        if quality == "best":
            return "best[ext=mp4]/best"
        return f"best[height<={quality}][ext=mp4]/best[height<={quality}]/best"

    if quality == "best":
        # Try split streams first (YouTube), fall back to pre-merged (TikTok etc.)
        return "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best[ext=mp4]/best"

    return (
        f"bestvideo[height<={quality}][ext=mp4]+bestaudio[ext=m4a]"
        f"/bestvideo[height<={quality}]+bestaudio"
        f"/best[height<={quality}][ext=mp4]"
        f"/best[height<={quality}]"
        f"/best"
    )


# ── ydl options builder ───────────────────────────────────────────────────────

def _build_ydl_opts(
    quality: str = "best",
    audio_bitrate: str = "best",
    subtitle_lang: str | None = None,
    start_time: str | None = None,
    end_time: str | None = None,
    extra: dict | None = None,
) -> dict:
    is_audio_only = quality == "audio_only"
    fmt = build_format_string(quality)

    # Output template — use .mp3 extension for audio, .mp4 for video
    # yt-dlp will rename after postprocessing
    outtmpl = YTDLP_OUTPUT_TEMPLATE

    opts: dict[str, Any] = {
        "format": fmt,
        "outtmpl": outtmpl,
        "quiet": True,
        "no_warnings": True,
        "writeinfojson": False,
        "writethumbnail": False,
        "abort_on_error": False,  # never abort — fall back gracefully
        # Use android + web clients. Deno (installed in Docker) solves JS challenges.
        "extractor_args": {"youtube": {"player_client": ["android", "web"]}},
    }

    # Pass Node.js path so yt-dlp can solve YouTube's JS challenges (n-param + sig)
    if NODE_PATH:
        opts["js_runtimes"] = [("node", NODE_PATH)]
    elif DENO_PATH:
        opts["js_runtimes"] = [("deno", DENO_PATH)]

    # Pass cookies if available — supplements the player client auth
    cookies_path = get_cookies_path()
    if cookies_path:
        opts["cookiefile"] = cookies_path
        logger.info("Using cookies from: %s", cookies_path)
    else:
        # Fallback: pull live cookies from a locally installed browser
        # (only works on local dev machines, not Railway)
        browser = get_cookies_from_browser_arg()
        if browser:
            opts["cookiesfrombrowser"] = (browser,)
            logger.info("Using cookies from browser: %s", browser)

    if HAS_FFMPEG:
        ffmpeg_dir = str(Path(FFMPEG_PATH).parent)
        opts["ffmpeg_location"] = ffmpeg_dir

        if is_audio_only:
            # Always convert to MP3 regardless of source format
            bitrate = audio_bitrate if audio_bitrate != "best" else "320"
            opts["postprocessors"] = [
                {
                    "key": "FFmpegExtractAudio",
                    "preferredcodec": "mp3",
                    "preferredquality": bitrate,
                },
                {
                    "key": "FFmpegMetadata",  # embed title/artist tags
                    "add_metadata": True,
                },
            ]
            # Force yt-dlp to keep the file after postprocessing
            opts["keepvideo"] = False
        else:
            # Merge video+audio into MP4, re-encode audio to AAC for compatibility
            opts["merge_output_format"] = "mp4"
            opts["postprocessors"] = [
                {
                    "key": "FFmpegVideoRemuxer",
                    "preferedformat": "mp4",
                },
            ]
            # Force AAC audio codec so the mp4 plays on all devices/players
            opts["postprocessor_args"] = {
                "merger": ["-c:v", "copy", "-c:a", "aac", "-b:a", "192k"],
            }

    # Subtitles (video only)
    if not is_audio_only and subtitle_lang and subtitle_lang != "none":
        opts["writesubtitles"] = True
        opts["subtitleslangs"] = [subtitle_lang]
        if HAS_FFMPEG:
            opts["embedsubtitles"] = True

    # Duration trimming (requires ffmpeg)
    if HAS_FFMPEG and (start_time or end_time):
        s = _parse_time(start_time) if start_time else 0
        e = _parse_time(end_time)   if end_time   else float("inf")
        opts["download_ranges"] = yt_dlp.utils.download_range_func(None, [[s, e]])
        opts["force_keyframes_at_cuts"] = True

    if extra:
        opts.update(extra)

    return opts


def _parse_time(t: str) -> float:
    try:
        parts = t.strip().split(":")
        if len(parts) == 3:
            return int(parts[0]) * 3600 + int(parts[1]) * 60 + float(parts[2])
        elif len(parts) == 2:
            return int(parts[0]) * 60 + float(parts[1])
        return float(parts[0])
    except Exception:
        return 0.0


# ── Metadata extraction ───────────────────────────────────────────────────────

def _base_ydl_opts() -> dict:
    """Minimal yt-dlp options shared by metadata/format extraction calls."""
    opts: dict = {
        "quiet": True,
        "no_warnings": True,
        "extractor_args": {"youtube": {"player_client": ["android", "web"]}},
    }
    if NODE_PATH:
        opts["js_runtimes"] = [("node", NODE_PATH)]
    elif DENO_PATH:
        opts["js_runtimes"] = [("deno", DENO_PATH)]
    cookies_path = get_cookies_path()
    if cookies_path:
        opts["cookiefile"] = cookies_path
    else:
        browser = get_cookies_from_browser_arg()
        if browser:
            opts["cookiesfrombrowser"] = (browser,)
    return opts


def _extract_info_sync(url: str) -> dict:
    with yt_dlp.YoutubeDL(_base_ydl_opts()) as ydl:
        return ydl.extract_info(url, download=False)


def _extract_formats_sync(url: str) -> dict:
    with yt_dlp.YoutubeDL(_base_ydl_opts()) as ydl:
        info = ydl.extract_info(url, download=False)

    formats = info.get("formats", [])
    resolutions = set()
    for f in formats:
        h = f.get("height")
        if h and f.get("vcodec") != "none":
            resolutions.add(h)

    subs = {}
    for lang, sub_list in (info.get("subtitles") or {}).items():
        subs[lang] = sub_list[0].get("name", lang) if sub_list else lang
    for lang, sub_list in (info.get("automatic_captions") or {}).items():
        if lang not in subs:
            subs[lang] = f"{sub_list[0].get('name', lang)} (auto)" if sub_list else f"{lang} (auto)"

    return {
        "title": info.get("title"),
        "duration": info.get("duration"),
        "thumbnail": info.get("thumbnail"),
        "uploader": info.get("uploader"),
        "resolutions": sorted(resolutions, reverse=True),
        "subtitles": subs,
        "has_ffmpeg": HAS_FFMPEG,
    }


async def fetch_metadata(url: str) -> dict:
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, _extract_info_sync, url)


async def fetch_formats(url: str) -> dict:
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, _extract_formats_sync, url)


# ── Download ──────────────────────────────────────────────────────────────────

def _resolve_final_path(downloaded_files: list[str], info: dict, ydl, quality: str) -> str:
    """
    After yt-dlp finishes (including postprocessing), find the actual output file.
    For audio_only the extension changes to .mp3 after FFmpegExtractAudio runs.
    """
    is_audio = quality == "audio_only"

    if downloaded_files:
        candidate = Path(downloaded_files[-1])
        if is_audio:
            # ffmpeg renames source (.webm/.m4a/.opus) → .mp3
            mp3 = candidate.with_suffix(".mp3")
            if mp3.exists():
                return str(mp3)
            # Check sibling files with same stem but .mp3
            for f in candidate.parent.glob(candidate.stem + "*.mp3"):
                return str(f)
        else:
            mp4 = candidate.with_suffix(".mp4")
            if mp4.exists():
                return str(mp4)
        if candidate.exists():
            return str(candidate)

    # Fall back to yt-dlp's prepared filename
    base = Path(ydl.prepare_filename(info))
    if is_audio:
        mp3 = base.with_suffix(".mp3")
        if mp3.exists():
            return str(mp3)
        # Search the output dir for any .mp3 with matching stem
        for f in base.parent.glob(base.stem + "*.mp3"):
            return str(f)
    else:
        mp4 = base.with_suffix(".mp4")
        if mp4.exists():
            return str(mp4)

    return str(base)


def _download_sync(
    url: str,
    quality: str = "best",
    audio_bitrate: str = "best",
    subtitle_lang: str | None = None,
    start_time: str | None = None,
    end_time: str | None = None,
    progress_hook=None,
) -> tuple[dict, str]:
    downloaded_files: list[str] = []

    def _ydl_progress_hook(d: dict):
        if progress_hook is None:
            return
        status = d.get("status")
        if status == "downloading":
            total   = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
            downloaded = d.get("downloaded_bytes", 0)
            percent = round((downloaded / total) * 100, 1) if total else 0
            speed   = d.get("_speed_str", "").strip()
            eta     = d.get("_eta_str", "").strip()
            title   = d.get("info_dict", {}).get("title", "")
            progress_hook(
                stage="downloading",
                percent=percent,
                speed=speed,
                eta=eta,
                title=title,
            )
        elif status == "finished":
            progress_hook(stage="processing", percent=99, speed="", eta="Converting…")

    class FilepathCollector:
        def debug(self, msg: str) -> None:
            if "[download] Destination:" in msg:
                downloaded_files.append(msg.split("Destination: ", 1)[1].strip())
        def warning(self, msg: str) -> None:
            pass
        def error(self, msg: str) -> None:
            logger.error("yt-dlp: %s", msg)

    opts = _build_ydl_opts(
        quality=quality,
        audio_bitrate=audio_bitrate,
        subtitle_lang=subtitle_lang,
        start_time=start_time,
        end_time=end_time,
        extra={
            "logger": FilepathCollector(),
            "quiet": False,
            "progress_hooks": [_ydl_progress_hook],
        },
    )

    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(url, download=True)
        file_path = _resolve_final_path(downloaded_files, info, ydl, quality)

    return info, file_path


async def download(
    url: str,
    quality: str = "best",
    audio_bitrate: str = "best",
    subtitle_lang: str | None = None,
    start_time: str | None = None,
    end_time: str | None = None,
    progress_hook=None,
) -> tuple[dict, str]:
    logger.info("Downloading %s [quality=%s audio=%s subs=%s trim=%s-%s]",
                url, quality, audio_bitrate, subtitle_lang, start_time, end_time)
    loop = asyncio.get_event_loop()
    info, file_path = await loop.run_in_executor(
        None, _download_sync, url, quality, audio_bitrate, subtitle_lang, start_time, end_time, progress_hook
    )
    logger.info("Download complete: %s", file_path)
    return info, file_path


def is_supported(url: str) -> bool:
    extractors = yt_dlp.extractor.gen_extractors()
    return any(e.suitable(url) for e in extractors)
