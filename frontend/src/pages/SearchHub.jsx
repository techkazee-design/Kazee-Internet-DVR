import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtDuration(s) {
  if (!s) return null;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
  return h > 0
    ? `${h}:${String(m).padStart(2,"0")}:${String(sec).padStart(2,"0")}`
    : `${m}:${String(sec).padStart(2,"0")}`;
}
function fmtViews(n) {
  if (!n) return null;
  if (n >= 1e9) return (n/1e9).toFixed(1)+"B views";
  if (n >= 1e6) return (n/1e6).toFixed(1)+"M views";
  if (n >= 1e3) return (n/1e3).toFixed(0)+"K views";
  return n+" views";
}

/** Resolve an 11-char YouTube id for embeds (watch URL, shorts, music.youtube.com, youtu.be). */
function getYoutubeVideoId(item) {
  const id = item?.id;
  const sid = id != null && id !== "" ? String(id).trim() : "";
  if (sid && /^[\w-]{11}$/.test(sid)) return sid;
  const url = item?.url || "";
  try {
    const u = new URL(url);
    if (u.hostname === "youtu.be" || u.hostname.endsWith(".youtu.be")) {
      const p = u.pathname.replace(/^\//, "").split("/")[0];
      if (p && /^[\w-]{11}$/.test(p)) return p;
    }
    if (u.hostname.includes("youtube.com") || u.hostname.includes("youtube-nocookie.com")) {
      const v = u.searchParams.get("v");
      if (v && /^[\w-]{11}$/.test(v)) return v;
      const m = u.pathname.match(/^\/(shorts|embed|live)\/([\w-]{11})/);
      if (m && m[2]) return m[2];
    }
  } catch (_) { /* invalid URL */ }
  return null;
}

// ── Source tabs ───────────────────────────────────────────────────────────────
const SOURCES = [
  { id: "youtube",    label: "YouTube",        icon: "▶", color: "#ff0000" },
  { id: "music",      label: "YouTube Music",  icon: "🎵", color: "#ff6d00" },
  { id: "soundcloud", label: "SoundCloud",     icon: "☁", color: "#ff5500" },
];

const QUALITY_OPTIONS = [
  { value: "best",       label: "Best quality" },
  { value: "1080",       label: "1080p Full HD" },
  { value: "720",        label: "720p HD" },
  { value: "480",        label: "480p" },
  { value: "360",        label: "360p" },
  { value: "audio_only", label: "Audio only (MP3)" },
];

// ── In-browser preview (official embeds; no server download required) ───────
function PlayModal({ item, onClose }) {
  const ytId = item.source === "soundcloud" ? null : getYoutubeVideoId(item);
  const scUrl = item.source === "soundcloud" && item.url ? item.url : null;

  return (
    <div
      className="modal-backdrop"
      style={{
        position: "fixed", inset: 0, zIndex: 1000,
        background: "rgba(0,0,0,0.75)", backdropFilter: "blur(8px)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "1rem",
      }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="modal-content"
        style={{
          background: "#111122", border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: 18, width: "100%", maxWidth: ytId ? 960 : 520,
          overflow: "hidden", boxShadow: "0 24px 80px rgba(0,0,0,0.6)",
        }}
      >
        <div style={{ padding: "1rem 1.25rem", borderBottom: "1px solid rgba(255,255,255,0.08)", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem" }}>
          <div style={{ minWidth: 0 }}>
            <h3 style={{ fontWeight: 700, fontSize: "1rem", lineHeight: 1.35, margin: 0 }}>{item.title}</h3>
            {item.uploader && <div style={{ fontSize: ".8rem", color: "var(--text-muted)", marginTop: ".35rem" }}>{item.uploader}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              flexShrink: 0, width: 36, height: 36, borderRadius: 10,
              border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.06)",
              color: "var(--text-muted)", fontSize: "1.1rem", cursor: "pointer", lineHeight: 1,
            }}
          >×</button>
        </div>

        {ytId && (
          <div style={{ position: "relative", width: "100%", aspectRatio: "16/9", background: "#000" }}>
            <iframe
              title={item.title}
              src={`https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, display: "block" }}
            />
          </div>
        )}

        {!ytId && scUrl && (
          <div style={{ padding: "1rem", background: "#0a0a14" }}>
            <iframe
              title={item.title}
              width="100%"
              height={300}
              allow="autoplay"
              src={`https://w.soundcloud.com/player/?url=${encodeURIComponent(scUrl)}&color=%237c3aed&auto_play=true&hide_related=false&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=true`}
              style={{ display: "block", border: "none", borderRadius: 12 }}
            />
          </div>
        )}

        {!ytId && !scUrl && (
          <div style={{ padding: "2rem 1.5rem", textAlign: "center", color: "var(--text-muted)", fontSize: ".9rem" }}>
            Preview is not available for this result. You can still download it if the source supports saving.
          </div>
        )}
      </div>
    </div>
  );
}

// ── Download modal ────────────────────────────────────────────────────────────
function DownloadModal({ item, onClose, onDownload }) {
  const [quality, setQuality] = useState(
    item.source === "music" || item.source === "soundcloud" ? "audio_only" : "best"
  );
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress]       = useState(null);
  const [done, setDone]               = useState(false);
  const [recordingId, setRecordingId] = useState(null);
  const [error, setError]             = useState(null);
  const navigate = useNavigate();

  async function start() {
    setDownloading(true);
    setError(null);
    setProgress({ stage: "downloading", percent: 0, speed: "", eta: "" });

    try {
      const startRes = await fetch("/api/download/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: item.url, quality, audio_bitrate: "best" }),
      });

      const ct = startRes.headers.get("content-type") || "";
      if (!startRes.ok) {
        const err = ct.includes("json") ? await startRes.json() : { detail: `Server error ${startRes.status}` };
        throw new Error(err.detail || "Failed to start download");
      }

      const startData = await startRes.json();
      if (!startData.job_id) throw new Error("No job ID returned from server");
      const { job_id } = startData;

      // Poll every second until done
      const doneData = await new Promise((resolve, reject) => {
        let attempts = 0;
        const MAX = 360;

        const poll = async () => {
          try {
            const res = await fetch(`/api/download/poll/${job_id}`);
            if (!res.ok) { reject(new Error(`Poll error ${res.status}`)); return; }
            const d = await res.json();
            setProgress(d);
            if (d.stage === "done")  { resolve(d); return; }
            if (d.stage === "error") { reject(new Error(d.error || "Download failed")); return; }
            if (d.stage === "unknown") { reject(new Error("Job not found on server")); return; }
            attempts++;
            if (attempts >= MAX) { reject(new Error("Download timed out after 6 minutes")); return; }
            setTimeout(poll, 1000);
          } catch (e) { reject(e); }
        };
        poll();
      });

      setDone(true);
      setRecordingId(doneData.recording_id);
      if (onDownload) onDownload(doneData.recording_id);
    } catch (err) {
      setError(err.message);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      style={{
        position: "fixed", inset: 0, zIndex: 1000,
        background: "rgba(0,0,0,0.75)", backdropFilter: "blur(8px)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "1rem",
      }} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        className="modal-content"
        style={{
          background: "#111122", border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: 18, width: "100%", maxWidth: 480,
          overflow: "hidden", boxShadow: "0 24px 80px rgba(0,0,0,0.6)",
        }}>
        {/* Thumbnail header */}
        {item.thumbnail && (
          <div style={{ position: "relative", aspectRatio: "16/9" }}>
            <img src={item.thumbnail} alt={item.title} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, #111122 0%, transparent 60%)" }} />
          </div>
        )}

        <div style={{ padding: "1.5rem" }}>
          <h3 style={{ fontWeight: 700, fontSize: "1rem", lineHeight: 1.4, marginBottom: ".4rem" }}>{item.title}</h3>
          {item.uploader && <div style={{ fontSize: ".8rem", color: "var(--text-muted)", marginBottom: "1.2rem" }}>by {item.uploader}</div>}

          {!downloading && !done && (
            <>
              <label style={{ display: "block", fontSize: ".8rem", color: "var(--text-muted)", marginBottom: ".4rem" }}>Quality</label>
              <select
                value={quality}
                onChange={e => setQuality(e.target.value)}
                style={{
                  width: "100%", background: "#0d0d1a", border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: 8, padding: ".6rem .9rem", color: "var(--text)", fontSize: ".9rem",
                  marginBottom: "1.2rem", outline: "none",
                }}
              >
                {QUALITY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>

              <div style={{ display: "flex", gap: ".8rem" }}>
                <button
                  className="btn-primary"
                  onClick={start}
                  style={{ flex: 1 }}
                >⬇ Download</button>
                <button
                  onClick={onClose}
                  style={{ flex: 1, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, color: "var(--text-muted)", fontWeight: 600, fontSize: ".9rem" }}
                >Cancel</button>
              </div>
            </>
          )}

          {downloading && progress && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: ".82rem", marginBottom: ".5rem" }}>
                <span style={{ fontWeight: 600 }}>
                  {progress.stage === "downloading" ? "⬇ Downloading…" :
                   progress.stage === "processing"  ? "⚙ Converting…"  : "⏳ Starting…"}
                </span>
                <span style={{ color: "var(--text-muted)" }}>{progress.speed} {progress.eta && `· ETA ${progress.eta}`}</span>
              </div>
              <div style={{ background: "rgba(255,255,255,0.08)", borderRadius: 4, height: 6, overflow: "hidden" }}>
                <div
                  className="progress-fill"
                  style={{ width: `${progress.percent || 0}%` }}
                />
              </div>
              <div style={{ textAlign: "right", fontSize: ".75rem", color: "var(--text-muted)", marginTop: ".3rem" }}>
                {progress.percent > 0 ? `${progress.percent}%` : "Starting…"}
              </div>
            </div>
          )}

          {error && (
            <div style={{ background: "#2a0a0a", border: "1px solid #7a1a1a", borderRadius: 8, padding: ".8rem 1rem", color: "#ff6b6b", fontSize: ".85rem" }}>
              ❌ {error}
            </div>
          )}

          {done && (
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: "2.5rem", marginBottom: ".5rem" }}>✅</div>
              <div style={{ fontWeight: 700, marginBottom: "1rem" }}>Download complete!</div>
              <div style={{ display: "flex", gap: ".8rem", flexDirection: "column" }}>
                {recordingId && (
                  <a
                    href={`/api/recordings/${recordingId}/file`}
                    download
                    style={{
                      display: "block", textAlign: "center",
                      background: "linear-gradient(135deg, #7c3aed, #db2777)",
                      color: "#fff", borderRadius: 10, padding: ".7rem",
                      fontWeight: 700, fontSize: ".9rem", textDecoration: "none",
                    }}
                  >⬇ Save to PC</a>
                )}
                <div style={{ display: "flex", gap: ".8rem" }}>
                  <button className="btn-primary" style={{ flex: 1 }} onClick={() => navigate("/library")}>View in Library</button>
                  <button onClick={onClose} style={{ flex: 1, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, color: "var(--text-muted)", fontWeight: 600, fontSize: ".9rem" }}>
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Result card ───────────────────────────────────────────────────────────────
function ResultCard({ item, onPlay, onDownload }) {
  const dur = fmtDuration(item.duration);
  const views = fmtViews(item.view_count);

  return (
    <div
      className="result-card"
      style={{
        background: "var(--surface)", border: "1px solid var(--border)",
        borderRadius: 14, overflow: "hidden",
        display: "flex", flexDirection: "column",
      }}
    >
      {/* Thumbnail — click to watch in-app */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onPlay(item)}
        onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPlay(item); } }}
        style={{ position: "relative", aspectRatio: "16/9", background: "#0d0d1a", overflow: "hidden", cursor: "pointer" }}
      >
        {item.thumbnail ? (
          <img src={item.thumbnail} alt={item.title} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        ) : (
          <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "2rem", color: "var(--text-muted)" }}>
            {item.source === "soundcloud" ? "☁" : item.source === "music" ? "🎵" : "▶"}
          </div>
        )}
        {dur && (
          <div style={{
            position: "absolute", bottom: 6, right: 6,
            background: "rgba(0,0,0,0.85)", color: "#fff",
            fontSize: ".68rem", fontWeight: 700, padding: "2px 6px", borderRadius: 4,
          }}>{dur}</div>
        )}
        <div style={{
          position: "absolute", inset: 0,
          background: "rgba(0,0,0,0.35)",
          display: "flex", alignItems: "center", justifyContent: "center",
          opacity: 0, transition: "opacity .18s",
          fontSize: "2.75rem",
        }}
          onMouseEnter={e => { e.currentTarget.style.opacity = 1; }}
          onMouseLeave={e => { e.currentTarget.style.opacity = 0; }}
        >
          <span style={{ filter: "drop-shadow(0 2px 8px rgba(0,0,0,0.6))" }} aria-hidden>▶</span>
        </div>
      </div>

      {/* Info */}
      <div style={{ padding: ".9rem", flex: 1, display: "flex", flexDirection: "column", gap: ".3rem" }}>
        <div style={{
          fontWeight: 600, fontSize: ".85rem", lineHeight: 1.35, color: "var(--text)",
          display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden",
        }}>{item.title}</div>

        {item.uploader && (
          <div style={{ fontSize: ".75rem", color: "var(--text-muted)" }}>{item.uploader}</div>
        )}

        {views && (
          <div style={{ fontSize: ".72rem", color: "var(--text-muted)" }}>{views}</div>
        )}

        <div style={{ display: "flex", gap: ".45rem", marginTop: ".6rem" }}>
          <button
            type="button"
            className="btn-primary"
            style={{ flex: 1, padding: ".45rem", fontSize: ".78rem" }}
            onClick={() => onPlay(item)}
          >▶ Watch</button>
          <button
            type="button"
            style={{
              flex: 1, padding: ".45rem", fontSize: ".78rem",
              background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.14)",
              borderRadius: 10, color: "var(--text)", fontWeight: 600, cursor: "pointer",
            }}
            onClick={() => onDownload(item)}
          >⬇ Save</button>
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function SearchHub() {
  const [query, setQuery]       = useState("");
  const [source, setSource]     = useState("youtube");
  const [results, setResults]   = useState([]);
  const [loading, setLoading]   = useState(false);
  const [searched, setSearched] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [playItem, setPlayItem] = useState(null);
  const inputRef = useRef();

  function openPlay(item) {
    setSelected(null);
    setPlayItem(item);
  }

  function openDownload(item) {
    setPlayItem(null);
    setSelected(item);
  }

  async function doSearch(e, overrideQuery) {
    e?.preventDefault();
    const q = overrideQuery || query;
    if (!q.trim()) return;
    setQuery(q);
    setLoading(true);
    setResults([]);
    setSearched(true);
    setSearchError(null);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q.trim())}&source=${source}&count=12`);
      if (!res.ok) {
        const err = await res.json();
        setSearchError(err.detail || "Search failed");
      } else {
        setResults(await res.json());
      }
    } catch (_) {
      setSearchError("Connection error — please try again");
    }
    setLoading(false);
  }

  const SUGGESTIONS = [
    "Diljit Dosanjh latest songs",
    "Top Bollywood hits 2024",
    "Lo-fi study music",
    "Hollywood trailers 2024",
    "Arijit Singh best songs",
    "English pop hits",
  ];

  return (
    <div className="fade-up">

      {/* ── Hero header ── */}
      <div style={{ textAlign: "center", padding: "2rem 0 2.5rem" }}>
        <div style={{ fontSize: "2.8rem", marginBottom: ".6rem" }}>🌐</div>
        <h1 style={{ fontSize: "2.2rem", fontWeight: 900, letterSpacing: "-.04em", marginBottom: ".5rem" }}>
          <span className="grad-text">Kazee</span> Search Hub
        </h1>
        <p style={{ color: "var(--text-muted)", fontSize: "1rem", maxWidth: 480, margin: "0 auto" }}>
          Search, watch, and download videos, music & audio from YouTube, YouTube Music and SoundCloud — all in one place.
        </p>
      </div>

      {/* ── Source tabs ── */}
      <div style={{ display: "flex", justifyContent: "center", gap: ".5rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
        {SOURCES.map(s => (
          <button
            key={s.id}
            onClick={() => { setSource(s.id); if (query.trim() && searched) setTimeout(() => doSearch(null, query), 50); }}
            style={{
              padding: ".5rem 1.2rem",
              borderRadius: 30,
              border: source === s.id ? `1px solid ${s.color}66` : "1px solid var(--border)",
              background: source === s.id ? `${s.color}22` : "var(--surface)",
              color: source === s.id ? "#fff" : "var(--text-muted)",
              fontWeight: source === s.id ? 700 : 400,
              fontSize: ".88rem",
              display: "flex", alignItems: "center", gap: ".4rem",
              transition: "all .18s",
            }}
          >
            <span>{s.icon}</span> {s.label}
          </button>
        ))}
      </div>

      {/* ── Search bar ── */}
      <form onSubmit={doSearch} style={{ maxWidth: 680, margin: "0 auto 2rem", position: "relative" }}>
        <div style={{ display: "flex", gap: ".6rem" }}>
          <div style={{ flex: 1, position: "relative" }}>
            <span style={{ position: "absolute", left: "1rem", top: "50%", transform: "translateY(-50%)", fontSize: "1.1rem", color: "var(--text-muted)" }}>🔍</span>
            <input
              ref={inputRef}
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={`Search ${SOURCES.find(s=>s.id===source)?.label}…`}
              style={{
                width: "100%",
                background: "rgba(255,255,255,0.05)",
                border: "1px solid var(--border)",
                borderRadius: 14,
                padding: ".85rem 1rem .85rem 3rem",
                color: "var(--text)",
                fontSize: "1rem",
                outline: "none",
                transition: "border-color .2s, box-shadow .2s",
              }}
              onFocus={e => {
                e.target.style.borderColor = "rgba(124,58,237,0.6)";
                e.target.style.boxShadow = "0 0 0 3px rgba(124,58,237,0.15)";
              }}
              onBlur={e => {
                e.target.style.borderColor = "var(--border)";
                e.target.style.boxShadow = "";
              }}
            />
          </div>
          <button
            type="submit"
            className="btn-primary"
            disabled={loading || !query.trim()}
            style={{ padding: ".85rem 1.8rem", fontSize: ".95rem", borderRadius: 14, flexShrink: 0 }}
          >
            {loading ? "Searching…" : "Search"}
          </button>
        </div>
      </form>

      {/* ── Suggestions (before search) ── */}
      {!searched && (
        <div style={{ maxWidth: 680, margin: "0 auto 3rem" }}>
          <div style={{ fontSize: ".78rem", color: "var(--text-muted)", marginBottom: ".7rem", textAlign: "center", letterSpacing: ".06em", textTransform: "uppercase" }}>
            Try searching for
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: ".5rem", justifyContent: "center" }}>
            {SUGGESTIONS.map(s => (
              <button
                key={s}
                onClick={() => doSearch(null, s)}
                style={{
                  background: "var(--surface)", border: "1px solid var(--border)",
                  borderRadius: 20, padding: ".4rem 1rem", fontSize: ".82rem",
                  color: "var(--text-muted)", transition: "all .15s",
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = "rgba(124,58,237,0.4)"; e.currentTarget.style.color = "var(--text)"; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--text-muted)"; }}
              >{s}</button>
            ))}
          </div>
        </div>
      )}

      {/* ── Loading skeletons ── */}
      {loading && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "1rem" }} className="stagger">
          {[...Array(8)].map((_, i) => (
            <div key={i} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, overflow: "hidden" }}>
              <div className="skeleton" style={{ aspectRatio: "16/9" }} />
              <div style={{ padding: ".9rem" }}>
                <div className="skeleton" style={{ height: 12, marginBottom: ".5rem" }} />
                <div className="skeleton" style={{ height: 10, width: "60%" }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Search error ── */}
      {searchError && (
        <div style={{ maxWidth: 680, margin: "0 auto 2rem", background: "#2a0a0a", border: "1px solid #7a1a1a", borderRadius: 12, padding: "1rem 1.2rem", color: "#ff6b6b", fontSize: ".9rem", textAlign: "center" }}>
          ❌ {searchError}
        </div>
      )}

      {/* ── No results ── */}
      {searched && !loading && !searchError && results.length === 0 && (
        <div style={{ textAlign: "center", padding: "4rem 2rem", color: "var(--text-muted)" }}>
          <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>🔍</div>
          <div style={{ fontWeight: 700, fontSize: "1.1rem", marginBottom: ".4rem" }}>No results found</div>
          <div style={{ fontSize: ".88rem" }}>Try a different search term or source.</div>
        </div>
      )}

      {/* ── Results grid ── */}
      {results.length > 0 && (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
            <div style={{ fontSize: ".85rem", color: "var(--text-muted)" }}>
              {results.length} results for <strong style={{ color: "var(--text)" }}>"{query}"</strong>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "1rem" }} className="stagger">
            {results.map(item => (
              <ResultCard key={item.id || item.url} item={item} onPlay={openPlay} onDownload={openDownload} />
            ))}
          </div>
        </>
      )}

      {/* ── Watch in browser ── */}
      {playItem && (
        <PlayModal item={playItem} onClose={() => setPlayItem(null)} />
      )}

      {/* ── Download modal ── */}
      {selected && (
        <DownloadModal
          item={selected}
          onClose={() => setSelected(null)}
          onDownload={() => {}}
        />
      )}
    </div>
  );
}
