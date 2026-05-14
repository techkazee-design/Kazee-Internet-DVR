import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { usePremiumContext } from "../App";
import { qualityRequiresPremium, bitrateRequiresPremium } from "../hooks/usePremium";
import CookieManager from "../components/CookieManager";

// ── Styles ────────────────────────────────────────────────────────────────────
const s = {
  page:    { maxWidth: 720 },
  h1:      { fontSize: "1.6rem", fontWeight: 700, marginBottom: "1.5rem" },
  card:    { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: "1.8rem", marginBottom: "1.2rem" },
  sectionTitle: { fontWeight: 700, fontSize: "1rem", marginBottom: "1rem", display: "flex", alignItems: "center", gap: ".5rem" },
  label:   { display: "block", fontSize: ".82rem", color: "var(--text-muted)", marginBottom: ".35rem" },
  input:   { width: "100%", background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 6, padding: ".6rem .9rem", color: "var(--text)", fontSize: ".9rem", outline: "none" },
  select:  { width: "100%", background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 6, padding: ".6rem .9rem", color: "var(--text)", fontSize: ".9rem", outline: "none" },
  row2:    { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" },
  row3:    { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "1rem", marginBottom: "1rem" },
  mb:      { marginBottom: "1rem" },
  btn:     { background: "var(--accent)", color: "#fff", border: "none", borderRadius: 8, padding: ".7rem 1.6rem", fontWeight: 700, fontSize: ".95rem", cursor: "pointer", width: "100%" },
  btnAI:   { background: "#0f3460", color: "#fff", border: "1px solid #1a4a80", borderRadius: 8, padding: ".7rem 1.6rem", fontWeight: 700, fontSize: ".95rem", cursor: "pointer", width: "100%" },
  btnSm:   { background: "var(--surface2)", color: "var(--text)", border: "1px solid var(--border)", borderRadius: 6, padding: ".45rem .9rem", fontSize: ".82rem", cursor: "pointer" },
  hint:    { fontSize: ".78rem", color: "var(--text-muted)", marginTop: ".3rem" },
  badge:   { background: "var(--accent2)", color: "#fff", borderRadius: 4, padding: "2px 7px", fontSize: ".72rem", fontWeight: 700 },
  aiBadge: { background: "#0f3460", color: "#7eb8f7", borderRadius: 4, padding: "2px 7px", fontSize: ".72rem", fontWeight: 700 },
  status:  { marginTop: "1rem", background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 8, padding: "1rem 1.2rem", fontSize: ".88rem" },
  error:   { marginTop: "1rem", background: "#2a0a0a", border: "1px solid #7a1a1a", borderRadius: 8, padding: "1rem 1.2rem", color: "#ff6b6b", fontSize: ".88rem" },
  success: { marginTop: "1rem", background: "#0a1a0a", border: "1px solid #2a5a2a", borderRadius: 8, padding: "1rem 1.2rem" },
  tag:     { background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 20, padding: "2px 10px", fontSize: ".75rem", color: "var(--text-muted)", display: "inline-block", margin: "2px" },
  divider: { border: "none", borderTop: "1px solid var(--border)", margin: "1.2rem 0" },
  tabRow:  { display: "flex", gap: ".5rem", marginBottom: "1.5rem" },
  tab:     { padding: ".5rem 1.2rem", borderRadius: 6, border: "1px solid var(--border)", cursor: "pointer", fontSize: ".88rem", fontWeight: 600 },
};

const QUALITY_OPTIONS = [
  { value: "best",       label: "Best available" },
  { value: "2160",       label: "4K (2160p)" },
  { value: "1440",       label: "2K (1440p)" },
  { value: "1080",       label: "1080p Full HD" },
  { value: "720",        label: "720p HD" },
  { value: "480",        label: "480p SD" },
  { value: "360",        label: "360p Low" },
  { value: "audio_only", label: "Audio only (MP3)" },
];

const BITRATE_OPTIONS = [
  { value: "best", label: "Best available" },
  { value: "320",  label: "320 kbps (High)" },
  { value: "192",  label: "192 kbps (Medium)" },
  { value: "128",  label: "128 kbps (Low)" },
];

const AI_EXAMPLES = [
  "Download in 1080p with English subtitles",
  "Audio only, high quality, first 5 minutes",
  "720p, from 2:30 to 8:00",
  "Best quality with Spanish subtitles",
  "Just the first 3 minutes in 4K",
];

export default function Download() {
  const { isPremium, openPremium } = usePremiumContext();
  const navigate = useNavigate();
  const [mode, setMode] = useState("manual"); // "manual" | "ai"

  // Cookie health
  const [cookieStatus, setCookieStatus] = useState(null);
  const [showCookieMgr, setShowCookieMgr] = useState(false);

  useEffect(() => {
    fetch("/api/cookies/status")
      .then(r => r.json())
      .then(data => {
        if (data.status === "ok") {
          setCookieStatus(data.age_hours > 48 ? "stale" : "ok");
        } else {
          setCookieStatus("missing");
        }
      })
      .catch(() => {});
  }, []);

  // URL + format info
  const [url, setUrl]           = useState("");
  const [formats, setFormats]   = useState(null);
  const [loadingFmt, setLoadingFmt] = useState(false);

  // Manual settings
  const [quality, setQuality]         = useState("best");
  const [bitrate, setBitrate]         = useState("best");
  const [subtitle, setSubtitle]       = useState("");
  const [startTime, setStartTime]     = useState("");
  const [endTime, setEndTime]         = useState("");
  const [transcribe, setTranscribe]   = useState(false);
  const [tagIt, setTagIt]             = useState(false);

  // AI settings
  const [aiPrompt, setAiPrompt]       = useState("");
  const [aiParsed, setAiParsed]       = useState(null);
  const [parsingAI, setParsingAI]     = useState(false);

  // Download state
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress]       = useState(null);
  const [result, setResult]           = useState(null);
  const [error, setError]             = useState(null);

  // ── Load formats when URL is entered ────────────────────────────────────────
  async function loadFormats() {
    if (!url.trim()) return;
    setLoadingFmt(true);
    setFormats(null);
    try {
      const res = await fetch(`/api/formats?url=${encodeURIComponent(url.trim())}`);
      if (res.ok) setFormats(await res.json());
    } catch (_) {}
    setLoadingFmt(false);
  }

  // ── AI parse ─────────────────────────────────────────────────────────────────
  async function parseWithAI() {
    if (!aiPrompt.trim()) return;
    setParsingAI(true);
    setAiParsed(null);
    try {
      const res = await fetch("/api/ai/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt, subtitles: formats?.subtitles || {} }),
      });
      if (res.ok) setAiParsed(await res.json());
    } catch (_) {}
    setParsingAI(false);
  }

  // ── Submit download ──────────────────────────────────────────────────────────
  async function handleDownload(e) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setDownloading(true);
    setProgress({ stage: "queued", percent: 0, speed: "", eta: "", title: "" });

    try {
      let body;
      if (mode === "ai" && aiPrompt.trim()) {
        // AI mode: parse first then start
        const parseRes = await fetch("/api/ai/parse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: aiPrompt, subtitles: formats?.subtitles || {} }),
        });
        if (!parseRes.ok) throw new Error("AI parsing failed");
        const parsed = await parseRes.json();
        body = {
          url: url.trim(),
          quality: parsed.quality || "best",
          audio_bitrate: parsed.audio_bitrate || "best",
          subtitle_lang: parsed.subtitle_lang || null,
          start_time: parsed.start_time || null,
          end_time: parsed.end_time || null,
          run_transcription: transcribe,
          run_tagging: tagIt,
        };
      } else {
        body = {
          url: url.trim(),
          quality,
          audio_bitrate: bitrate,
          subtitle_lang: subtitle || null,
          start_time: startTime || null,
          end_time: endTime || null,
          run_transcription: transcribe,
          run_tagging: tagIt,
        };
      }

      // Start the job
      const startRes = await fetch("/api/download/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!startRes.ok) {
        const ct = startRes.headers.get("content-type") || "";
        const err = ct.includes("json") ? await startRes.json() : { detail: `Server error ${startRes.status}` };
        throw new Error(err.detail || "Failed to start download");
      }
      const { job_id } = await startRes.json();

      // Poll progress every second (works better than SSE on Railway proxies)
      const doneData = await new Promise((resolve, reject) => {
        let attempts = 0;
        const MAX = 300; // 5 minutes max

        const poll = async () => {
          try {
            const res = await fetch(`/api/download/poll/${job_id}`);
            if (!res.ok) { reject(new Error("Poll failed")); return; }
            const d = await res.json();
            setProgress(d);
            if (d.stage === "done")  { resolve(d); return; }
            if (d.stage === "error") { reject(new Error(d.error || "Download failed")); return; }
            attempts++;
            if (attempts >= MAX) { reject(new Error("Download timed out")); return; }
            setTimeout(poll, 1000);
          } catch (e) { reject(e); }
        };
        poll();
      });

      // Fetch the completed recording using the ID from the done event
      const recId = doneData.recording_id;
      if (recId) {
        const recRes = await fetch(`/api/recordings/${recId}`);
        if (recRes.ok) {
          setResult(await recRes.json());
        }
      } else {
        // Fallback: grab the most recent recording
        const recsRes = await fetch("/api/recordings");
        if (recsRes.ok) {
          const recs = await recsRes.json();
          if (Array.isArray(recs) && recs.length > 0) setResult(recs[0]);
        }
      }

    } catch (err) {
      setError(err.message);
    } finally {
      setDownloading(false);
    }
  }

  const subtitleOptions = formats?.subtitles
    ? Object.entries(formats.subtitles)
    : [];

  return (
    <div style={s.page} className="fade-up">
      <div style={{ marginBottom: "2rem" }}>
        <h1 style={{ fontSize: "1.9rem", fontWeight: 800, letterSpacing: "-.03em", marginBottom: ".3rem" }}>
          New <span className="grad-text">Download</span>
        </h1>
        <p style={{ color: "var(--text-muted)", fontSize: ".9rem" }}>
          Paste a URL, choose your settings, and let Kazee handle the rest.
        </p>
      </div>

      {/* ── Cookie warning banner ── */}
      {(cookieStatus === "missing" || cookieStatus === "stale") && (
        <div style={{
          display: "flex", alignItems: "center", gap: ".9rem",
          background: cookieStatus === "stale"
            ? "rgba(249,115,22,0.08)" : "rgba(239,68,68,0.08)",
          border: `1px solid ${cookieStatus === "stale" ? "rgba(249,115,22,0.3)" : "rgba(239,68,68,0.3)"}`,
          borderRadius: 12, padding: ".85rem 1.1rem", marginBottom: "1.4rem",
        }}>
          <span style={{ fontSize: "1.3rem", flexShrink: 0 }}>
            {cookieStatus === "stale" ? "⚠️" : "🔒"}
          </span>
          <div style={{ flex: 1 }}>
            <div style={{
              fontWeight: 700, fontSize: ".85rem",
              color: cookieStatus === "stale" ? "#fb923c" : "#f87171",
              marginBottom: ".2rem",
            }}>
              {cookieStatus === "stale"
                ? "YouTube cookies are stale — downloads may fail"
                : "No YouTube cookies — downloads will likely be blocked"}
            </div>
            <div style={{ fontSize: ".78rem", color: "var(--text-muted)" }}>
              {cookieStatus === "stale"
                ? "Re-export cookies from your browser and upload them to keep things working."
                : "Upload a cookies.txt file so Kazee can authenticate with YouTube automatically."}
            </div>
          </div>
          <button
            onClick={() => setShowCookieMgr(true)}
            style={{
              flexShrink: 0, background: cookieStatus === "stale"
                ? "rgba(249,115,22,0.15)" : "rgba(239,68,68,0.15)",
              border: `1px solid ${cookieStatus === "stale" ? "rgba(249,115,22,0.4)" : "rgba(239,68,68,0.4)"}`,
              borderRadius: 8, padding: ".4rem .9rem",
              color: cookieStatus === "stale" ? "#fb923c" : "#f87171",
              fontSize: ".78rem", fontWeight: 700, cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            Fix Now →
          </button>
        </div>
      )}

      {/* ── Mode tabs ── */}
      <div style={s.tabRow}>
        <button
          style={{ ...s.tab, background: mode === "manual" ? "var(--accent)" : "var(--surface)", color: mode === "manual" ? "#fff" : "var(--text-muted)", borderColor: mode === "manual" ? "var(--accent)" : "var(--border)" }}
          onClick={() => setMode("manual")}
        >⚙ Manual</button>
        <button
          style={{ ...s.tab, background: mode === "ai" ? "#0f3460" : "var(--surface)", color: mode === "ai" ? "#7eb8f7" : "var(--text-muted)", borderColor: mode === "ai" ? "#1a4a80" : "var(--border)" }}
          onClick={() => setMode("ai")}
        >🤖 Kazee AI</button>
      </div>

      <form onSubmit={handleDownload}>

        {/* ── URL input ── */}
        <div style={s.card}>
          <div style={s.sectionTitle}>🔗 Video URL</div>
          <div style={{ display: "flex", gap: ".6rem" }}>
            <input
              style={{ ...s.input, flex: 1 }}
              type="url"
              placeholder="https://www.youtube.com/watch?v=…"
              value={url}
              onChange={e => { setUrl(e.target.value); setFormats(null); }}
              required
              disabled={downloading}
            />
            <button type="button" style={s.btnSm} onClick={loadFormats} disabled={loadingFmt || !url.trim()}>
              {loadingFmt ? "Loading…" : "Load Info"}
            </button>
          </div>
          <p style={s.hint}>Supports YouTube, Twitch, Vimeo, and 1000+ sites. Click "Load Info" to see available qualities.</p>

          {/* Video info preview */}
          {formats && (
            <div style={{ marginTop: "1rem", display: "flex", gap: "1rem", alignItems: "flex-start" }}>
              {formats.thumbnail && (
                <img src={formats.thumbnail} alt="" style={{ width: 120, borderRadius: 6, flexShrink: 0 }} />
              )}
              <div>
                <div style={{ fontWeight: 600, marginBottom: ".3rem" }}>{formats.title}</div>
                <div style={{ fontSize: ".82rem", color: "var(--text-muted)", marginBottom: ".4rem" }}>
                  {formats.uploader && <span>{formats.uploader} · </span>}
                  {formats.duration && <span>{Math.floor(formats.duration / 60)}m {Math.floor(formats.duration % 60)}s</span>}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: ".3rem" }}>
                  {formats.resolutions.map(r => <span key={r} style={s.tag}>{r}p</span>)}
                  {!formats.has_ffmpeg && <span style={{ ...s.tag, color: "#ff9800" }}>⚠ No ffmpeg</span>}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Manual mode ── */}
        {mode === "manual" && (
          <div style={s.card}>
            <div style={s.sectionTitle}>⚙ Download Settings</div>

            <div style={s.row2}>
              <div>
                <label style={s.label}>🎬 Video Quality</label>
                <select style={s.select} value={quality} onChange={e => {
                  const v = e.target.value;
                  if (qualityRequiresPremium(v) && !isPremium) { openPremium(); return; }
                  setQuality(v);
                }} disabled={downloading}>
                  {QUALITY_OPTIONS.map(o => (
                    <option key={o.value} value={o.value}>
                      {qualityRequiresPremium(o.value) && !isPremium ? `👑 ${o.label}` : o.label}
                    </option>
                  ))}
                  {(Array.isArray(formats?.resolutions) ? formats.resolutions : []).map(r => (
                    <option key={`r${r}`} value={String(r)}>
                      {qualityRequiresPremium(String(r)) && !isPremium ? `👑 ${r}p (available)` : `${r}p (available)`}
                    </option>
                  ))}
                </select>
                {qualityRequiresPremium(quality) && !isPremium && (
                  <p style={{ ...s.hint, color: "#a78bfa", marginTop: ".3rem" }}>
                    👑 <button onClick={openPremium} style={{ background: "none", border: "none", color: "#a78bfa", cursor: "pointer", textDecoration: "underline", fontSize: ".78rem" }}>Upgrade to Premium</button> to unlock {quality}p
                  </p>
                )}
              </div>
              <div>
                <label style={s.label}>🔊 Audio Bitrate</label>
                <select style={s.select} value={bitrate} onChange={e => {
                  const v = e.target.value;
                  if (bitrateRequiresPremium(v) && !isPremium) { openPremium(); return; }
                  setBitrate(v);
                }} disabled={downloading}>
                  {BITRATE_OPTIONS.map(o => (
                    <option key={o.value} value={o.value}>
                      {bitrateRequiresPremium(o.value) && !isPremium ? `👑 ${o.label}` : o.label}
                    </option>
                  ))}
                </select>
                {bitrateRequiresPremium(bitrate) && !isPremium && (
                  <p style={{ ...s.hint, color: "#a78bfa", marginTop: ".3rem" }}>
                    👑 <button onClick={openPremium} style={{ background: "none", border: "none", color: "#a78bfa", cursor: "pointer", textDecoration: "underline", fontSize: ".78rem" }}>Upgrade to Premium</button> to unlock {bitrate}kbps
                  </p>
                )}
              </div>
            </div>

            <div style={s.mb}>
              <label style={s.label}>💬 Subtitles {!isPremium && <span className="premium-badge">👑 Premium</span>}</label>
              <select style={{ ...s.select, opacity: !isPremium ? .5 : 1 }} value={subtitle}
                onChange={e => { if (!isPremium) { openPremium(); return; } setSubtitle(e.target.value); }}
                disabled={downloading}>
                <option value="">No subtitles</option>
                {subtitleOptions.length > 0
                  ? subtitleOptions.map(([code, name]) => (
                      <option key={code} value={code}>{name} ({code})</option>
                    ))
                  : <>
                      <option value="en">English (en)</option>
                      <option value="es">Spanish (es)</option>
                      <option value="fr">French (fr)</option>
                      <option value="de">German (de)</option>
                      <option value="ja">Japanese (ja)</option>
                      <option value="ko">Korean (ko)</option>
                      <option value="zh">Chinese (zh)</option>
                      <option value="ar">Arabic (ar)</option>
                      <option value="hi">Hindi (hi)</option>
                      <option value="pt">Portuguese (pt)</option>
                    </>
                }
              </select>
              {!formats?.has_ffmpeg && subtitle && (
                <p style={{ ...s.hint, color: "#ff9800" }}>⚠ ffmpeg not found — subtitles will be saved as a separate file, not embedded.</p>
              )}
            </div>

            <hr style={s.divider} />

            <div style={s.sectionTitle}>✂ Duration Trim <span style={{ ...s.badge, fontWeight: 400, fontSize: ".7rem" }}>optional</span></div>
            <div style={s.row2}>
              <div>
                <label style={s.label}>Start time</label>
                <input style={s.input} type="text" placeholder="e.g. 1:30 or 0:00" value={startTime} onChange={e => setStartTime(e.target.value)} disabled={downloading} />
              </div>
              <div>
                <label style={s.label}>End time</label>
                <input style={s.input} type="text" placeholder="e.g. 5:00 or 10:30" value={endTime} onChange={e => setEndTime(e.target.value)} disabled={downloading} />
              </div>
            </div>
            {(!formats?.has_ffmpeg) && (startTime || endTime) && (
              <p style={{ ...s.hint, color: "#ff9800" }}>⚠ Duration trimming requires ffmpeg. Install it to enable this feature.</p>
            )}
          </div>
        )}

        {/* ── AI mode ── */}
        {mode === "ai" && (
          <div style={s.card}>
            <div style={s.sectionTitle}>🤖 Kazee AI <span style={s.aiBadge}>Smart</span></div>
            <p style={{ ...s.hint, marginBottom: "1rem", fontSize: ".85rem", color: "var(--text-muted)" }}>
              Describe what you want in plain English. The AI will pick the right quality, subtitles, and trim settings for you.
            </p>

            <div style={s.mb}>
              <label style={s.label}>What do you want?</label>
              <textarea
                style={{ ...s.input, minHeight: 80, resize: "vertical", fontFamily: "inherit" }}
                placeholder='e.g. "Download in 1080p with English subtitles, just the first 10 minutes"'
                value={aiPrompt}
                onChange={e => setAiPrompt(e.target.value)}
                disabled={downloading}
              />
            </div>

            {/* Example prompts */}
            <div style={{ marginBottom: "1rem" }}>
              <div style={{ ...s.label, marginBottom: ".5rem" }}>Try an example:</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: ".4rem" }}>
                {AI_EXAMPLES.map(ex => (
                  <button key={ex} type="button" style={s.btnSm} onClick={() => setAiPrompt(ex)}>
                    {ex}
                  </button>
                ))}
              </div>
            </div>

            {/* Parse preview */}
            <button type="button" style={{ ...s.btnSm, marginBottom: "1rem" }} onClick={parseWithAI} disabled={parsingAI || !aiPrompt.trim()}>
              {parsingAI ? "Parsing…" : "🔍 Preview AI settings"}
            </button>

            {aiParsed && (
              <div style={{ background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 8, padding: "1rem", marginBottom: "1rem" }}>
                <div style={{ fontWeight: 700, marginBottom: ".6rem", color: "#7eb8f7" }}>🤖 AI will use these settings:</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: ".4rem .8rem", fontSize: ".85rem" }}>
                  <span style={{ color: "var(--text-muted)" }}>Quality</span>
                  <span>{aiParsed.quality === "audio_only" ? "Audio only" : aiParsed.quality === "best" ? "Best available" : `${aiParsed.quality}p`}</span>
                  <span style={{ color: "var(--text-muted)" }}>Audio bitrate</span>
                  <span>{aiParsed.audio_bitrate === "best" ? "Best available" : `${aiParsed.audio_bitrate}k`}</span>
                  <span style={{ color: "var(--text-muted)" }}>Subtitles</span>
                  <span>{aiParsed.subtitle_lang || "None"}</span>
                  <span style={{ color: "var(--text-muted)" }}>Start time</span>
                  <span>{aiParsed.start_time || "—"}</span>
                  <span style={{ color: "var(--text-muted)" }}>End time</span>
                  <span>{aiParsed.end_time || "—"}</span>
                </div>
                <div style={{ marginTop: ".6rem", fontSize: ".8rem", color: "#7eb8f7" }}>💡 {aiParsed.explanation}</div>
              </div>
            )}
          </div>
        )}

        {/* ── Submit ── */}
        <button type="submit" className="btn-primary" style={{ width: "100%", fontSize: "1rem", padding: ".8rem", opacity: (downloading || !url.trim()) ? .4 : 1, cursor: (downloading || !url.trim()) ? "not-allowed" : "pointer" }} disabled={downloading || !url.trim()}>
          {downloading ? "⏳ Downloading…" : mode === "ai" ? "🤖 Download with AI" : "⬇ Download"}
        </button>
      </form>

      {/* ── Progress bar ── */}
      {downloading && progress && (
        <div style={{ ...s.status, marginTop: "1.2rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: ".5rem", fontSize: ".85rem" }}>
            <span style={{ fontWeight: 700 }}>
              {progress.stage === "queued"      && "⏳ Queued…"}
              {progress.stage === "downloading" && `⬇ Downloading${progress.title ? ` — ${progress.title}` : ""}…`}
              {progress.stage === "processing"  && "⚙ Processing / Converting…"}
              {progress.stage === "transcribing"&& "🎙 Transcribing…"}
              {progress.stage === "tagging"     && "🏷 Generating summary & tags…"}
            </span>
            <span style={{ color: "var(--text-muted)" }}>
              {progress.speed && <span>{progress.speed} </span>}
              {progress.eta   && <span>ETA {progress.eta}</span>}
            </span>
          </div>

          {/* Progress bar */}
          <div style={{ background: "var(--border)", borderRadius: 4, height: 8, overflow: "hidden" }}>
            <div
              className="progress-fill"
              style={{ width: `${progress.percent || 0}%` }}
            />
          </div>
          <div style={{ textAlign: "right", fontSize: ".78rem", color: "var(--text-muted)", marginTop: ".3rem" }}>
            {progress.percent > 0 ? `${progress.percent}%` : "Starting…"}
          </div>
        </div>
      )}

      {/* ── Error ── */}
      {error && <div style={s.error}>❌ {error}</div>}

      {/* ── Success ── */}
      {result && (
        <div style={s.success}>
          <div style={{ fontWeight: 700, color: "#4caf50", marginBottom: ".5rem" }}>✅ {result.title || result.url}</div>
          <div style={{ fontSize: ".85rem", color: "var(--text-muted)", display: "flex", gap: "1rem", flexWrap: "wrap", marginBottom: ".8rem" }}>
            {result.platform && <span>Platform: {result.platform}</span>}
            {result.duration && <span>Duration: {Math.round(result.duration)}s</span>}
            {result.file_size && <span>Size: {(result.file_size / 1e6).toFixed(1)} MB</span>}
            {result.transcript && <span style={{ color: "#4caf50" }}>✓ Transcribed</span>}
            {result.tags && <span style={{ color: "#4caf50" }}>✓ Tagged</span>}
          </div>
          <div style={{ display: "flex", gap: ".8rem" }}>
            <button style={{ ...s.btn, flex: 1, background: "var(--accent2)" }} onClick={() => navigate(`/recordings/${result.id}`)}>
              View Recording →
            </button>
            {result.file_path && (
              <a
                href={`/api/recordings/${result.id}/file`}
                download
                style={{ ...s.btn, flex: 1, textAlign: "center", textDecoration: "none", background: "var(--accent)" }}
              >
                ⬇ Download to PC
              </a>
            )}
          </div>
        </div>
      )}

      {/* ── Cookie Manager modal ── */}
      {showCookieMgr && (
        <CookieManager
          onClose={() => {
            setShowCookieMgr(false);
            // Re-check cookie status after closing
            fetch("/api/cookies/status")
              .then(r => r.json())
              .then(data => {
                if (data.status === "ok") {
                  setCookieStatus(data.age_hours > 48 ? "stale" : "ok");
                } else {
                  setCookieStatus("missing");
                }
              })
              .catch(() => {});
          }}
        />
      )}
    </div>
  );
}
