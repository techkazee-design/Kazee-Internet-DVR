"""
AI-powered natural language → download settings interpreter.
Uses rule-based NLP (no external API needed) to parse user intent.

Examples:
  "download in 1080p with English subtitles"
  → quality=1080, subtitle_lang=en

  "just the first 5 minutes in 720p"
  → quality=720, end_time=5:00

  "audio only high quality"
  → quality=audio_only, audio_bitrate=320

  "download the highlight between 2:30 and 4:00 in best quality"
  → quality=best, start_time=2:30, end_time=4:00
"""

import re
import logging

logger = logging.getLogger(__name__)

# ── Language name → ISO code map ──────────────────────────────────────────────
LANG_MAP = {
    "english": "en", "spanish": "es", "french": "fr", "german": "de",
    "italian": "it", "portuguese": "pt", "russian": "ru", "japanese": "ja",
    "korean": "ko", "chinese": "zh", "arabic": "ar", "hindi": "hi",
    "dutch": "nl", "turkish": "tr", "polish": "pl", "swedish": "sv",
    "norwegian": "no", "danish": "da", "finnish": "fi", "greek": "el",
    "hebrew": "he", "thai": "th", "vietnamese": "vi", "indonesian": "id",
    "malay": "ms", "czech": "cs", "romanian": "ro", "hungarian": "hu",
    "ukrainian": "uk",
}

# ── Quality keyword map ───────────────────────────────────────────────────────
QUALITY_MAP = {
    "4k": "2160", "2160p": "2160", "2160": "2160",
    "1440p": "1440", "1440": "1440", "2k": "1440",
    "1080p": "1080", "1080": "1080", "full hd": "1080", "fullhd": "1080", "fhd": "1080",
    "720p": "720",  "720": "720",  "hd": "720",
    "480p": "480",  "480": "480",  "sd": "480",
    "360p": "360",  "360": "360",
    "audio only": "audio_only", "audio-only": "audio_only",
    "music only": "audio_only", "sound only": "audio_only",
    "mp3": "audio_only", "audio": "audio_only",
}

BITRATE_MAP = {
    "320": "320", "320k": "320", "320kbps": "320", "high quality audio": "320",
    "192": "192", "192k": "192", "192kbps": "192", "medium quality audio": "192",
    "128": "128", "128k": "128", "128kbps": "128", "low quality audio": "128",
}


def _parse_time_mention(text: str, keywords: list[str]) -> str | None:
    """
    Find a time value near a keyword.
    Supports: "5 minutes", "30 seconds", "2:30", "1:05:00"
    """
    # HH:MM:SS or MM:SS pattern
    ts_pattern = r'\b(\d{1,2}:\d{2}(?::\d{2})?)\b'
    # "X minutes [Y seconds]" pattern
    min_sec_pattern = r'(\d+)\s*(?:min(?:utes?)?)\s*(?:and\s*)?(?:(\d+)\s*(?:sec(?:onds?)?)?)?'
    sec_pattern = r'(\d+)\s*sec(?:onds?)?'

    for kw in keywords:
        idx = text.find(kw)
        if idx == -1:
            continue
        # Look in a window around the keyword
        window = text[max(0, idx - 30): idx + 60]

        m = re.search(ts_pattern, window)
        if m:
            return m.group(1)

        m = re.search(min_sec_pattern, window)
        if m:
            mins = int(m.group(1))
            secs = int(m.group(2)) if m.group(2) else 0
            return f"{mins}:{secs:02d}"

        m = re.search(sec_pattern, window)
        if m:
            return f"0:{int(m.group(1)):02d}"

    return None


