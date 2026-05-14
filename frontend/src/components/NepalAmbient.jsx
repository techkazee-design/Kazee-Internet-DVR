/**
 * NepalAmbient — subtle Himalayan mountain silhouette + cultural decorations
 * rendered as fixed background elements. Purely decorative, pointer-events: none.
 */
export default function NepalAmbient() {
  return (
    <>
      {/* ── Himalaya mountain silhouette at the bottom ── */}
      <div style={{
        position: "fixed", bottom: 0, left: 0, right: 0,
        height: "38vh", zIndex: 0, pointerEvents: "none",
        overflow: "hidden",
      }}>
        <svg
          viewBox="0 0 1440 320"
          preserveAspectRatio="xMidYMax slice"
          style={{ position: "absolute", bottom: 0, width: "100%", height: "100%" }}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="mtn1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(220,20,60,0.07)" />
              <stop offset="100%" stopColor="rgba(220,20,60,0.01)" />
            </linearGradient>
            <linearGradient id="mtn2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(124,58,237,0.09)" />
              <stop offset="100%" stopColor="rgba(124,58,237,0.02)" />
            </linearGradient>
            <linearGradient id="mtn3" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(255,255,255,0.04)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.01)" />
            </linearGradient>
            {/* Snow cap gradient */}
            <linearGradient id="snow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(255,255,255,0.18)" />
              <stop offset="60%" stopColor="rgba(255,255,255,0.04)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </linearGradient>
          </defs>

          {/* Far background range — lowest opacity */}
          <path
            d="M0,280 L60,240 L130,200 L200,220 L280,170 L360,190 L440,150 L520,175 L600,130 L680,155 L760,110 L840,140 L920,100 L1000,125 L1080,90 L1160,115 L1240,80 L1320,105 L1380,130 L1440,160 L1440,320 L0,320 Z"
            fill="url(#mtn1)"
          />

          {/* Mid range — Dhaulagiri / Annapurna silhouette */}
          <path
            d="M0,300 L80,265 L160,230 L220,250 L300,195 L380,215 L460,170 L540,190 L600,145 L660,165 L720,120 L780,145 L840,105 L900,130 L960,95 L1020,118 L1080,85 L1140,108 L1200,75 L1260,98 L1320,120 L1380,145 L1440,170 L1440,320 L0,320 Z"
            fill="url(#mtn2)"
          />

          {/* Foreground range — Everest peak prominent */}
          <path
            d="M0,310 L100,285 L180,260 L240,275 L320,235 L400,255 L480,215 L540,235 L600,195 L650,210 L700,165 L730,145 L760,125 L790,145 L820,170 L880,195 L960,215 L1040,235 L1120,215 L1200,240 L1280,260 L1360,275 L1440,285 L1440,320 L0,320 Z"
            fill="url(#mtn3)"
          />

          {/* Snow caps on highest peaks */}
          <path
            d="M700,165 L730,145 L760,125 L790,145 L820,170 L800,162 L760,135 L720,158 Z"
            fill="url(#snow)"
          />
          <path
            d="M1060,85 L1080,68 L1100,85 L1090,80 L1080,72 L1070,80 Z"
            fill="url(#snow)"
          />
          <path
            d="M580,145 L600,128 L620,145 L610,138 L600,132 L590,138 Z"
            fill="url(#snow)"
          />
        </svg>
      </div>

      {/* ── Subtle Nepali flag crimson glow — top right ── */}
      <div style={{
        position: "fixed", top: 0, right: 0,
        width: 500, height: 500,
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(220,20,60,0.055) 0%, transparent 70%)",
        zIndex: 0, pointerEvents: "none",
        animation: "nepalGlow 8s ease-in-out infinite alternate",
      }} />

      {/* ── Subtle blue glow — bottom left ── */}
      <div style={{
        position: "fixed", bottom: 0, left: 0,
        width: 400, height: 400,
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(0,56,147,0.06) 0%, transparent 70%)",
        zIndex: 0, pointerEvents: "none",
        animation: "nepalGlow 10s 2s ease-in-out infinite alternate",
      }} />

      {/* ── Devanagari decorative characters — floating ── */}
      {[
        { char: "क", x: "8%",  y: "15%", size: "4rem",  delay: "0s",   dur: "14s" },
        { char: "ज", x: "92%", y: "25%", size: "3rem",  delay: "2s",   dur: "18s" },
        { char: "न", x: "5%",  y: "60%", size: "2.5rem",delay: "4s",   dur: "16s" },
        { char: "प", x: "95%", y: "70%", size: "3.5rem",delay: "1s",   dur: "20s" },
        { char: "म", x: "50%", y: "8%",  size: "2rem",  delay: "3s",   dur: "22s" },
      ].map(({ char, x, y, size, delay, dur }) => (
        <div key={char} style={{
          position: "fixed", left: x, top: y,
          fontSize: size, color: "rgba(220,20,60,0.06)",
          fontWeight: 900, zIndex: 0, pointerEvents: "none",
          userSelect: "none",
          animation: `devaFloat ${dur} ${delay} ease-in-out infinite alternate`,
          transform: "translateZ(0)",
        }}>{char}</div>
      ))}

      <style>{`
        @keyframes nepalGlow {
          0%   { opacity: .6; transform: scale(1); }
          100% { opacity: 1;  transform: scale(1.15); }
        }
        @keyframes devaFloat {
          0%   { opacity: .4; transform: translateY(0)   rotate(-3deg); }
          100% { opacity: .8; transform: translateY(-18px) rotate(3deg); }
        }
      `}</style>
    </>
  );
}
