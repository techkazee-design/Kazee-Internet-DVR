import { Routes, Route, Navigate, NavLink } from "react-router-dom";
import { createContext, useContext, useState, useEffect, useRef } from "react";
import Sidebar from "./components/Sidebar";
import SplashScreen from "./components/SplashScreen";
import NepalAmbient from "./components/NepalAmbient";
import Dashboard from "./pages/Dashboard";
import Download from "./pages/Download";
import SearchHub from "./pages/SearchHub";
import RecordingDetail from "./pages/RecordingDetail";
import PaymentSuccess from "./pages/PaymentSuccess";
import PaymentCancel from "./pages/PaymentCancel";
import { usePremium } from "./hooks/usePremium";
import PremiumModal from "./components/PremiumModal";
import ErrorBoundary from "./components/ErrorBoundary";
import logo from "./assets/logo.svg";

export const PremiumContext = createContext({ isPremium: false, openPremium: () => {} });
export const usePremiumContext = () => useContext(PremiumContext);

const SPLASH_KEY = "kazee_splash_shown";

export default function App() {
  const { isPremium, activate, deactivate } = usePremium();
  const [showPremium, setShowPremium] = useState(false);
  const [splashDone, setSplashDone] = useState(() => {
    try { return !!sessionStorage.getItem(SPLASH_KEY); } catch { return false; }
  });

  // PWA install prompt
  const deferredPrompt = useRef(null);
  const [showInstall, setShowInstall] = useState(false);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      deferredPrompt.current = e;
      // Show banner after 3 seconds
      setTimeout(() => setShowInstall(true), 3000);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  async function handleInstall() {
    if (!deferredPrompt.current) return;
    deferredPrompt.current.prompt();
    const { outcome } = await deferredPrompt.current.userChoice;
    deferredPrompt.current = null;
    setShowInstall(false);
  }

  function handleSplashDone() {
    try { sessionStorage.setItem(SPLASH_KEY, "1"); } catch {}
    setSplashDone(true);
  }

  return (
    <ErrorBoundary>
      {!splashDone && <SplashScreen onDone={handleSplashDone} />}
      <NepalAmbient />

      <PremiumContext.Provider value={{ isPremium, openPremium: () => setShowPremium(true) }}>
        <div style={{ display: "flex", minHeight: "100vh" }}>
          <Sidebar isPremium={isPremium} onOpenPremium={() => setShowPremium(true)} onDeactivate={deactivate} />

          <div style={{ flex: 1, marginLeft: "var(--sidebar-w)", display: "flex", flexDirection: "column", minHeight: "100vh" }}>

            {/* ── Mobile top bar ── */}
            <div className="mobile-topbar" style={{ display: "none" }}>
              <div style={{ display: "flex", alignItems: "center", gap: ".7rem" }}>
                <div style={{
                  width: 34, height: 34, borderRadius: 10, overflow: "hidden",
                  boxShadow: "0 0 0 1px rgba(124,58,237,0.3), 0 2px 12px rgba(124,58,237,0.35)",
                }}>
                  <img src={logo} alt="Kazee DVR" style={{ width: "100%", height: "100%", display: "block" }} />
                </div>
                <span style={{ fontWeight: 900, fontSize: "1.1rem" }}>
                  <span className="grad-text">Kazee</span>
                </span>
              </div>
              {isPremium ? (
                <span className="premium-badge">👑 Premium</span>
              ) : (
                <button onClick={() => setShowPremium(true)} className="btn-primary"
                  style={{ padding: ".35rem .9rem", fontSize: ".75rem" }}>
                  Upgrade
                </button>
              )}
            </div>

            <main style={{ flex: 1, padding: "2.5rem 2.2rem", maxWidth: 1200, width: "100%", margin: "0 auto" }}>
              <Routes>
                <Route path="/"                 element={<Navigate to="/download" replace />} />
                <Route path="/library"          element={<Dashboard />} />
                <Route path="/search"           element={<SearchHub />} />
                <Route path="/download"         element={<Download />} />
                <Route path="/recordings/:id"   element={<RecordingDetail />} />
                <Route path="/payment/success"  element={<PaymentSuccess />} />
                <Route path="/payment/cancel"   element={<PaymentCancel />} />
              </Routes>
            </main>

            <footer style={{
              textAlign: "center", padding: ".9rem",
              color: "var(--text-muted)", fontSize: ".72rem",
              borderTop: "1px solid var(--border)",
              background: "rgba(5,5,15,0.6)",
              display: "flex", alignItems: "center", justifyContent: "center", gap: "1rem",
              flexWrap: "wrap",
            }}>
              <span>© 2026 Kazee Internet DVR — All rights reserved</span>
              <span style={{
                display: "inline-flex", alignItems: "center", gap: ".35rem",
                background: "rgba(220,20,60,0.1)", border: "1px solid rgba(220,20,60,0.2)",
                borderRadius: 20, padding: "2px 10px",
                color: "rgba(220,20,60,0.8)", fontWeight: 700, fontSize: ".68rem",
                letterSpacing: ".06em",
              }}>
                🇳🇵 Made in Nepal
              </span>
            </footer>
          </div>

          {/* ── Mobile bottom nav ── */}
          <nav className="bottom-nav">
            {[
              { to: "/library",  icon: "▦", label: "Library"  },
              { to: "/search",   icon: "◎", label: "Search"   },
              { to: "/download", icon: "↓", label: "Download" },
            ].map(({ to, icon, label }) => (
              <NavLink key={to} to={to} end={to === "/"}
                style={({ isActive }) => ({
                  display: "flex", flexDirection: "column", alignItems: "center",
                  gap: "2px", padding: ".4rem .8rem", borderRadius: 10,
                  color: isActive ? "#fff" : "var(--text-muted)",
                  textDecoration: "none", fontSize: ".62rem", fontWeight: isActive ? 700 : 400,
                  background: isActive ? "rgba(124,58,237,0.18)" : "transparent",
                  transition: "all .18s", flex: 1,
                })}
              >
                <span style={{ fontSize: "1.25rem" }}>{icon}</span>
                {label}
              </NavLink>
            ))}
            <button onClick={() => setShowPremium(true)} style={{
              display: "flex", flexDirection: "column", alignItems: "center",
              gap: "2px", padding: ".4rem .8rem", borderRadius: 10,
              background: "transparent", border: "none",
              color: isPremium ? "#a78bfa" : "var(--text-muted)",
              fontSize: ".62rem", fontWeight: isPremium ? 700 : 400, flex: 1,
            }}>
              <span style={{ fontSize: "1.25rem" }}>👑</span>
              {isPremium ? "Premium" : "Upgrade"}
            </button>
          </nav>

          {showPremium && (
            <PremiumModal onClose={() => setShowPremium(false)} onActivate={activate} />
          )}
        </div>
      </PremiumContext.Provider>

      {/* ── PWA Install Banner ── */}
      {showInstall && (
        <div style={{
          position: "fixed", bottom: 80, left: "50%", transform: "translateX(-50%)",
          zIndex: 9000, width: "calc(100% - 2rem)", maxWidth: 420,
          background: "rgba(13,13,30,0.97)",
          border: "1px solid rgba(124,58,237,0.4)",
          borderRadius: 18, padding: "1rem 1.2rem",
          boxShadow: "0 16px 60px rgba(0,0,0,0.6), 0 0 0 1px rgba(124,58,237,0.15)",
          backdropFilter: "blur(20px)",
          animation: "modalIn .35s cubic-bezier(.22,1,.36,1) both",
          display: "flex", alignItems: "center", gap: "1rem",
        }}>
          <div style={{
            width: 48, height: 48, borderRadius: 13, overflow: "hidden", flexShrink: 0,
            boxShadow: "0 4px 16px rgba(124,58,237,0.4)",
          }}>
            <img src="/icon-192.svg" alt="Kazee DVR" style={{ width: "100%", height: "100%" }} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: ".9rem", marginBottom: ".15rem" }}>
              Install Kazee DVR
            </div>
            <div style={{ fontSize: ".75rem", color: "var(--text-muted)", lineHeight: 1.4 }}>
              Add to home screen for the full app experience 🇳🇵
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: ".4rem", flexShrink: 0 }}>
            <button className="btn-primary"
              style={{ padding: ".4rem .9rem", fontSize: ".78rem", whiteSpace: "nowrap" }}
              onClick={handleInstall}>
              Install
            </button>
            <button onClick={() => setShowInstall(false)}
              style={{
                background: "none", border: "none", color: "var(--text-muted)",
                fontSize: ".72rem", cursor: "pointer", textAlign: "center",
              }}>
              Not now
            </button>
          </div>
        </div>
      )}
    </ErrorBoundary>
  );
}
