"""
Central cookie management for yt-dlp.

Priority order (first that works wins):
  1. DVR_COOKIES_FILE  — path to an existing cookies.txt on disk (validated)
  2. YOUTUBE_COOKIES   — base64-encoded contents of a cookies.txt
                         (paste the whole file, base64-encoded, as a Railway env var)
  3. cookies.txt       — file in the project root (local dev)
  4. --cookies-from-browser — pull live cookies from a locally installed browser
                              (only works when running locally, not on Railway)
  5. No cookies        — yt-dlp runs unauthenticated (may hit bot detection)

How to get fresh cookies:
  - Install the "Get cookies.txt LOCALLY" browser extension
  - Visit youtube.com while logged in
  - Export -> save as cookies.txt
  - For Railway: base64-encode it and set as YOUTUBE_COOKIES env var
      Windows (PowerShell): [Convert]::ToBase64String([IO.File]::ReadAllBytes("cookies.txt"))
      Linux/Mac:            base64 cookies.txt | tr -d '\n'

Browser fallback (local dev only):
  - Set DVR_COOKIES_BROWSER=chrome (or firefox, edge, brave, chromium, opera, vivaldi)
  - yt-dlp will pull cookies directly from that browser's profile
  - This is the most reliable method for local development
"""

import base64
import logging
import os
import platform
import subprocess
import tempfile
from pathlib import Path

logger = logging.getLogger(__name__)

_resolved_path: str | None = None  # module-level cache — None means "not yet resolved"
_NO_COOKIES = "__none__"           # sentinel so we don't retry after confirmed miss

# Browser to use for --cookies-from-browser fallback (local dev only)
# Set DVR_COOKIES_BROWSER=chrome in your .env or environment
SUPPORTED_BROWSERS = {"chrome", "firefox", "edge", "brave", "chromium", "opera", "vivaldi", "safari"}


def get_cookies_path() -> str | None:
    """
    Resolve the cookies.txt path once and cache it.
    Returns the path string if a valid file was found/written, else None.
    """
    global _resolved_path

    if _resolved_path is None:
        _resolved_path = _resolve() or _NO_COOKIES

    return None if _resolved_path == _NO_COOKIES else _resolved_path


def get_cookies_from_browser_arg() -> str | None:
    """
    Return the browser name to pass to yt-dlp's cookiesfrombrowser option,
    or None if not configured / not applicable.

    Only used when no cookies.txt file is available.
    """
    browser = os.getenv("DVR_COOKIES_BROWSER", "").strip().lower()
    if browser in SUPPORTED_BROWSERS:
        return browser
    return None


def invalidate_cache() -> None:
    """Force re-resolution on next call (useful after uploading new cookies)."""
    global _resolved_path
    _resolved_path = None


def _resolve() -> str | None:
    # ── 1. Explicit file path env var ─────────────────────────────────────────
    explicit = os.getenv("DVR_COOKIES_FILE", "").strip()
    if explicit:
        p = Path(explicit)
        if p.exists():
            if _validate(p):
                logger.info("Cookies: using DVR_COOKIES_FILE -> %s", explicit)
                return explicit
            else:
                # Bad file — delete it from disk so yt-dlp can never pick it up,
                # and clear the env var so we fall through to YOUTUBE_COOKIES.
                logger.warning(
                    "Cookies: DVR_COOKIES_FILE=%s failed validation — deleting and clearing.",
                    explicit,
                )
                try:
                    p.unlink()
                    logger.info("Cookies: deleted bad file %s", explicit)
                except Exception as exc:
                    logger.warning("Cookies: could not delete bad file %s: %s", explicit, exc)
                os.environ.pop("DVR_COOKIES_FILE", None)
        else:
            logger.warning(
                "Cookies: DVR_COOKIES_FILE=%s does not exist — clearing env var.", explicit
            )
            os.environ.pop("DVR_COOKIES_FILE", None)

    # ── 2. Base64-encoded cookie content env var ──────────────────────────────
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
                logger.warning("Cookies: YOUTUBE_COOKIES decoded but failed validation.")
        except Exception as exc:
            logger.warning("Cookies: failed to decode YOUTUBE_COOKIES: %s", exc)

    # ── 3. cookies.txt in project root ────────────────────────────────────────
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

    # ── 5. No cookies available ───────────────────────────────────────────────
    logger.warning(
        "Cookies: none found. YouTube downloads may fail due to bot detection. "
        "Set YOUTUBE_COOKIES (base64) or DVR_COOKIES_FILE env var, "
        "place cookies.txt in the project root, "
        "or set DVR_COOKIES_BROWSER=chrome for local browser extraction."
    )
    return None