def parse_ai_prompt(prompt: str, available_subtitles: dict | None = None) -> dict:
    """
    Parse a natural language prompt into download settings.

    Returns a dict with keys:
      quality, audio_bitrate, subtitle_lang, start_time, end_time, explanation
    """
    text = prompt.lower().strip()
    result = {
        "quality": None,
        "audio_bitrate": None,
        "subtitle_lang": None,
        "start_time": None,
        "end_time": None,
        "explanation": [],
    }

    # ── Quality ───────────────────────────────────────────────────────────────
    for keyword, value in sorted(QUALITY_MAP.items(), key=lambda x: -len(x[0])):
        if keyword in text:
            result["quality"] = value
            result["explanation"].append(f"Quality: {value}p" if value != "audio_only" else "Audio only")
            break

    # ── Audio bitrate ─────────────────────────────────────────────────────────
    for keyword, value in sorted(BITRATE_MAP.items(), key=lambda x: -len(x[0])):
        if keyword in text:
            result["audio_bitrate"] = value
            result["explanation"].append(f"Audio bitrate: {value}k")
            break

    # ── Subtitles ─────────────────────────────────────────────────────────────
    # Check for "no subtitles" / "without subtitles"
    if re.search(r'\b(no|without|skip)\s+sub', text):
        result["subtitle_lang"] = "none"
        result["explanation"].append("No subtitles")
    else:
        # Check for language name
        for lang_name, lang_code in LANG_MAP.items():
            if lang_name in text and re.search(r'\bsub(title)?s?\b|\bcaption', text):
                result["subtitle_lang"] = lang_code
                result["explanation"].append(f"Subtitles: {lang_name} ({lang_code})")
                break

        # "with subtitles" without language → pick first available
        if not result["subtitle_lang"] and re.search(r'\bwith\s+sub(title)?s?\b', text):
            if available_subtitles:
                first_lang = next(iter(available_subtitles))
                result["subtitle_lang"] = first_lang
                result["explanation"].append(f"Subtitles: {first_lang} (first available)")
            else:
                result["subtitle_lang"] = "en"
                result["explanation"].append("Subtitles: en (default)")

    # ── Duration / trimming ───────────────────────────────────────────────────
    # "first X minutes/seconds"
    m = re.search(r'\bfirst\s+(\d+)\s*(min(?:utes?)?|sec(?:onds?)?)', text)
    if m:
        val, unit = int(m.group(1)), m.group(2)
        if unit.startswith("min"):
            result["end_time"] = f"{val}:00"
        else:
            result["end_time"] = f"0:{val:02d}"
        result["explanation"].append(f"Trim: first {val} {unit}")

    # "last X minutes/seconds"
    m = re.search(r'\blast\s+(\d+)\s*(min(?:utes?)?|sec(?:onds?)?)', text)
    if m:
        val, unit = int(m.group(1)), m.group(2)
        # We can't easily compute "last N minutes" without knowing total duration
        # so we note it in explanation and leave start_time as a hint
        result["explanation"].append(
            f"Note: 'last {val} {unit}' — set start time manually if needed"
        )

    # "from X to Y" / "between X and Y"
    range_match = re.search(
        r'\b(?:from|between|starting at?|start)\s+([\d:]+)\s*(?:to|and|until|end(?:ing)? at?)\s+([\d:]+)',
        text
    )
    if range_match and not result["start_time"] and not result["end_time"]:
        result["start_time"] = range_match.group(1)
        result["end_time"] = range_match.group(2)
        result["explanation"].append(
            f"Trim: {result['start_time']} → {result['end_time']}"
        )

    # "starting at X"
    if not result["start_time"]:
        start = _parse_time_mention(text, ["starting at", "start at", "from", "begin at"])
        if start:
            result["start_time"] = start
            result["explanation"].append(f"Start: {start}")

    # "ending at X" / "stop at X" / "until X"
    if not result["end_time"]:
        end = _parse_time_mention(text, ["ending at", "end at", "stop at", "until", "up to"])
        if end:
            result["end_time"] = end
            result["explanation"].append(f"End: {end}")

    # ── Defaults ──────────────────────────────────────────────────────────────
    if not result["quality"]:
        result["quality"] = "best"
        result["explanation"].append("Quality: best available (default)")

    if not result["audio_bitrate"]:
        result["audio_bitrate"] = "best"

    result["explanation"] = " · ".join(result["explanation"]) if result["explanation"] else "Best quality, no subtitles"

    logger.info("AI parsed prompt %r → %s", prompt, result)
    return result
