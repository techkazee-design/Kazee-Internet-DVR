import { NavLink } from "react-router-dom";
import logo from "../assets/logo.svg";

const NAV = [
  { to: "/library",  icon: "⊞", label: "Library"    },
  { to: "/search",   icon: "🌐", label: "Search Hub" },
  { to: "/download", icon: "⬇", label: "Direct URL"  },
];

export default function Sidebar({ isPremium, onOpenPremium, onDeactivate }) {
  return (
    <aside style={{
      position: "fixed",
      top: 0, left: 0, bottom: 0,
      width: "var(--sidebar-w)",
      background: "rgba(8,8,16,0.92)",
      backdropFilter: "blur(24px)",
      borderRight: "1px solid var(--border)",
      display: "flex",
      flexDirection: "column",
      zIndex: 100,
      padding: "0 0 1.5rem",
      animation: "fadeUp .5s cubic-bezier(.22,1,.36,1) both",
    }}>

      {/* ── Brand ── */}
      <div style={{ padding: "1.8rem 1.4rem 1.4rem" }}>
        <div
          style={{
            width: 44, height: 44,
            borderRadius: 13,
            overflow: "hidden",
            marginBottom: "1rem",
            boxShadow: "0 4px 24px rgba(124,58,237,0.45)",
            cursor: "default",
            flexShrink: 0,
          }}
        >
          <img src={logo} alt="Kazee DVR" style={{ width: "100%", height: "100%", display: "block" }} />
        </div>

        <div style={{
          fontSize: "1.4rem",
          fontWeight: 900,
          letterSpacing: "-.03em",
          lineHeight: 1,
        }}>
          <span className="grad-text">Kazee</span>
        </div>
        <div style={{
          marginTop: ".35rem",
          fontSize: ".68rem",
          color: "var(--text-muted)",
          letterSpacing: ".12em",
          textTransform: "uppercase",
          fontWeight: 500,
        }}>Internet DVR</div>
      </div>

      {/* ── Divider ── */}
      <div style={{ height: 1, background: "var(--border)", margin: "0 1.4rem .8rem" }} />

      {/* ── Nav ── */}
      <nav style={{ flex: 1, padding: "0 .8rem" }}>
        <div style={{
          fontSize: ".65rem", color: "var(--text-muted)",
          letterSpacing: ".12em", textTransform: "uppercase",
          padding: ".4rem .6rem .7rem", fontWeight: 600,
        }}>Navigation</div>

        {NAV.map(({ to, icon, label }, i) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/library"}
            className="nav-item"
            style={({ isActive }) => ({
              display: "flex",
              alignItems: "center",
              gap: ".75rem",
              padding: ".65rem .9rem",
              borderRadius: 10,
              marginBottom: ".25rem",
              fontWeight: isActive ? 600 : 400,
              fontSize: ".88rem",
              color: isActive ? "#fff" : "var(--text-muted)",
              background: isActive
                ? "linear-gradient(135deg, rgba(124,58,237,0.28), rgba(219,39,119,0.16))"
                : "transparent",
              border: isActive
                ? "1px solid rgba(124,58,237,0.35)"
                : "1px solid transparent",
              textDecoration: "none",
              animation: `fadeUp .4s ${.08 + i * .07}s cubic-bezier(.22,1,.36,1) both`,
            })}
          >
            <span style={{
              fontSize: "1rem", width: 22, textAlign: "center",
              transition: "transform .2s",
            }}>{icon}</span>
            {label}
          </NavLink>
        ))}
      </nav>

      {/* ── Bottom badge ── */}
      <div style={{ padding: "0 1.4rem", animation: "fadeUp .5s .35s cubic-bezier(.22,1,.36,1) both" }}>
        {isPremium ? (
          <div style={{
            background: "linear-gradient(135deg, rgba(124,58,237,0.2), rgba(219,39,119,0.15))",
            border: "1px solid rgba(124,58,237,0.35)",
            borderRadius: 10, padding: ".8rem 1rem",
          }}>
            <div style={{ fontSize: ".75rem", fontWeight: 700, color: "#c4b5fd", marginBottom: ".2rem", display: "flex", alignItems: "center", gap: ".4rem" }}>
              👑 Premium Active
            </div>
            <div style={{ fontSize: ".68rem", color: "var(--text-muted)", lineHeight: 1.5, marginBottom: ".6rem" }}>
              4K, 1080p, 320kbps audio unlocked.
            </div>
            <button onClick={onDeactivate} style={{ fontSize: ".68rem", color: "var(--text-muted)", background: "none", border: "none", cursor: "pointer", textDecoration: "underline" }}>
              Deactivate
            </button>
          </div>
        ) : (
          <button
            onClick={onOpenPremium}
            style={{
              width: "100%",
              background: "linear-gradient(135deg, rgba(124,58,237,0.2), rgba(219,39,119,0.15))",
              border: "1px solid rgba(124,58,237,0.3)",
              borderRadius: 10, padding: ".9rem 1rem",
              cursor: "pointer", textAlign: "left",
              transition: "all .2s", animation: "gradBorder 4s ease-in-out infinite",
            }}
            onMouseEnter={e => e.currentTarget.style.background = "linear-gradient(135deg, rgba(124,58,237,0.3), rgba(219,39,119,0.25))"}
            onMouseLeave={e => e.currentTarget.style.background = "linear-gradient(135deg, rgba(124,58,237,0.2), rgba(219,39,119,0.15))"}
          >
            <div style={{ fontSize: ".78rem", fontWeight: 700, color: "#c4b5fd", marginBottom: ".2rem" }}>
              👑 Upgrade to Premium
            </div>
            <div style={{ fontSize: ".68rem", color: "var(--text-muted)", lineHeight: 1.4 }}>
              Unlock 4K, 1080p, 320kbps audio & more
            </div>
          </button>
        )}
      </div>
    </aside>
  );
}
