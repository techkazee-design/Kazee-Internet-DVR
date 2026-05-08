import { useNavigate } from "react-router-dom";

function formatDuration(s) {
  if (!s) return null;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
  return h > 0
    ? `${h}:${String(m).padStart(2,"0")}:${String(sec).padStart(2,"0")}`
    : `${m}:${String(sec).padStart(2,"0")}`;
}
function formatSize(b) {
  if (!b) return null;
  return b > 1e9 ? (b/1e9).toFixed(1)+" GB" : (b/1e6).toFixed(1)+" MB";
}

const PLATFORM_COLORS = {
  youtube: "#ff0000", twitch: "#9146ff", vimeo: "#1ab7ea",
  soundcloud: "#ff5500", spotify: "#1db954", direct: "#6b7280",
};

export default function RecordingCard({ recording }) {
  const navigate = useNavigate();
  const tags = recording.tags ? recording.tags.split(",").map(t => t.trim()).filter(Boolean) : [];
  const platformColor = PLATFORM_COLORS[recording.platform] || "#7c3aed";
  const dur = formatDuration(recording.duration);
  const size = formatSize(recording.file_size);

  return (
    <div
      onClick={() => navigate(`/recordings/${recording.id}`)}
      className="card-hover"
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-lg)",
        overflow: "hidden",
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Thumbnail */}
      <div style={{ position: "relative", aspectRatio: "16/9", background: "var(--surface-solid)", overflow: "hidden" }}>
        {recording.thumbnail_url ? (
          <img src={recording.thumbnail_url} alt={recording.title}
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        ) : (
          <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "2.5rem", color: "var(--text-muted)" }}>
            {recording.platform === "audio_only" ? "🎵" : "📼"}
          </div>
        )}
        {/* Duration badge */}
        {dur && (
          <div style={{
            position: "absolute", bottom: 8, right: 8,
            background: "rgba(0,0,0,0.8)", backdropFilter: "blur(4px)",
            color: "#fff", fontSize: ".72rem", fontWeight: 700,
            padding: "2px 7px", borderRadius: 5,
          }}>{dur}</div>
        )}
        {/* Platform badge */}
        {recording.platform && (
          <div style={{
            position: "absolute", top: 8, left: 8,
            background: platformColor + "dd",
            color: "#fff", fontSize: ".68rem", fontWeight: 700,
            padding: "2px 8px", borderRadius: 5,
            textTransform: "uppercase", letterSpacing: ".05em",
          }}>{recording.platform}</div>
        )}
      </div>

      {/* Body */}
      <div style={{ padding: "1rem", flex: 1, display: "flex", flexDirection: "column", gap: ".5rem" }}>
        <div style={{ fontWeight: 600, fontSize: ".92rem", lineHeight: 1.35, color: "var(--text)",
          display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
          {recording.title || recording.url}
        </div>

        {recording.uploader && (
          <div style={{ fontSize: ".78rem", color: "var(--text-muted)" }}>by {recording.uploader}</div>
        )}

        {size && (
          <div style={{ fontSize: ".75rem", color: "var(--text-muted)" }}>{size}</div>
        )}

        {tags.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: ".3rem", marginTop: ".2rem" }}>
            {tags.slice(0, 3).map(t => (
              <span key={t} style={{
                background: "rgba(124,58,237,0.12)", border: "1px solid rgba(124,58,237,0.2)",
                borderRadius: 20, padding: "1px 8px", fontSize: ".7rem", color: "#a78bfa",
              }}>{t}</span>
            ))}
          </div>
        )}

        {/* Footer row */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "auto", paddingTop: ".5rem" }}>
          <div style={{ display: "flex", gap: ".5rem" }}>
            {recording.transcript && (
              <span style={{ fontSize: ".7rem", color: "var(--green)", display: "flex", alignItems: "center", gap: "2px" }}>✓ Transcript</span>
            )}
            {recording.summary && (
              <span style={{ fontSize: ".7rem", color: "var(--green)", display: "flex", alignItems: "center", gap: "2px" }}>✓ Summary</span>
            )}
          </div>
          {recording.file_path && (
            <a
              href={`/api/recordings/${recording.id}/file`}
              download
              onClick={e => e.stopPropagation()}
              style={{
                background: "linear-gradient(135deg, #7c3aed, #db2777)",
                color: "#fff", borderRadius: 6,
                padding: "3px 10px", fontSize: ".72rem", fontWeight: 700,
                textDecoration: "none", flexShrink: 0,
              }}
            >⬇ Save</a>
          )}
        </div>
      </div>
    </div>
  );
}
