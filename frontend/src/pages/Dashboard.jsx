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

  return (
    <div className="fade-up">

      {/* ── Page header ── */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "2rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "1.9rem", fontWeight: 800, letterSpacing: "-.03em", marginBottom: ".3rem" }}>
            My <span className="grad-text">Library</span>
          </h1>
          <p style={{ color: "var(--text-muted)", fontSize: ".9rem" }}>
            Your personal media vault — {recordings.length} recording{recordings.length !== 1 ? "s" : ""}
          </p>
        </div>
        <button
          className="btn-primary"
          onClick={() => navigate("/download")}
          style={{ display: "flex", alignItems: "center", gap: ".5rem" }}
        >
          <span style={{ fontSize: "1.1rem" }}>⬇</span> New Download
        </button>
      </div>

      {/* ── Stats row ── */}
      {recordings.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem", marginBottom: "2rem" }} className="stagger">
          {[
            { label: "Total Recordings", value: recordings.length, icon: "📼", color: "#7c3aed" },
            { label: "Transcribed",      value: withTranscript,    icon: "🎙", color: "#db2777" },
            { label: "Storage Used",     value: fmtSize,           icon: "💾", color: "#f97316" },
          ].map(s => (
            <div key={s.label} className="glass" style={{ padding: "1.2rem 1.4rem", display: "flex", alignItems: "center", gap: "1rem" }}>
              <div style={{
                width: 44, height: 44, borderRadius: 12,
                background: `${s.color}22`,
                border: `1px solid ${s.color}44`,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: "1.3rem", flexShrink: 0,
              }}>{s.icon}</div>
              <div>
                <div style={{ fontSize: "1.4rem", fontWeight: 800, lineHeight: 1 }}>{s.value}</div>
                <div style={{ fontSize: ".75rem", color: "var(--text-muted)", marginTop: ".2rem" }}>{s.label}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Search ── */}
      {recordings.length > 0 && (
        <div style={{ position: "relative", marginBottom: "1.8rem" }}>
          <span style={{ position: "absolute", left: "1rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)", fontSize: "1rem" }}>🔍</span>
          <input
            style={{
              width: "100%",
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "12px",
              padding: ".75rem 1rem .75rem 2.8rem",
              color: "var(--text)",
              fontSize: ".9rem",
              outline: "none",
              transition: "border-color .2s",
            }}
            placeholder="Search by title, uploader, platform, tags…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            onFocus={e => e.target.style.borderColor = "rgba(124,58,237,0.5)"}
            onBlur={e => e.target.style.borderColor = "var(--border)"}
          />
        </div>
      )}

      {/* ── Grid ── */}
      {loading ? (
        <LoadingSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState search={search} onDownload={() => navigate("/download")} />
      ) : (
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
          gap: "1.2rem",
        }} className="stagger">
          {filtered.map(r => <RecordingCard key={r.id} recording={r} />)}
        </div>
      )}
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "1.2rem" }} className="stagger">
      {[1,2,3,4,5,6].map(i => (
        <div key={i} className="glass" style={{ borderRadius: "var(--radius-lg)", overflow: "hidden" }}>
          <div className="skeleton" style={{ height: 160 }} />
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
    <div style={{ textAlign: "center", padding: "5rem 2rem" }}>
      <div style={{ fontSize: "4rem", marginBottom: "1rem" }}>📼</div>
      <h2 style={{ fontSize: "1.4rem", fontWeight: 700, marginBottom: ".5rem" }}>
        {search ? "No results found" : "Your library is empty"}
      </h2>
      <p style={{ color: "var(--text-muted)", marginBottom: "1.5rem", fontSize: ".9rem" }}>
        {search ? `No recordings match "${search}"` : "Start by downloading your first video or audio."}
      </p>
      {!search && (
        <button className="btn-primary" onClick={onDownload}>⬇ Download Something</button>
      )}
    </div>
  );
}
