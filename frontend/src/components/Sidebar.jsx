import { NavLink } from "react-router-dom";
import { useEffect, useState } from "react";
import logo from "../assets/logo.svg";
import CookieManager from "./CookieManager";

const NAV = [
  { to: "/library",  icon: "▦",  label: "Library",    desc: "Your recordings" },
  { to: "/search",   icon: "◎",  label: "Search Hub", desc: "Find, watch & save" },
  { to: "/download", icon: "↓",  label: "Direct URL", desc: "Paste any link"  },
];

export default function Sidebar({ isPremium, onOpenPremium, onDeactivate }) {
  const [cookieStatus, setCookieStatus] = useState(null); // null | "ok" | "stale" | "missing"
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
      .catch(() => setCookieStatus("missing"));
  }, []);

  const cookieDotColor = cookieStatus === "ok" ? "#22c55e"
    : cookieStatus === "stale" ? "#f97316"
    : cookieStatus === "missing" ? "#ef4444"
    : "transparent";

  const cookieTip = cookieStatus === "ok" ? "Cookies active — click to manage"
    : cookieStatus === "stale" ? "Cookies stale — click to refresh"
    : cookieStatus === "missing" ? "No cookies — YouTube may block downloads"
    : "";
  return (
    <aside style={{
      position: "fixed", top: 0, left: 0, bottom: 0,
      width: "var(--sidebar-w)",
      background: "rgba(5,5,15,0.92)",
      backdropFilter: "blur(32px) saturate(1.5)",
      borderRight: "1px solid rgba(255,255,255,0.06)",
      display: "flex", flexDirection: "column",
      zIndex: 100,
      animation: "slideInLeft .5s cubic-bezier(.22,1,.36,1) both",
    }}>

      {/* ── Brand ── */}
      <div style={{ padding: "1.8rem 1.5rem 1.2rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: ".9rem", marginBottom: "1.6rem" }}>
          <div style={{
            width: 42, height: 42, borderRadius: 13, overflow: "hidden", flexShrink: 0,
            boxShadow: "0 0 0 1px rgba(124,58,237,0.3), 0 4px 20px rgba(124,58,237,0.4)",
            animation: "glowPulse 4s ease-in-out infinite",
          }}>
            <img src={logo} alt="Kazee DVR" style={{ width: "100%", height: "100%", display: "block" }} />
          </div>
          <div>
            <div style={{ fontSize: "1.25rem", fontWeight: 900, letterSpacing: "-.03em", lineHeight: 1 }}>
              <span className="grad-text">Kazee</span>
            </div>
            <div style={{ fontSize: ".62rem", color: "var(--text-muted)", letterSpacing: ".14em", textTransform: "uppercase", fontWeight: 500, marginTop: ".2rem" }}>
              Internet DVR
            </div>
          </div>
        </div>

        {/* Version pill + cookie dot */}
        <div style={{ display: "flex", alignItems: "center", gap: ".5rem", flexWrap: "wrap" }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: ".4rem",
            background: "rgba(124,58,237,0.1)", border: "1px solid rgba(124,58,237,0.2)",
            borderRadius: 20, padding: "3px 10px",
            fontSize: ".65rem", color: "#a78bfa", fontWeight: 600,
          }}>
            <span className="pulse-dot" style={{ width: 5, height: 5 }} />
            v2.0 Live
          </div>

          {/* Cookie health indicator — only shown when status is known */}
          {cookieStatus && (
            <button
              title={cookieTip}
              onClick={() => setShowCookieMgr(true)}
              style={{
                display: "inline-flex", alignItems: "center", gap: ".35rem",
                background: "rgba(255,255,255,0.05)", border: `1px solid ${cookieDotColor}44`,
                borderRadius: 20, padding: "3px 9px",
                fontSize: ".65rem", color: cookieDotColor, fontWeight: 600,
                cursor: "pointer", transition: "all .2s",
              }}
              onMouseEnter={e => { e.currentTarget.style.background = `${cookieDotColor}18`; }}
              onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.05)"; }}
            >
              <span style={{
                width: 6, height: 6, borderRadius: "50%",
                background: cookieDotColor, flexShrink: 0,
                boxShadow: `0 0 6px ${cookieDotColor}`,
                animation: cookieStatus === "ok" ? "pulseDot 1.8s ease-in-out infinite" : "none",
              }} />
              {cookieStatus === "ok" ? "Auth OK" : cookieStatus === "stale" ? "Stale" : "No Auth"}
            </button>
          )}
        </div>
      </div>

      {/* ── Divider ── */}
      <div style={{ height: 1, background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.07), transparent)", margin: "0 1.5rem .6rem" }} />

      {/* ── Nav label ── */}
      <div style={{ padding: ".3rem 1.5rem .5rem", fontSize: ".62rem", color: "var(--text-muted)", letterSpacing: ".14em", textTransform: "uppercase", fontWeight: 600 }}>
        Menu
      </div>

      {/* ── Nav links ── */}
      <nav style={{ flex: 1, padding: "0 .8rem", overflowY: "auto" }}>
        {NAV.map(({ to, icon, label, desc }, i) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/library"}
            className="nav-item"
            style={({ isActive }) => ({
              display: "flex", alignItems: "center", gap: ".85rem",
              padding: ".7rem .9rem", borderRadius: 12, marginBottom: ".2rem",
              fontWeight: isActive ? 700 : 400, fontSize: ".88rem",
              color: isActive ? "#fff" : "var(--text-muted)",
              background: isActive
                ? "linear-gradient(135deg, rgba(124,58,237,0.22), rgba(219,39,119,0.12))"
                : "transparent",
              border: isActive ? "1px solid rgba(124,58,237,0.3)" : "1px solid transparent",
              textDecoration: "none",
              animation: `fadeUp .4s ${.1 + i * .08}s cubic-bezier(.22,1,.36,1) both`,
              position: "relative", overflow: "hidden",
            })}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div style={{
                    position: "absolute", left: 0, top: "20%", bottom: "20%",
                    width: 3, borderRadius: 3,
                    background: "linear-gradient(180deg, #7c3aed, #db2777)",
                  }} />
                )}
                <div style={{
                  width: 34, height: 34, borderRadius: 10, flexShrink: 0,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "1.05rem",
                  background: isActive ? "rgba(124,58,237,0.25)" : "rgba(255,255,255,0.05)",
                  border: isActive ? "1px solid rgba(124,58,237,0.3)" : "1px solid rgba(255,255,255,0.06)",
                  transition: "all .2s",
                }}>{icon}</div>
                <div>
                  <div style={{ lineHeight: 1.2 }}>{label}</div>
                  <div style={{ fontSize: ".68rem", color: isActive ? "rgba(255,255,255,0.5)" : "var(--text-muted)", marginTop: ".1rem", fontWeight: 400 }}>{desc}</div>
                </div>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* ── Divider ── */}
      <div style={{ height: 1, background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.07), transparent)", margin: "0 1.5rem .8rem" }} />

      {/* ── Premium section ── */}
      <div style={{ padding: "0 1rem 1.5rem", animation: "fadeUp .5s .4s cubic-bezier(.22,1,.36,1) both" }}>
        {isPremium ? (
          <div style={{
            background: "linear-gradient(135deg, rgba(124,58,237,0.15), rgba(219,39,119,0.1))",
            border: "1px solid rgba(124,58,237,0.3)",
            borderRadius: 14, padding: "1rem 1.1rem",
            position: "relative", overflow: "hidden",
          }}>
            <div style={{
              position: "absolute", top: -20, right: -20, width: 80, height: 80,
              borderRadius: "50%", background: "rgba(124,58,237,0.15)",
              pointerEvents: "none",
            }} />
            <div style={{ fontSize: ".78rem", fontWeight: 800, color: "#c4b5fd", marginBottom: ".3rem", display: "flex", alignItems: "center", gap: ".4rem" }}>
              <span style={{ fontSize: "1rem" }}>👑</span> Premium Active
            </div>
            <div style={{ fontSize: ".68rem", color: "var(--text-muted)", lineHeight: 1.5, marginBottom: ".7rem" }}>
              4K · 1080p · 320kbps unlocked
            </div>
            <button onClick={onDeactivate} style={{
              fontSize: ".68rem", color: "var(--text-muted)", background: "none",
              border: "none", cursor: "pointer", textDecoration: "underline", padding: 0,
            }}>Deactivate</button>
          </div>
        ) : (
          <button onClick={onOpenPremium} style={{
            width: "100%", cursor: "pointer", textAlign: "left",
            background: "linear-gradient(135deg, rgba(124,58,237,0.12), rgba(219,39,119,0.08))",
            border: "1px solid rgba(124,58,237,0.25)",
            borderRadius: 14, padding: "1rem 1.1rem",
            transition: "all .22s", animation: "gradBorder 4s ease-in-out infinite",
            position: "relative", overflow: "hidden",
          }}
            onMouseEnter={e => { e.currentTarget.style.background = "linear-gradient(135deg, rgba(124,58,237,0.22), rgba(219,39,119,0.15))"; e.currentTarget.style.transform = "translateY(-2px)"; }}
            onMouseLeave={e => { e.currentTarget.style.background = "linear-gradient(135deg, rgba(124,58,237,0.12), rgba(219,39,119,0.08))"; e.currentTarget.style.transform = ""; }}
          >
            <div style={{ position: "absolute", top: -15, right: -15, width: 60, height: 60, borderRadius: "50%", background: "rgba(219,39,119,0.1)", pointerEvents: "none" }} />
            <div style={{ fontSize: ".8rem", fontWeight: 800, color: "#c4b5fd", marginBottom: ".25rem", display: "flex", alignItems: "center", gap: ".4rem" }}>
              <span>👑</span> Upgrade to Premium
            </div>
            <div style={{ fontSize: ".68rem", color: "var(--text-muted)", lineHeight: 1.45 }}>
              Unlock 4K, 1080p, 320kbps & more
            </div>
          </button>
        )}
      </div>
      {/* ── Cookie Manager modal ── */}
      {showCookieMgr && <CookieManager onClose={() => setShowCookieMgr(false)} />}
    </aside>
  );
}
