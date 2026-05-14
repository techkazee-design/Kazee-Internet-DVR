"""
Central configuration for Internet DVR.
Edit these values or override via environment variables.
"""

import os
from pathlib import Path

# ── Storage ──────────────────────────────────────────────────────────────────
BASE_DIR = Path(__file__).parent

# On Railway use /tmp for writable storage, locally use ./recordings
_default_download = "/tmp/recordings" if os.getenv("RAILWAY_ENVIRONMENT") else str(BASE_DIR / "recordings")
DOWNLOAD_DIR = Path(os.getenv("DVR_DOWNLOAD_DIR", _default_download))
DOWNLOAD_DIR.mkdir(parents=True, exist_ok=True)

# ── Database ──────────────────────────────────────────────────────────────────
# Railway injects DATABASE_URL as postgres://... — convert to async SQLAlchemy URL
_raw_db = os.getenv("DATABASE_URL", "")
if _raw_db.startswith("postgres://"):
    # SQLAlchemy requires postgresql+asyncpg://
    _raw_db = _raw_db.replace("postgres://", "postgresql+asyncpg://", 1)
elif _raw_db.startswith("postgresql://") and "+asyncpg" not in _raw_db:
    _raw_db = _raw_db.replace("postgresql://", "postgresql+asyncpg://", 1)

if _raw_db:
    DATABASE_URL = _raw_db
elif os.getenv("RAILWAY_ENVIRONMENT"):
    DATABASE_URL = "sqlite+aiosqlite:////tmp/dvr.db"
else:
    DATABASE_URL = f"sqlite+aiosqlite:///{BASE_DIR / 'dvr.db'}"

# ── yt-dlp defaults ───────────────────────────────────────────────────────────
# Use a single pre-merged file so ffmpeg is not required.
# Falls back through progressively lower quality until it finds one that works.
YTDLP_FORMAT = os.getenv(
    "DVR_FORMAT",
    "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best"
)

# ── ffmpeg ────────────────────────────────────────────────────────────────────
# Explicit path so yt-dlp doesn't have to rely on system PATH
FFMPEG_PATH = os.getenv(
    "DVR_FFMPEG_PATH",
    r"C:\Users\sc813\Downloads\ffmpeg-8.0.1-essentials_build\ffmpeg-8.0.1-essentials_build\bin\ffmpeg.exe"
)
YTDLP_OUTPUT_TEMPLATE = str(DOWNLOAD_DIR / "%(uploader)s" / "%(title)s.%(ext)s")

# ── Cookies ───────────────────────────────────────────────────────────────────
# Path to a cookies.txt file exported from your browser (Netscape format).
# Set DVR_COOKIES_FILE env var on Railway, or drop cookies.txt in the project root.
_default_cookies = str(BASE_DIR / "cookies.txt")
COOKIES_FILE = os.getenv("DVR_COOKIES_FILE", _default_cookies)
WHISPER_MODEL = os.getenv("DVR_WHISPER_MODEL", "base")   # tiny | base | small | medium | large
WHISPER_LANGUAGE = os.getenv("DVR_WHISPER_LANG", None)   # None = auto-detect

# ── HuggingFace summarisation ─────────────────────────────────────────────────
SUMMARIZER_MODEL = os.getenv("DVR_SUMMARIZER_MODEL", "facebook/bart-large-cnn")
TAGGER_MODEL = os.getenv("DVR_TAGGER_MODEL", "cardiffnlp/twitter-roberta-base-topic-latest")

# ── API server ────────────────────────────────────────────────────────────────
API_HOST = os.getenv("DVR_HOST", "127.0.0.1")
API_PORT = int(os.getenv("DVR_PORT", 8000))