def _extract_from_browser(browser: str) -> str | None:
    """
    Use yt-dlp to extract cookies from a locally installed browser and save
    them to a temp file. Only works on the local machine (not Railway).
    """
    import sys
    if platform.system() != "Windows":
        dest = "/tmp/yt_cookies_browser.txt"
    else:
        dest = str(Path(tempfile.gettempdir()) / "yt_cookies_browser.txt")

    logger.info("Cookies: attempting browser extraction from %s -> %s", browser, dest)
    try:
        result = subprocess.run(
            [
                sys.executable, "-m", "yt_dlp",
                "--cookies-from-browser", browser,
                "--cookies", dest,
                "--skip-download",
                "--quiet",
                "https://www.youtube.com/",
            ],
            capture_output=True,
            text=True,
            timeout=30,
        )
        if result.returncode == 0 and Path(dest).exists():
            if _validate(Path(dest)):
                logger.info("Cookies: browser extraction succeeded -> %s", dest)
                os.environ["DVR_COOKIES_FILE"] = dest
                return dest
            else:
                logger.warning("Cookies: browser-extracted file failed validation.")
        else:
            logger.warning(
                "Cookies: browser extraction failed (rc=%d): %s",
                result.returncode, result.stderr[:200],
            )
    except subprocess.TimeoutExpired:
        logger.warning("Cookies: browser extraction timed out.")
    except Exception as exc:
        logger.warning("Cookies: browser extraction error: %s", exc)
    return None


