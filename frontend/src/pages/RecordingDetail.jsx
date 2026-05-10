import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

const Section = ({ icon, title, children, action }) => (
  <div className="glass fade-up" style={{ padding: "1.5rem", marginBottom: "1.2rem" }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
      <div style={{ fontWeight: 700, fontSize: "1rem", display: "flex", alignItems: "center", gap: ".5rem" }}>
        <span>{icon}</span> {title}
      </div>
      {action}
    </div>
    {children}
  </div>
);

const AIBtn = ({ onClick, loading, label, loadingLabel }) => (
  <button
    className="btn-primary"
    onClick={onClick}
    disabled={loading}
    style={{ padding: ".5rem 1.1rem", fontSize: ".82rem" }}
  >
    {loading ? loadingLabel : label}
  </button>
);

export default function RecordingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [rec, setRec]           = useState(null);
  const [loading, setLoading]   = useState(true);
  const [processing, setProcessing] = useState(null);
  const [aiError, setAiError] = useState(null);

  useEffect(() => {
    fetch(`/api/recordings/${id}`)
      .then(r => r.json())
      .then(d => { setRec(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [id]);

  async function runTranscribe() {
    setProcessing("transcribe");
    setAiError(null);
    try {
      const res = await fetch(`/api/recordings/${id}/transcribe`, { method: "POST" });
      if (res.ok) {
        setRec(await res.json());
      } else {
        const err = await res.json();
        setAiError(err.detail || "Transcription failed");
      }
    } catch (e) {
      setAiError("Connection error during transcription");
    }
    setProcessing(null);
  }

  async function runTag() {
    setProcessing("tag");
    setAiError(null);
    try {
      const res = await fetch(`/api/recordings/${id}/tag`, { method: "POST" });
      if (res.ok) {
        setRec(await res.json());
      } else {
        const err = await res.json();
        setAiError(err.detail || "Tagging failed");
      }
    } catch (e) {
      setAiError("Connection error during tagging");
    }
    setProcessing(null);
  }

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "60vh", color: "var(--text-muted)" }}>
      Loading…
    </div>
  );
  if (!rec) return (
    <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-muted)" }}>Recording not found.</div>
  );

  const tags = rec.tags ? rec.tags.split(",").map(t => t.trim()).filter(Boolean) : [];
  const dur = rec.duration ? `${Math.floor(rec.duration/60)}m ${Math.floor(rec.duration%60)}s` : null;
  const size = rec.file_size
    ? rec.file_size > 1e9 ? (rec.file_size/1e9).toFixed(1)+" GB" : (rec.file_size/1e6).toFixed(1)+" MB"
    : null;

  return (
    <div className="fade-up" style={{ maxWidth: 860 }}>

      {/* Back */}
      <button
        onClick={() => navigate("/library")}
        style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, padding: ".45rem 1rem", color: "var(--text-muted)", fontSize: ".85rem", marginBottom: "1.5rem", display: "inline-flex", alignItems: "center", gap: ".4rem" }}
      >← Back to Library</button>

      {/* Hero */}
      <div className="glass" style={{ overflow: "hidden", marginBottom: "1.5rem" }}>
        <div style={{ display: "flex", gap: 0, flexWrap: "wrap" }}>
          {rec.thumbnail_url && (
            <div style={{ width: 280, flexShrink: 0 }}>
              <img src={rec.thumbnail_url} alt={rec.title} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", minHeight: 160 }} />
            </div>
          )}
          <div style={{ flex: 1, padding: "1.8rem", minWidth: 240 }}>
            <h1 style={{ fontSize: "1.35rem", fontWeight: 800, lineHeight: 1.3, marginBottom: ".8rem", letterSpacing: "-.02em" }}>
              {rec.title || rec.url}
            </h1>
            <div style={{ display: "flex", flexWrap: "wrap", gap: ".5rem", marginBottom: "1rem" }}>
              {rec.platform && (
                <span style={{ background: "rgba(124,58,237,0.2)", border: "1px solid rgba(124,58,237,0.3)", borderRadius: 6, padding: "2px 10px", fontSize: ".75rem", fontWeight: 700, color: "#a78bfa", textTransform: "uppercase" }}>
                  {rec.platform}
                </span>
              )}
              {rec.uploader && <span style={{ fontSize: ".82rem", color: "var(--text-muted)" }}>by {rec.uploader}</span>}
              {dur  && <span style={{ fontSize: ".82rem", color: "var(--text-muted)" }}>⏱ {dur}</span>}
              {size && <span style={{ fontSize: ".82rem", color: "var(--text-muted)" }}>💾 {size}</span>}
            </div>
            <div style={{ fontSize: ".78rem", color: "var(--text-muted)", marginBottom: "1.2rem" }}>
              Downloaded {new Date(rec.downloaded_at).toLocaleString()}
            </div>
            {rec.file_path && (
              <a
                href={`/api/recordings/${rec.id}/file`}
                download
                style={{
                  display: "inline-flex", alignItems: "center", gap: ".5rem",
                  background: "linear-gradient(135deg, #7c3aed, #db2777)",
                  color: "#fff", borderRadius: 10, padding: ".65rem 1.4rem",
                  fontWeight: 700, fontSize: ".88rem", textDecoration: "none",
                  boxShadow: "0 4px 20px rgba(124,58,237,0.35)",
                }}
              >⬇ Download to PC</a>
            )}
          </div>
        </div>
      </div>

      {/* Description */}
      {rec.description && (
        <Section icon="📄" title="Description">
          <p style={{ color: "var(--text-dim)", fontSize: ".88rem", lineHeight: 1.7, whiteSpace: "pre-wrap", maxHeight: 160, overflow: "auto" }}>
            {rec.description}
          </p>
        </Section>
      )}

      {/* AI error */}
      {aiError && (
        <div style={{ background: "#2a0a0a", border: "1px solid #7a1a1a", borderRadius: 10, padding: ".9rem 1.2rem", color: "#ff6b6b", fontSize: ".88rem", marginBottom: "1.2rem" }}>
          ❌ {aiError}
        </div>
      )}

      {/* Transcript */}
      <Section
        icon="🎙"
        title="Transcript"
        action={!rec.transcript && (
          <AIBtn onClick={runTranscribe} loading={processing === "transcribe"} label="Generate" loadingLabel="Transcribing…" />
        )}
      >
        {rec.transcript ? (
          <p style={{ color: "var(--text-dim)", fontSize: ".88rem", lineHeight: 1.8, whiteSpace: "pre-wrap", maxHeight: 300, overflow: "auto" }}>
            {rec.transcript}
          </p>
        ) : (
          <p style={{ color: "var(--text-muted)", fontSize: ".88rem" }}>No transcript yet. Click Generate to create one using Whisper AI.</p>
        )}
      </Section>

      {/* Summary */}
      {(rec.summary || rec.transcript) && (
        <Section
          icon="📝"
          title="AI Summary"
          action={rec.transcript && !rec.summary && (
            <AIBtn onClick={runTag} loading={processing === "tag"} label="Generate" loadingLabel="Summarising…" />
          )}
        >
          {rec.summary ? (
            <p style={{ color: "var(--text-dim)", fontSize: ".9rem", lineHeight: 1.7 }}>{rec.summary}</p>
          ) : (
            <p style={{ color: "var(--text-muted)", fontSize: ".88rem" }}>No summary yet.</p>
          )}
        </Section>
      )}

      {/* Tags */}
      {tags.length > 0 && (
        <Section icon="🏷" title="Topics & Tags">
          <div style={{ display: "flex", flexWrap: "wrap", gap: ".5rem" }}>
            {tags.map(t => (
              <span key={t} style={{
                background: "rgba(124,58,237,0.12)", border: "1px solid rgba(124,58,237,0.25)",
                borderRadius: 20, padding: "4px 14px", fontSize: ".82rem", color: "#a78bfa",
              }}>{t}</span>
            ))}
          </div>
        </Section>
      )}

      {/* File path */}
      {rec.file_path && (
        <Section icon="💾" title="Local File">
          <code style={{ fontSize: ".8rem", color: "var(--text-muted)", wordBreak: "break-all" }}>{rec.file_path}</code>
        </Section>
      )}
    </div>
  );
}
