import { useEffect, useState } from "react";
import logo from "../assets/logo.svg";

export default function SplashScreen({ onDone }) {
  const [phase, setPhase] = useState(0);
  // phase 0: logo zoom in, phase 1: text appears, phase 2: bar fills, phase 3: fade out

  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 400);
    const t2 = setTimeout(() => setPhase(2), 900);
    const t3 = setTimeout(() => setPhase(3), 2000);
    const t4 = setTimeout(() => onDone(), 2600);
    return () => [t1, t2, t3, t4].forEach(clearTimeout);
  }, [onDone]);

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 9999,
      background: "#05050f",
      display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      opacity: phase === 3 ? 0 : 1,
      transition: "opacity .6s cubic-bezier(.4,0,.2,1)",
      pointerEvents: "none",
    }}>
      {/* Ambient orbs */}
      <div style={{
        position: "absolute", width: 600, height: 600,
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(124,58,237,0.18) 0%, transparent 70%)",
        top: "50%", left: "50%", transform: "translate(-50%,-50%)",
        animation: "splashPulse 2s ease-in-out infinite",
      }} />
      <div style={{
        position: "absolute", width: 400, height: 400,
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(219,39,119,0.12) 0%, transparent 70%)",
        top: "50%", left: "50%", transform: "translate(-50%,-50%)",
        animation: "splashPulse 2s .4s ease-in-out infinite",
      }} />

      {/* Logo */}
      <div style={{
        width: 96, height: 96, borderRadius: 26,
        overflow: "hidden",
        boxShadow: "0 0 60px rgba(124,58,237,0.6), 0 0 120px rgba(219,39,119,0.3)",
        transform: phase >= 1 ? "scale(1)" : "scale(0.4)",
        opacity: phase >= 1 ? 1 : 0,
        transition: "transform .6s cubic-bezier(.34,1.56,.64,1), opacity .4s ease",
        marginBottom: "1.5rem",
      }}>
        <img src={logo} alt="Kazee" style={{ width: "100%", height: "100%" }} />
      </div>

      {/* Brand name */}
      <div style={{
        opacity: phase >= 1 ? 1 : 0,
        transform: phase >= 1 ? "translateY(0)" : "translateY(16px)",
        transition: "all .5s .15s cubic-bezier(.22,1,.36,1)",
        textAlign: "center",
        marginBottom: "2.5rem",
      }}>
        <div style={{
          fontSize: "2.8rem", fontWeight: 900, letterSpacing: "-.04em",
          background: "linear-gradient(135deg, #7c3aed, #db2777, #f97316)",
          backgroundSize: "200% auto",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          backgroundClip: "text",
          animation: "gradientFlow 3s linear infinite",
        }}>Kazee</div>
        <div style={{
          fontSize: ".85rem", letterSpacing: ".25em", textTransform: "uppercase",
          color: "rgba(255,255,255,0.35)", fontWeight: 500, marginTop: ".3rem",
        }}>Internet DVR</div>
        <div style={{
          fontSize: ".78rem", color: "rgba(220,20,60,0.6)", marginTop: ".6rem",
          fontWeight: 600, letterSpacing: ".08em",
        }}>नमस्ते 🇳🇵</div>
      </div>

      {/* Loading bar */}
      <div style={{
        width: 200, height: 3, borderRadius: 3,
        background: "rgba(255,255,255,0.08)",
        overflow: "hidden",
        opacity: phase >= 2 ? 1 : 0,
        transition: "opacity .3s",
      }}>
        <div style={{
          height: "100%", borderRadius: 3,
          background: "linear-gradient(90deg, #7c3aed, #db2777, #f97316)",
          backgroundSize: "200% 100%",
          animation: "progressShimmer 1s linear infinite",
          width: phase >= 2 ? "100%" : "0%",
          transition: "width 1s cubic-bezier(.4,0,.2,1)",
        }} />
      </div>

      <style>{`
        @keyframes splashPulse {
          0%, 100% { transform: translate(-50%,-50%) scale(1); opacity: .8; }
          50% { transform: translate(-50%,-50%) scale(1.1); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