def _validate(path: Path) -> bool:
    """
    Validate that a cookies file is proper Netscape format that yt-dlp will accept.
    Each data row must have exactly 7 tab-separated fields with valid values.
    Must contain at least one youtube.com cookie.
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

        has_youtube = False
        for line in data_lines:
            parts = line.split("\t")
            if len(parts) != 7:
                logger.debug(
                    "Cookies validation: expected 7 fields, got %d in: %r",
                    len(parts), line[:80],
                )
                return False
            domain, include_sub, _path, secure, expiry, _name, _value = parts
            if include_sub not in ("TRUE", "FALSE"):
                logger.debug("Cookies validation: bad include_subdomains %r", include_sub)
                return False
            if secure not in ("TRUE", "FALSE"):
                logger.debug("Cookies validation: bad secure %r", secure)
                return False
            try:
                float(expiry)
            except ValueError:
                logger.debug("Cookies validation: non-numeric expiry %r", expiry)
                return False
            if "youtube.com" in domain:
                has_youtube = True

        if not has_youtube:
            logger.debug("Cookies validation: no youtube.com cookies in %s", path)
            return False

        return True

    except Exception as exc:
        logger.warning("Cookies validation error for %s: %s", path, exc)
        return False


def _write_temp(content: str) -> str:
    """Write cookie content to a temp file with Unix line endings."""
    if platform.system() != "Windows":
        path = "/tmp/yt_cookies.txt"
    else:
        path = str(Path(tempfile.gettempdir()) / "yt_cookies.txt")

    with open(path, "wb") as f:
        f.write(content.replace("\r\n", "\n").encode("utf-8"))
    return path


logger = logging.getLogger(__name__)

_resolved_path: str | None = None  # module-level cache — None means "not yet resolved"
_NO_COOKIES = "__none__"           # sentinel so we don't retry after confirmed miss


def get_cookies_path() -> str | None:
    """
    Resolve the cookies.txt path once and cache it.
    Returns the path string if a valid file was found/written, else None.
    """
    global _resolved_path

    if _resolved_path is None:
        _resolved_path = _resolve() or _NO_COOKIES

    return None if _resolved_path == _NO_COOKIES else _resolved_path


def invalidate_cache() -> None:
    """Force re-resolution on next call (useful after uploading new cookies)."""
    global _resolved_path
    _resolved_path = None


def _resolve() -> str | None:
    # ── 1. Explicit file path env var ─────────────────────────────────────────
    explicit = os.getenv("DVR_COOKIES_FILE", "").strip()
    if explicit:
        p = Path(explicit)
        if p.exists():
            if _validate(p):
                logger.info("Cookies: using DVR_COOKIES_FILE -> %s", explicit)
                return explicit
            else:
                # Bad file — delete it from disk so yt-dlp can never pick it up,
                # and clear the env var so we fall through to YOUTUBE_COOKIES.
                logger.warning(
                    "Cookies: DVR_COOKIES_FILE=%s failed validation — deleting and clearing.",
                    explicit,
                )
                try:
                    p.unlink()
                    logger.info("Cookies: deleted bad file %s", explicit)
                except Exception as exc:
                    logger.warning("Cookies: could not delete bad file %s: %s", explicit, exc)
                os.environ.pop("DVR_COOKIES_FILE", None)
        else:
            logger.warning(
                "Cookies: DVR_COOKIES_FILE=%s does not exist — clearing env var.", explicit
            )
            os.environ.pop("DVR_COOKIES_FILE", None)

    # ── 2. Base64-encoded cookie content env var ──────────────────────────────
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
                logger.warning("Cookies: YOUTUBE_COOKIES decoded but failed validation.")
        except Exception as exc:
            logger.warning("Cookies: failed to decode YOUTUBE_COOKIES: %s", exc)

    # ── 3. cookies.txt in project root ────────────────────────────────────────
    root_cookies = Path(__file__).parent / "cookies.txt"
    if root_cookies.exists():
        if _validate(root_cookies):
            logger.info("Cookies: using project root cookies.txt -> %s", root_cookies)
            os.environ["DVR_COOKIES_FILE"] = str(root_cookies)
            return str(root_cookies)
        else:
            logger.warning("Cookies: project root cookies.txt failed validation — ignoring.")

    # ── 4. No cookies available ───────────────────────────────────────────────
    logger.warning(
        "Cookies: none found. YouTube downloads may fail due to bot detection. "
        "Set YOUTUBE_COOKIES (base64) or DVR_COOKIES_FILE env var, "
        "or place cookies.txt in the project root."
    )
    return None


def _validate(path: Path) -> bool:
    """
    Validate that a cookies file is proper Netscape format that yt-dlp will accept.
    Each data row must have exactly 7 tab-separated fields with valid values.
    Must contain at least one youtube.com cookie.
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

        has_youtube = False
        for line in data_lines:
            parts = line.split("\t")
            if len(parts) != 7:
                logger.debug(
                    "Cookies validation: expected 7 fields, got %d in: %r",
                    len(parts), line[:80],
                )
                return False
            domain, include_sub, _path, secure, expiry, _name, _value = parts
            if include_sub not in ("TRUE", "FALSE"):
                logger.debug("Cookies validation: bad include_subdomains %r", include_sub)
                return False
            if secure not in ("TRUE", "FALSE"):
                logger.debug("Cookies validation: bad secure %r", secure)
                return False
            try:
                float(expiry)
            except ValueError:
                logger.debug("Cookies validation: non-numeric expiry %r", expiry)
                return False
            if "youtube.com" in domain:
                has_youtube = True

        if not has_youtube:
            logger.debug("Cookies validation: no youtube.com cookies in %s", path)
            return False

        return True

    except Exception as exc:
        logger.warning("Cookies validation error for %s: %s", path, exc)
        return False


def _write_temp(content: str) -> str:
    """Write cookie content to a temp file with Unix line endings."""
    if platform.system() != "Windows":
        path = "/tmp/yt_cookies.txt"
    else:
        path = str(Path(tempfile.gettempdir()) / "yt_cookies.txt")

    with open(path, "wb") as f:
        f.write(content.replace("\r\n", "\n").encode("utf-8"))
    return path
