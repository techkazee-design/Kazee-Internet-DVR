"""
Generates a valid Netscape cookies.txt file with proper tab separators.
Run once at startup to create /tmp/cookies.txt
"""
import os
from pathlib import Path

# Each row: domain, include_subdomains, path, secure, expiry, name, value
COOKIES = [
    (".youtube.com", "TRUE",  "/", "FALSE", "1812745812", "HSID",                  "AS5q9zV8enn2vYPWb"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "1812745812", "SSID",                  "AxxDGg3BXeXtMXno6"),
    (".youtube.com", "TRUE",  "/", "FALSE", "1812745812", "APISID",                "T86U5gFVwJoGoERh/A-0PW9_BohNLiUnmJ"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "1812745812", "SAPISID",               "Of4LkgEocm8L_TZw/ALkgdSuzdznvh0u1X"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "1812745812", "__Secure-1PAPISID",     "Of4LkgEocm8L_TZw/ALkgdSuzdznvh0u1X"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "1812745812", "__Secure-3PAPISID",     "Of4LkgEocm8L_TZw/ALkgdSuzdznvh0u1X"),
    (".youtube.com", "TRUE",  "/", "FALSE", "1812745812", "SID",                   "g.a0009giDpHaBKPdUatTwsqqsdTva9OLaVPCVRP9lhe8P9RCqv2mSVxbC__Od1JswybQDCQ-xuwACgYKAdASARcSFQHGX2Miy2w6BbZxxF5gVmSVpI-3UxoVAUF8yKqVLCheHH4Ahp9w7GIKDXIA0076"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "1812745812", "__Secure-1PSID",        "g.a0009giDpHaBKPdUatTwsqqsdTva9OLaVPCVRP9lhe8P9RCqv2mSPcdmEFObf8By5UipDhYc8wACgYKAeYSARcSFQHGX2Mi02Djdnnm6zt-YLhkShpQpxoVAUF8yKoiBJGyRZpDNGQk-uxibaVT0076"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "1812745812", "__Secure-3PSID",        "g.a0009giDpHaBKPdUatTwsqqsdTva9OLaVPCVRP9lhe8P9RCqv2mSKtEs9ZE2OCa20pwYht-4bAACgYKATMSARcSFQHGX2Mi3ZV_htpWRsUY5zN2vDYNLhoVAUF8yKrWppFC4Mh11iPSmSxbJdWN0076"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "1812745907", "LOGIN_INFO",            "AFmmF2swRQIhAL_DebDd9AMfVBpkKzRCOwuLzuJlcJBVQI2IvyMLQE6vAiBRYYfRPdIjkPQDmpTwv5Yx4ahYK0FhQcWUrp2rl1djCw:QUQ3MjNmeV9FeVd2V1AtcjRpc2E1aUtnWU9FYUtzVjZrZ19NUWUxQVc3UTRIUVV1NmNxRF9VdUdJZ19qdy1TdHNoem5KZ2NMZXVnaDBZT0gzSUdBdkVnVmsyS24yRUpKVTRQYlRoZDZaWlpYUjVGX2oxUi0wZVpGZlRKSnlGbWdNTWJXUmFMODZzUUlzLU5YaWNPTVpZT1B4NXBlVFBLRDBRwww"),
    (".youtube.com", "FALSE", "/", "TRUE",  "1780779069", "OTZ",                   "8598051_33_33__33_"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "1812792699", "PREF",                  "f4=4000000&tz=Asia.Katmandu&f6=40000400&f7=100"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "1793998260", "NID",                   "531=Vg8-OBfesBZrquT7YEgAxQ8hcmp1jn5pd62zNNhOru9lRzUxgAWost9azdhFx98wgLWRXiDD8RaygN2g2eovL8AkFV4vOJHALjcPgrCoKbe-MnHHLE4BgCOXOYQ2kU2OpS-4upRr5xsU6rc6Aw0BEkoDgU2joDpTtwF7ZYzba_Qb7QIEiAG1Nc0Vt2koxle3cq9XVM1qYD6Y0kyQvSLtuVNmWEJjR6BXl8bPzFUECA"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "1809768351", "__Secure-1PSIDTS",      "sidts-CjQBhkeRd109HS9VwUORNm8njP-leBPuiMtANFitozlLZYVkSIhGTm8NEPzwMjBHT2Oe75vCEAA"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "1809768351", "__Secure-3PSIDTS",      "sidts-CjQBhkeRd109HS9VwUORNm8njP-leBPuiMtANFitozlLZYVkSIhGTm8NEPzwMjBHT2Oe75vCEAA"),
    (".youtube.com", "TRUE",  "/", "FALSE", "1809768351", "SIDCC",                 "AKEyXzVRpgqH_J17POGZJjzd3o1WmZ9saJJVNjmmyDMopEZU_o_dMHMS-_d4tXzHz2Y0jsqesA"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "1809768351", "__Secure-1PSIDCC",      "AKEyXzUEmaUaZkuLj3QwZqsHEDhHWlM3HKiVgJKNo2Rqf7WO7bKOZ_duvnL5aebybWIxXj4voaM"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "1809768351", "__Secure-3PSIDCC",      "AKEyXzVyIYXGKfrNFULNOj0VVBXs76W5VTmfozz5aum3-Ns9O3UnxGFQrDdc5l9FHzN80p_EPQ"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "1793757024", "VISITOR_INFO1_LIVE",    "cejN_bN-L0U"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "1793757024", "VISITOR_PRIVACY_METADATA", "CgJOUBIEGgAgHA%3D%3D"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "1793738995", "__Secure-ROLLOUT_TOKEN","CLGmseOBv6WEsQEQ7MKe4tumlAMYg5Os49umlAM%3D"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "1793757024", "__Secure-YNID",         "18.YT=WC1djhIkrmq4c8-Ab6T2666vexr8tDDLIgmaHi56hyCqBVbftTc-iWGFA-W4TcI2qKLBUyaXW4X45_EbkzT1EVUsR5SefY4wDgX46tLJXq-OwvFQPhstl-xPYMuojz9-lVlHdMluwMkqAFWsr-2PQOWa5SLYttZ5txoUeCieRGyKZkXv4eUycTM0Ak7N8M097H2VjuCzp06xUZ3jCqucBSnc1NDFS3lLvzPZUyVPbMhiNLP3AC_sx1nxC2qc7-ERPt64aTwjI6EojweXlpb0vZmyaCO-BpBsGQiHLAdgRAS0HxVS_R0MyPQVgMX5C6ZxNkLTmmR-c72SDdELTmxpHg"),
    (".youtube.com", "TRUE",  "/", "TRUE",  "0",          "YSC",                   "wVSF2u6ypu0"),
]


def write_cookies(path: str | None = None) -> str:
    """Write a valid Netscape cookies file and return the path."""
    import tempfile
    if path is None:
        # Use /tmp on Linux (Railway), temp dir on Windows
        import platform
        if platform.system() == "Windows":
            path = str(Path(tempfile.gettempdir()) / "yt_cookies.txt")
        else:
            path = "/tmp/cookies.txt"

    lines = ["# Netscape HTTP Cookie File", "# https://curl.haxx.se/rfc/cookie_spec.html", ""]
    for row in COOKIES:
        lines.append("\t".join(row))
    content = "\n".join(lines) + "\n"

    # Write with explicit Unix line endings — critical for yt-dlp
    with open(path, "wb") as f:
        f.write(content.encode("utf-8"))
    return path


if __name__ == "__main__":
    p = write_cookies()
    print(f"Written to {p}")
    # Verify
    with open(p) as f:
        first_data = [l for l in f if not l.startswith("#") and l.strip()][0]
    parts = first_data.strip().split("\t")
    print(f"Columns in first row: {len(parts)} (expected 7)")
    assert len(parts) == 7, "BAD: not 7 tab-separated columns"
    print("OK: cookies file is valid")
