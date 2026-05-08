# 📼 Internet DVR

A Python-based Internet DVR that downloads video/audio streams from multiple platforms, organises them locally, and uses AI to generate transcripts, summaries, and topic tags.

---

## Features

| Feature | Details |
|---|---|
| **Multi-platform download** | yt-dlp (YouTube, Twitch, Vimeo, 1000+ sites) + direct HTTP/HTTPS |
| **AI Transcription** | OpenAI Whisper (tiny → large models) |
| **AI Summarisation & Tagging** | HuggingFace BART + topic classifier |
| **Local database** | SQLite via SQLAlchemy async |
| **Web UI + REST API** | FastAPI with a minimal browser dashboard |
| **CLI mode** | Download without starting the server |

---

## Quick Start

### 1. Install dependencies

```bash
pip install -r requirements.txt
```

> **Note:** `torch` and `openai-whisper` can be large. For CPU-only installs, replace the `torch` line in `requirements.txt` with the CPU wheel from https://pytorch.org/get-started/locally/

### 2. Start the web server

```bash
python main.py
```

Open http://127.0.0.1:8000 in your browser.

### 3. CLI download

```bash
# Download only
python main.py download https://www.youtube.com/watch?v=dQw4w9WgXcQ

# Download + transcribe + tag
python main.py download https://www.youtube.com/watch?v=dQw4w9WgXcQ --ai
```

---

## Configuration

All settings live in `config.py` and can be overridden with environment variables:

| Variable | Default | Description |
|---|---|---|
| `DVR_DOWNLOAD_DIR` | `./recordings` | Where files are saved |
| `DVR_DATABASE_URL` | `sqlite+aiosqlite:///dvr.db` | SQLAlchemy async DB URL |
| `DVR_FORMAT` | `bestvideo+bestaudio/best` | yt-dlp format string |
| `DVR_WHISPER_MODEL` | `base` | Whisper model size |
| `DVR_WHISPER_LANG` | *(auto)* | Force transcription language |
| `DVR_SUMMARIZER_MODEL` | `facebook/bart-large-cnn` | HuggingFace summariser |
| `DVR_HOST` | `127.0.0.1` | API server host |
| `DVR_PORT` | `8000` | API server port |

---

## REST API

| Method | Path | Description |
|---|---|---|
| `GET` | `/` | Web dashboard |
| `POST` | `/download` | Download a URL |
| `GET` | `/recordings` | List all recordings |
| `GET` | `/recordings/{id}` | Get recording details |
| `POST` | `/recordings/{id}/transcribe` | Transcribe a recording |
| `POST` | `/recordings/{id}/tag` | Summarise & tag a recording |

### POST /download body

```json
{
  "url": "https://...",
  "run_transcription": false,
  "run_tagging": false
}
```

---

## Project Structure

```
internet-dvr/
├── main.py              # Entry point (server + CLI)
├── config.py            # All configuration
├── requirements.txt
├── downloader/
│   ├── yt_dlp_handler.py   # yt-dlp downloads
│   └── direct_handler.py   # Direct HTTP downloads
├── ai/
│   ├── transcriber.py      # Whisper transcription
│   └── tagger.py           # Summarisation & tagging
├── database/
│   ├── models.py           # SQLAlchemy ORM models
│   └── db.py               # Engine, sessions, CRUD
└── api/
    └── app.py              # FastAPI application
```

---

## Legal & Ethical Notes

- Always respect platform terms of service.
- Use for personal archiving or openly licensed content only.
- Do not redistribute copyrighted material without permission.
