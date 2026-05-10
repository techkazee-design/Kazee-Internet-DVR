import { Routes, Route, Navigate, NavLink } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import Dashboard from "./pages/Dashboard";
import Download from "./pages/Download";
import SearchHub from "./pages/SearchHub";
import RecordingDetail from "./pages/RecordingDetail";
import PaymentSuccess from "./pages/PaymentSuccess";
import PaymentCancel from "./pages/PaymentCancel";
import { usePremium } from "./hooks/usePremium";
import { createContext, useContext, useState } from "react";
import PremiumModal from "./components/PremiumModal";
import logo from "./assets/logo.svg";

// ── Premium context ───────────────────────────────────────────────────────────
export const PremiumContext = createContext({ isPremium: false, openPremium: () => {} });
export const usePremiumContext = () => useContext(PremiumContext);

import ErrorBoundary from "./components/ErrorBoundary";

export default function App() {
  const { isPremium, activate, deactivate } = usePremium();
  const [showPremium, setShowPremium] = useState(false);

  return (
    <ErrorBoundary>
    <PremiumContext.Provider value={{ isPremium, openPremium: () => setShowPremium(true) }}>
      <div style={{ display: "flex", minHeight: "100vh" }}>
        <Sidebar isPremium={isPremium} onOpenPremium={() => setShowPremium(true)} onDeactivate={deactivate} />

        <div style={{ flex: 1, marginLeft: "var(--sidebar-w)", display: "flex", flexDirection: "column", minHeight: "100vh" }}>

          {/* ── Mobile top bar ── */}
          <div className="mobile-topbar" style={{ display: "none" }}>
            <div style={{ display: "flex", alignItems: "center", gap: ".7rem" }}>
              <img src={logo} alt="Kazee DVR" style={{ width: 32, height: 32, borderRadius: 9, boxShadow: "0 2px 12px rgba(124,58,237,0.4)" }} />
              <span style={{ fontWeight: 900, fontSize: "1.1rem" }}>
                <span className="grad-text">Kazee</span>
              </span>
            </div>
            {isPremium ? (
              <span className="premium-badge">👑 Premium</span>
            ) : (
              <button
                onClick={() => setShowPremium(true)}
                className="btn-primary"
                style={{ padding: ".35rem .9rem", fontSize: ".78rem" }}
              >Upgrade</button>
            )}
          </div>

          <main style={{ flex: 1, padding: "2.5rem 2rem", maxWidth: 1200, width: "100%", margin: "0 auto" }}>
            <Routes>
              <Route path="/"                element={<Navigate to="/download" replace />} />
              <Route path="/library"        element={<Dashboard />} />
              <Route path="/search"         element={<SearchHub />} />
              <Route path="/download"       element={<Download />} />
              <Route path="/recordings/:id" element={<RecordingDetail />} />
              <Route path="/payment/success" element={<PaymentSuccess />} />
              <Route path="/payment/cancel"  element={<PaymentCancel />} />
            </Routes>
          </main>

          <footer style={{ textAlign: "center", padding: ".8rem", color: "var(--text-muted)", fontSize: ".75rem", borderTop: "1px solid var(--border)" }}>
            © 2026 Kazee Internet DVR — All rights reserved
          </footer>
        </div>

        {/* ── Mobile bottom nav ── */}
        <nav className="bottom-nav">
          {[
            { to: "/library",  icon: "⊞", label: "Library"  },
            { to: "/search",   icon: "🌐", label: "Search"   },
            { to: "/download", icon: "⬇", label: "Download" },
          ].map(({ to, icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              style={({ isActive }) => ({
                display: "flex", flexDirection: "column", alignItems: "center",
                gap: "2px", padding: ".4rem .8rem", borderRadius: 10,
                color: isActive ? "#fff" : "var(--text-muted)",
                textDecoration: "none", fontSize: ".65rem", fontWeight: isActive ? 700 : 400,
                background: isActive ? "rgba(124,58,237,0.2)" : "transparent",
                transition: "all .18s", flex: 1,
              })}
            >
              <span style={{ fontSize: "1.2rem" }}>{icon}</span>
              {label}
            </NavLink>
          ))}
          <button
            onClick={() => setShowPremium(true)}
            style={{
              display: "flex", flexDirection: "column", alignItems: "center",
              gap: "2px", padding: ".4rem .8rem", borderRadius: 10,
              background: "transparent", border: "none",
              color: isPremium ? "#a78bfa" : "var(--text-muted)",
              fontSize: ".65rem", fontWeight: isPremium ? 700 : 400, flex: 1,
            }}
          >
            <span style={{ fontSize: "1.2rem" }}>👑</span>
            {isPremium ? "Premium" : "Upgrade"}
          </button>
        </nav>

        {/* ── Premium modal ── */}
        {showPremium && (
          <PremiumModal
            onClose={() => setShowPremium(false)}
            onActivate={activate}
          />
        )}
      </div>
    </PremiumContext.Provider>
    </ErrorBoundary>
  );
}
