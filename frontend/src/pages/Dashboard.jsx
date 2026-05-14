import { useEffect, useState } from "react";
import RecordingCard from "../components/RecordingCard";
import { useNavigate } from "react-router-dom";

export default function Dashboard() {
  const [recordings, setRecordings] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    fetch("/api/recordings")
      .then(r => r.json())
      .then(d => { setRecordings(Array.isArray(d) ? d : []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const filtered = recordings.filter(r => {
    const q = search.toLowerCase();
    return !q ||
      (r.title    || "").toLowerCase().includes(q) ||
      (r.uploader || "").toLowerCase().includes(q) ||
      (r.platform || "").toLowerCase().includes(q) ||
      (r.tags     || "").toLowerCase().includes(q);
  });

  const withTranscript = recordings.filter(r => r.transcript).length;
  const totalSize = recordings.reduce((a, r) => a + (r.file_size || 0), 0);
  const fmtSize = totalSize > 1e9
    ? (totalSize / 1e9).toFixed(1) + " GB"
    : (totalSize / 1e6).toFixed(0) + " MB";

  const STATS = [
    { label: "Recordings", value: recordings.length, icon: "▦", color: "#7c3aed", bg: "rgba(124,58,237,0.12)", border: "rgba(124,58,237,0.25)" },
    { label: "Transcribed", value: withTranscript,   icon: "◉", color: "#db2777", bg: "rgba(219,39,119,0.12)", border: "rgba(219,39,119,0.25)" },
    { label: "Storage",     value: fmtSize,           icon: "◈", color: "#f97316", bg: "rgba(249,115,22,0.12)",  border: "rgba(249,115,22,0.25)"  },
  ];

  return (
    <div>
      {/* ── Page header ── */}
      <div className="fade-up" style={{ marginBottom: "2rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem" }}>
          <div>
            <div style={{ fontSize: ".72rem", color: "var(--text-muted)", letterSpacing: ".14em", textTransform: "uppercase", fontWeight: 600, marginBottom: ".4rem" }}>
              Your Collection
            </div>
            <h1 style={{ fontSize: "2rem", fontWeight: 900, letterSpacing: "-.04em", lineHeight: 1.1 }}>
              My <span className="grad-text">Library</span>
            </h1>
            <p style={{ color: "var(--text-muted)", fontSize: ".88rem", marginTop: ".4rem" }}>
              {recordings.length} recording{recordings.length !== 1 ? "s" : ""} saved
            </p>
          </div>
          <button className="btn-primary fade-up-1" onClick={() => navigate("/download")}
            style={{ display: "flex", alignItems: "center", gap: ".5rem", padding: ".7rem 1.4rem" }}>
            <span style={{ fontSize: "1.1rem" }}>↓</span> New Download
          </button>
        </div>
      </div>

      {/* ── Stats ── */}
      {recordings.length > 0 && (
        <div className="stagger" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "1rem", marginBottom: "2rem" }}>
          {STATS.map(s => (
            <div key={s.label} className="stat-card" style={{ "--stat-color": s.bg }}>
              <div style={{
                width: 46, height: 46, borderRadius: 13, flexShrink: 0,
                background: s.bg, border: `1px solid ${s.border}`,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: "1.3rem", color: s.color,
              }}>{s.icon}</div>
              <div>
                <div style={{ fontSize: "1.6rem", fontWeight: 900, lineHeight: 1, color: s.color }}>{s.value}</div>
                <div style={{ fontSize: ".72rem", color: "var(--text-muted)", marginTop: ".2rem", fontWeight: 500 }}>{s.label}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Search ── */}
      {recordings.length > 0 && (
        <div className="fade-up-2" style={{ position: "relative", marginBottom: "1.8rem" }}>
          <span style={{
            position: "absolute", left: "1rem", top: "50%", transform: "translateY(-50%)",
            color: "var(--text-muted)", fontSize: "1rem", pointerEvents: "none",
          }}>◎</span>
          <input
            className="input-field"
            style={{ paddingLeft: "2.8rem" }}
            placeholder="Search by title, uploader, platform, tags…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      )}

      {/* ── Grid ── */}
      {loading ? (
        <LoadingSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState search={search} onDownload={() => navigate("/download")} />
      ) : (
        <div className="stagger" style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
          gap: "1.2rem",
        }}>
          {filtered.map(r => <RecordingCard key={r.id} recording={r} />)}
        </div>
      )}
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="stagger" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "1.2rem" }}>
      {[1,2,3,4,5,6].map(i => (
        <div key={i} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", overflow: "hidden" }}>
          <div className="skeleton" style={{ height: 165 }} />
          <div style={{ padding: "1rem" }}>
            <div className="skeleton" style={{ height: 13, marginBottom: ".6rem", width: "80%" }} />
            <div className="skeleton" style={{ height: 10, width: "50%" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ search, onDownload }) {
  return (
    <div className="fade-up" style={{ textAlign: "center", padding: "5rem 2rem" }}>
      <div style={{
        width: 80, height: 80, borderRadius: 22, margin: "0 auto 1.5rem",
        background: "linear-gradient(135deg, rgba(124,58,237,0.15), rgba(219,39,119,0.1))",
        border: "1px solid rgba(124,58,237,0.25)",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: "2.2rem",
        animation: "glowPulse 3s ease-in-out infinite",
      }}>▦</div>
      <h2 style={{ fontSize: "1.4rem", fontWeight: 800, marginBottom: ".5rem" }}>
        {search ? "No results found" : "Your library is empty"}
      </h2>
      <p style={{ color: "var(--text-muted)", marginBottom: "1.8rem", fontSize: ".9rem", maxWidth: 360, margin: "0 auto 1.8rem" }}>
        {search ? `No recordings match "${search}"` : "Start by downloading your first video or audio from any platform."}
      </p>
      {!search && (
        <button className="btn-primary" onClick={onDownload} style={{ padding: ".75rem 2rem" }}>
          ↓ Download Something
        </button>
      )}
    </div>
  );
}
