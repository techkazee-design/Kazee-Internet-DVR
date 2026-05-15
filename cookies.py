"""
Central cookie management for yt-dlp.

Priority order (first that works wins):
  1. DVR_COOKIES_FILE  — path to an existing cookies.txt on disk (validated + expiry checked)
  2. YOUTUBE_COOKIES   — base64-encoded contents of a cookies.txt
  3. cookies.txt       — file in the project root (local dev)
  4. DVR_COOKIES_BROWSER — pull live cookies from a locally installed browser (local dev only)
  5. No cookies        — yt-dlp uses android client fallback (works for most videos)

For Railway: set YOUTUBE_COOKIES env var (base64-encoded cookies.txt).
  PowerShell: [Convert]::ToBase64String([IO.File]::ReadAllBytes("cookies.txt")) | Set-Clipboard
"""

import base64
import logging
import os
import platform
import subprocess
import tempfile
import time
from pathlib import Path

logger = logging.getLogger(__name__)

_resolved_path: str | None = None
_NO_COOKIES = "__none__"

SUPPORTED_BROWSERS = {"chrome", "firefox", "edge", "brave", "chromium", "opera", "vivaldi", "safari"}

# Critical session cookies — if any of these are expired, the whole file is stale
_CRITICAL_COOKIES = {
    "__Secure-1PSIDTS", "__Secure-3PSIDTS",
    "SIDCC", "__Secure-1PSIDCC", "__Secure-3PSIDCC",
}


def get_cookies_path() -> str | None:
    """Resolve cookies.txt path once and cache it. Returns None if none found/valid."""
    global _resolved_path
    if _resolved_path is None:
        _resolved_path = _resolve() or _NO_COOKIES
    return None if _resolved_path == _NO_COOKIES else _resolved_path


def get_cookies_from_browser_arg() -> str | None:
    """Return browser name for --cookies-from-browser, or None."""
    browser = os.getenv("DVR_COOKIES_BROWSER", "").strip().lower()
    return browser if browser in SUPPORTED_BROWSERS else None


def invalidate_cache() -> None:
    """Force re-resolution on next call (useful after uploading new cookies)."""
    global _resolved_path
    _resolved_path = None


def _resolve() -> str | None:
    # ── 1. Explicit file path env var ────────────────────────────────────────
    explicit = os.getenv("DVR_COOKIES_FILE", "").strip()
    if explicit:
        p = Path(explicit)
        if p.exists():
            if _validate(p):
                logger.info("Cookies: using DVR_COOKIES_FILE -> %s", explicit)
                return explicit
            else:
                logger.warning("Cookies: DVR_COOKIES_FILE=%s failed validation — deleting.", explicit)
                try:
                    p.unlink()
                except Exception as exc:
                    logger.warning("Cookies: could not delete %s: %s", explicit, exc)
                os.environ.pop("DVR_COOKIES_FILE", None)
        else:
            logger.warning("Cookies: DVR_COOKIES_FILE=%s does not exist — clearing.", explicit)
            os.environ.pop("DVR_COOKIES_FILE", None)

    # ── 2. Base64-encoded env var ─────────────────────────────────────────────
    b64 = os.getenv("YOUTUBE_COOKIES", "").strip()
    if b64:
        try:
            content = base64.b64decode(b64).decode("utf-8")
            path = _write_temp(content)
            if _validate(Path(path)):
                logger.info("Cookies: decoded YOUTUBE_COOKIES -> %s", path)
                os.environ["DVR_COOKIES_FILE"] = path
                return path
            else:
                logger.warning("Cookies: YOUTUBE_COOKIES decoded but failed validation (expired?).")
        except Exception as exc:
            logger.warning("Cookies: failed to decode YOUTUBE_COOKIES: %s", exc)

    # ── 3. cookies.txt in project root ───────────────────────────────────────
    root_cookies = Path(__file__).parent / "cookies.txt"
    if root_cookies.exists():
        if _validate(root_cookies):
            logger.info("Cookies: using project root cookies.txt -> %s", root_cookies)
            os.environ["DVR_COOKIES_FILE"] = str(root_cookies)
            return str(root_cookies)
        else:
            logger.warning("Cookies: project root cookies.txt failed validation — ignoring.")

    # ── 4. Extract from browser (local dev only) ──────────────────────────────
    browser = get_cookies_from_browser_arg()
    if browser:
        extracted = _extract_from_browser(browser)
        if extracted:
            return extracted

    # ── 5. No cookies — android client fallback will handle most videos ───────
    logger.warning(
        "Cookies: none found. Using android player client fallback. "
        "Age-restricted videos will fail. "
        "Set YOUTUBE_COOKIES (base64) to enable full access."
    )
    return None


