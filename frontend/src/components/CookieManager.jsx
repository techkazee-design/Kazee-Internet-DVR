/**
 * CookieManager — admin modal for uploading / refreshing YouTube cookies.
 *
 * Hidden from regular users. Opened by clicking the cookie status dot in the
 * sidebar (only visible when cookies are missing or stale).
 *
 * How to get fresh cookies:
 *   1. Install "Get cookies.txt LOCALLY" browser extension
 *   2. Visit youtube.com while logged in
 *   3. Click the extension → Export → save as cookies.txt
 *   4. Upload here
 */

import { useEffect, useRef, useState } from "react";

export default function CookieManager({ onClose }) {
  const [status, setStatus]     = useState(null);   // null = loading
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [error, setError]       = useState("");
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef(null);

  // ── Load current cookie status ──────────────────────────────────────────
  useEffect(() => {
    fetch("/api/cookies/status")
      .then(r => r.json())
      .then(setStatus)
      .catch(() => setStatus({ status: "error", message: "Could not reach server" }));
  }, []);

  // ── Upload handler ───────────────────────────────────────────────────────
  async function uploadFile(file) {
    if (!file) return;
    setUploading(true);
    setError("");
    setUploadResult(null);

    const form = new FormData();
    form.append("file", file);

    try {
      const res = await fetch("/api/cookies/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Upload failed");
      setUploadResult(data);
      // Refresh status
      const s = await fetch("/api/cookies/status").then(r => r.json());
      setStatus(s);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  // ── Drag-and-drop ────────────────────────────────────────────────────────
  function onDrop(e) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) uploadFile(file);
  }

  // ── Status badge ─────────────────────────────────────────────────────────
  const isOk    = status?.status === "ok";
  const isStale = isOk && status?.age_hours > 48;

  const statusColor = !status ? "#5a5a7a"
    : isOk && !isStale ? "#22c55e"
    : isOk && isStale  ? "#f97316"
    : "#ef4444";

  const statusLabel = !status ? "Checking…"
    : isOk && !isStale ? "Cookies active"
    : isOk && isStale  ? `Cookies stale (${status.age_hours}h old)`
    : "No cookies — YouTube may block downloads";

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 3000,
        background: "rgba(0,0,0,0.85)", backdropFilter: "blur(12px)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "1rem",
      }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{
        background: "#0d0d1a",
        border: "1px solid rgba(124,58,237,0.3)",
        borderRadius: 24, width: "100%", maxWidth: 480,
        overflow: "hidden",
        boxShadow: "0 32px 80px rgba(0,0,0,0.6)",
        animation: "modalIn .3s cubic-bezier(.22,1,.36,1) both",
      }}>

        {/* ── Header ── */}
        <div style={{
          background: "linear-gradient(135deg, rgba(124,58,237,0.2), rgba(15,52,96,0.3))",
          padding: "1.6rem 1.8rem 1.2rem",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
          display: "flex", alignItems: "flex-start", justifyContent: "space-between",
        }}>
          <div>
            <div style={{ fontSize: "1.5rem", marginBottom: ".3rem" }}>🍪</div>
            <h2 style={{ fontSize: "1.2rem", fontWeight: 900, letterSpacing: "-.02em", marginBottom: ".2rem" }}>
              Cookie Manager
            </h2>
            <p style={{ color: "var(--text-muted)", fontSize: ".8rem" }}>
              Keep YouTube authentication fresh
            </p>
          </div>
          <button onClick={onClose} style={{
            background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: 8, width: 32, height: 32, color: "var(--text-muted)",
            fontSize: "1rem", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
          }}>✕</button>
        </div>

        <div style={{ padding: "1.4rem 1.8rem 1.8rem" }}>

          {/* ── Current status ── */}
          <div style={{
            background: "rgba(255,255,255,0.04)",
            border: `1px solid ${statusColor}33`,
            borderRadius: 12, padding: "1rem 1.2rem",
            marginBottom: "1.4rem",
            display: "flex", alignItems: "center", gap: ".9rem",
          }}>
            <div style={{
              width: 10, height: 10, borderRadius: "50%",
              background: statusColor, flexShrink: 0,
              boxShadow: `0 0 8px ${statusColor}`,
              animation: isOk && !isStale ? "pulseDot 1.8s ease-in-out infinite" : "none",
            }} />
            <div>
              <div style={{ fontWeight: 700, fontSize: ".88rem", color: statusColor }}>
                {statusLabel}
              </div>
              {status?.source && (
                <div style={{ fontSize: ".75rem", color: "var(--text-muted)", marginTop: ".15rem" }}>
                  Source: {status.source}
                  {status.size_bytes && ` · ${(status.size_bytes / 1024).toFixed(1)} KB`}
                </div>
              )}
              {status?.message && (
                <div style={{ fontSize: ".75rem", color: "var(--text-muted)", marginTop: ".15rem", lineHeight: 1.5 }}>
                  {status.message}
                </div>
              )}
            </div>
          </div>

          {/* ── Upload area ── */}
          <div style={{ marginBottom: "1.2rem" }}>
            <div style={{ fontSize: ".82rem", fontWeight: 700, marginBottom: ".6rem", color: "var(--text-dim)" }}>
              Upload fresh cookies.txt
            </div>

            {/* Drag-and-drop zone */}
            <div
              onDragOver={e => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              onClick={() => fileRef.current?.click()}
              style={{
                border: `2px dashed ${dragging ? "rgba(124,58,237,0.7)" : "rgba(255,255,255,0.12)"}`,
                borderRadius: 12, padding: "1.8rem 1rem",
                textAlign: "center", cursor: "pointer",
                background: dragging ? "rgba(124,58,237,0.08)" : "rgba(255,255,255,0.02)",
                transition: "all .2s",
              }}
            >
              <div style={{ fontSize: "2rem", marginBottom: ".5rem" }}>
                {uploading ? "⏳" : "📂"}
              </div>
              <div style={{ fontWeight: 600, fontSize: ".88rem", marginBottom: ".3rem" }}>
                {uploading ? "Uploading…" : "Drop cookies.txt here or click to browse"}
              </div>
              <div style={{ fontSize: ".75rem", color: "var(--text-muted)" }}>
                Netscape format · exported from your browser
              </div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".txt,text/plain"
              style={{ display: "none" }}
              onChange={e => uploadFile(e.target.files?.[0])}
            />
          </div>

          {/* ── Upload result ── */}
          {uploadResult && (
            <div style={{
              background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)",
              borderRadius: 10, padding: ".8rem 1rem", marginBottom: "1rem",
              fontSize: ".83rem", color: "#4ade80",
            }}>
              ✅ Cookies updated successfully · {(uploadResult.size_bytes / 1024).toFixed(1)} KB saved
            </div>
          )}

          {/* ── Error ── */}
          {error && (
            <div style={{
              background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)",
              borderRadius: 10, padding: ".8rem 1rem", marginBottom: "1rem",
              fontSize: ".83rem", color: "#f87171",
            }}>
              ❌ {error}
            </div>
          )}

          {/* ── How-to guide ── */}
          <details style={{ marginBottom: "1.2rem" }}>
            <summary style={{
              cursor: "pointer", fontSize: ".82rem", fontWeight: 700,
              color: "var(--text-dim)", userSelect: "none", marginBottom: ".5rem",
            }}>
              📖 How to export cookies from your browser
            </summary>
            <ol style={{
              paddingLeft: "1.2rem", fontSize: ".78rem", color: "var(--text-muted)",
              lineHeight: 1.8, marginTop: ".5rem",
            }}>
              <li>Install the <strong style={{ color: "var(--text)" }}>"Get cookies.txt LOCALLY"</strong> browser extension</li>
              <li>Open <strong style={{ color: "var(--text)" }}>youtube.com</strong> and make sure you're logged in</li>
              <li>Click the extension icon → <strong style={{ color: "var(--text)" }}>Export</strong> → save as <code style={{ color: "#a78bfa" }}>cookies.txt</code></li>
              <li>Upload the file above</li>
            </ol>
            <div style={{
              marginTop: ".7rem", padding: ".6rem .9rem",
              background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.2)",
              borderRadius: 8, fontSize: ".75rem", color: "#fb923c",
            }}>
              ⚠ Cookies expire after ~2 days. Re-export and re-upload when downloads start failing.
            </div>
          </details>

          <button onClick={onClose} style={{
            width: "100%", background: "transparent",
            border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10,
            padding: ".55rem", color: "var(--text-muted)", fontSize: ".82rem",
            fontWeight: 500, cursor: "pointer",
          }}>Close</button>
        </div>
      </div>
    </div>
  );
}