def _validate(path: Path) -> bool:
    """
    Validate Netscape cookie format AND check that critical session cookies
    are not expired. Returns False if cookies are stale/expired.
    """
    try:
        text = path.read_bytes().decode("utf-8", errors="replace")
        data_lines = [
            line for line in text.splitlines()
            if line.strip() and not line.startswith("#")
        ]

        if not data_lines:
            logger.debug("Cookies validation: no data lines in %s", path)
            return False

        # Sanity check — a real YouTube cookie file should have at least 8 cookies
        if len(data_lines) < 8:
            logger.warning(
                "Cookies validation: only %d cookie lines — file looks incomplete, rejecting.",
                len(data_lines),
            )
            return False

        now = time.time()
        has_youtube = False

        for line in data_lines:
            parts = line.split("\t")
            if len(parts) != 7:
                logger.debug("Cookies validation: expected 7 fields, got %d", len(parts))
                return False

            domain, include_sub, _path, secure, expiry, name, _value = parts

            if include_sub not in ("TRUE", "FALSE"):
                logger.debug("Cookies validation: bad include_subdomains %r", include_sub)
                return False
            if secure not in ("TRUE", "FALSE"):
                logger.debug("Cookies validation: bad secure %r", secure)
                return False
            try:
                exp = float(expiry)
            except ValueError:
                logger.debug("Cookies validation: non-numeric expiry %r", expiry)
                return False

            if "youtube.com" in domain:
                has_youtube = True
                # Reject if a critical session cookie is expired
                if name in _CRITICAL_COOKIES and exp > 0 and exp < now:
                    logger.warning(
                        "Cookies: critical cookie '%s' expired %dh ago — rejecting file.",
                        name, int((now - exp) / 3600),
                    )
                    return False

        if not has_youtube:
            logger.debug("Cookies validation: no youtube.com cookies in %s", path)
            return False

        return True

    except Exception as exc:
        logger.warning("Cookies validation error for %s: %s", path, exc)
        return False


def _extract_from_browser(browser: str) -> str | None:
    """Extract cookies from a locally installed browser via yt-dlp."""
    import sys
    dest = "/tmp/yt_cookies_browser.txt" if platform.system() != "Windows" else \
           str(Path(tempfile.gettempdir()) / "yt_cookies_browser.txt")

    logger.info("Cookies: extracting from browser %s -> %s", browser, dest)
    try:
        result = subprocess.run(
            [sys.executable, "-m", "yt_dlp",
             "--cookies-from-browser", browser,
             "--cookies", dest,
             "--skip-download", "--quiet",
             "https://www.youtube.com/"],
            capture_output=True, text=True, timeout=30,
        )
        if result.returncode == 0 and Path(dest).exists() and _validate(Path(dest)):
            logger.info("Cookies: browser extraction succeeded -> %s", dest)
            os.environ["DVR_COOKIES_FILE"] = dest
            return dest
        logger.warning("Cookies: browser extraction failed (rc=%d): %s",
                       result.returncode, result.stderr[:200])
    except subprocess.TimeoutExpired:
        logger.warning("Cookies: browser extraction timed out.")
    except Exception as exc:
        logger.warning("Cookies: browser extraction error: %s", exc)
    return None


def _write_temp(content: str) -> str:
    """Write cookie content to a temp file with Unix line endings."""
    path = "/tmp/yt_cookies.txt" if platform.system() != "Windows" else \
           str(Path(tempfile.gettempdir()) / "yt_cookies.txt")
    with open(path, "wb") as f:
        f.write(content.replace("\r\n", "\n").encode("utf-8"))
    return path
