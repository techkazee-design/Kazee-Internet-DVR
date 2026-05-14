import { useState } from "react";

const PLANS = [
  {
    id: "monthly",
    name: "Monthly",
    price: "$4.99",
    period: "/month",
    features: ["4K & 1080p downloads", "320kbps audio", "Subtitle embedding", "Duration trimming", "Unlimited downloads"],
  },
  {
    id: "yearly",
    name: "Yearly",
    price: "$29.99",
    period: "/year",
    badge: "Save 50%",
    features: ["Everything in Monthly", "Priority download speed", "Early access to features", "Email support"],
    highlight: true,
  },
];

const EMAIL_KEY = "kazee_email";

export default function PremiumModal({ onClose, onActivate }) {
  const [tab, setTab]           = useState("redeem"); // "redeem" | "stripe"
  const [selected, setSelected] = useState("yearly");
  const [email, setEmail]       = useState(() => { try { return localStorage.getItem(EMAIL_KEY) || ""; } catch { return ""; } });
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");

  // Redeem tab state
  const [code, setCode]         = useState("");
  const [redeemEmail, setRedeemEmail] = useState(() => { try { return localStorage.getItem(EMAIL_KEY) || ""; } catch { return ""; } });
  const [redeemSuccess, setRedeemSuccess] = useState(null);
  const [codeInfo, setCodeInfo] = useState(null);   // preview from /check

  // ── Check code validity on blur ──────────────────────────────────────────
  async function checkCode(c) {
    if (!c || c.length < 4) { setCodeInfo(null); return; }
    try {
      const res = await fetch(`/api/redeem/check?code=${encodeURIComponent(c.trim().toUpperCase())}`);
      if (res.ok) setCodeInfo(await res.json());
    } catch (_) {}
  }

  // ── Redeem ───────────────────────────────────────────────────────────────
  async function handleRedeem() {
    if (!code.trim()) { setError("Enter a redeem code"); return; }
    if (!redeemEmail.trim() || !redeemEmail.includes("@")) { setError("Enter a valid email"); return; }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/redeem/use", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim().toUpperCase(), email: redeemEmail.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Redeem failed");
      // Save email and activate premium in the frontend
      localStorage.setItem(EMAIL_KEY, redeemEmail.trim().toLowerCase());
      localStorage.setItem("kazee_premium_cache", JSON.stringify({ isPremium: true, ts: Date.now() }));
      setRedeemSuccess(data);
      if (onActivate) onActivate(code);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // ── Stripe checkout ──────────────────────────────────────────────────────
  async function handleCheckout() {
    if (!email.trim() || !email.includes("@")) { setError("Please enter a valid email address."); return; }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/payments/create-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), plan: selected }),
      });
      if (!res.ok) { const err = await res.json(); throw new Error(err.detail || "Payment setup failed"); }
      const { checkout_url } = await res.json();
      window.location.href = checkout_url;
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  const tabStyle = (active) => ({
    flex: 1, padding: ".55rem", borderRadius: 8, border: "none",
    fontWeight: 700, fontSize: ".85rem", cursor: "pointer",
    background: active ? "linear-gradient(135deg,#7c3aed,#db2777)" : "transparent",
    color: active ? "#fff" : "var(--text-muted)",
    transition: "all .18s",
  });

  return (
    <div
      className="modal-backdrop"
      style={{
        position: "fixed", inset: 0, zIndex: 2000,
        background: "rgba(0,0,0,0.85)", backdropFilter: "blur(12px)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "1rem", overflowY: "auto",
      }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="modal-content"
        style={{
          background: "#0d0d1a",
          border: "1px solid rgba(124,58,237,0.3)",
          borderRadius: 24, width: "100%", maxWidth: 520,
          overflow: "hidden",
          boxShadow: "0 32px 80px rgba(124,58,237,0.25)",
        }}
      >
        {/* Header */}
        <div style={{
          background: "linear-gradient(135deg, rgba(124,58,237,0.3), rgba(219,39,119,0.2))",
          padding: "1.8rem 2rem 1.4rem", textAlign: "center",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}>
          <div style={{ fontSize: "2.2rem", marginBottom: ".4rem" }}>👑</div>
          <h2 style={{ fontSize: "1.5rem", fontWeight: 900, letterSpacing: "-.03em", marginBottom: ".3rem" }}>
            <span className="grad-text">Kazee Premium</span>
          </h2>
          <p style={{ color: "var(--text-muted)", fontSize: ".85rem" }}>
            Unlock 4K, 1080p, high-quality audio and more
          </p>
        </div>

        <div style={{ padding: "1.4rem 1.8rem 1.8rem" }}>

          {/* Tab switcher */}
          <div style={{
            display: "flex", gap: ".3rem", background: "rgba(255,255,255,0.05)",
            borderRadius: 10, padding: ".3rem", marginBottom: "1.4rem",
          }}>
            <button style={tabStyle(tab === "redeem")} onClick={() => { setTab("redeem"); setError(""); }}>
              🎟 Redeem Code
            </button>
            <button style={tabStyle(tab === "stripe")} onClick={() => { setTab("stripe"); setError(""); }}>
              💳 Subscribe
            </button>
          </div>

          {/* ── REDEEM TAB ── */}
          {tab === "redeem" && (
            redeemSuccess ? (
              <div style={{ textAlign: "center", padding: "1rem 0" }}>
                <div style={{ fontSize: "3rem", marginBottom: ".6rem" }}>🎉</div>
                <div style={{ fontWeight: 800, fontSize: "1.1rem", marginBottom: ".4rem" }}>
                  Premium Activated!
                </div>
                <div style={{ color: "var(--text-muted)", fontSize: ".88rem", marginBottom: "1.2rem" }}>
                  {redeemSuccess.message}
                  {redeemSuccess.expires_at && (
                    <div style={{ marginTop: ".3rem", fontSize: ".8rem" }}>
                      Expires: {new Date(redeemSuccess.expires_at).toLocaleDateString()}
                    </div>
                  )}
                </div>
                <button className="btn-primary" style={{ width: "100%" }} onClick={onClose}>
                  Start Using Premium →
                </button>
              </div>
            ) : (
              <>
                <p style={{ color: "var(--text-muted)", fontSize: ".85rem", marginBottom: "1.2rem", lineHeight: 1.6 }}>
                  Have a redeem code? Enter it below to unlock premium features instantly — no payment needed.
                </p>

                {/* Code input */}
                <label style={{ display: "block", fontSize: ".8rem", color: "var(--text-muted)", marginBottom: ".35rem" }}>
                  Redeem Code
                </label>
                <input
                  value={code}
                  onChange={e => { setCode(e.target.value.toUpperCase()); setCodeInfo(null); setError(""); }}
                  onBlur={() => checkCode(code)}
                  placeholder="KAZEE-XXXXXXXX"
                  style={{
                    width: "100%", background: "rgba(255,255,255,0.05)",
                    border: `1px solid ${codeInfo?.valid ? "rgba(74,222,128,0.5)" : codeInfo?.valid === false ? "rgba(239,68,68,0.5)" : "rgba(255,255,255,0.1)"}`,
                    borderRadius: 10, padding: ".65rem 1rem",
                    color: "var(--text)", fontSize: ".95rem", outline: "none",
                    marginBottom: ".5rem", letterSpacing: ".08em", fontWeight: 700,
                    textTransform: "uppercase",
                  }}
                />

                {/* Code preview */}
                {codeInfo?.valid && (
                  <div style={{ background: "rgba(74,222,128,0.08)", border: "1px solid rgba(74,222,128,0.2)", borderRadius: 8, padding: ".6rem .9rem", marginBottom: ".8rem", fontSize: ".82rem", color: "#4ade80" }}>
                    ✓ Valid code — unlocks <strong>{codeInfo.duration_label}</strong> of premium
                    {codeInfo.uses_remaining > 1 && <span style={{ color: "var(--text-muted)" }}> ({codeInfo.uses_remaining} uses left)</span>}
                  </div>
                )}
                {codeInfo?.valid === false && (
                  <div style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: 8, padding: ".6rem .9rem", marginBottom: ".8rem", fontSize: ".82rem", color: "#f87171" }}>
                    ✗ {codeInfo.reason}
                  </div>
                )}

                {/* Email input */}
                <label style={{ display: "block", fontSize: ".8rem", color: "var(--text-muted)", marginBottom: ".35rem" }}>
                  Your Email Address
                </label>
                <input
                  type="email"
                  value={redeemEmail}
                  onChange={e => { setRedeemEmail(e.target.value); setError(""); }}
                  placeholder="you@example.com"
                  style={{
                    width: "100%", background: "rgba(255,255,255,0.05)",
                    border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10,
                    padding: ".65rem 1rem", color: "var(--text)", fontSize: ".9rem",
                    outline: "none", marginBottom: ".8rem",
                  }}
                  onKeyDown={e => e.key === "Enter" && handleRedeem()}
                />

                {error && <p style={{ color: "#f87171", fontSize: ".8rem", marginBottom: ".6rem" }}>{error}</p>}

                <button
                  className="btn-primary"
                  onClick={handleRedeem}
                  disabled={loading}
                  style={{ width: "100%", padding: ".8rem", fontSize: "1rem", marginBottom: ".8rem" }}
                >
                  {loading ? "Activating…" : "🎟 Activate Premium"}
                </button>

                <div style={{ textAlign: "center", fontSize: ".75rem", color: "var(--text-muted)" }}>
                  Don't have a code?{" "}
                  <button onClick={() => setTab("stripe")} style={{ background: "none", border: "none", color: "#a78bfa", cursor: "pointer", textDecoration: "underline", fontSize: ".75rem" }}>
                    Subscribe instead
                  </button>
                </div>
              </>
            )
          )}

          {/* ── STRIPE TAB ── */}
          {tab === "stripe" && (
            <>
              {/* Plans */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: ".8rem", marginBottom: "1.2rem" }}>
                {PLANS.map(plan => (
                  <div
                    key={plan.id}
                    onClick={() => setSelected(plan.id)}
                    style={{
                      border: selected === plan.id ? "2px solid rgba(124,58,237,0.7)" : "1px solid rgba(255,255,255,0.08)",
                      borderRadius: 12, padding: "1rem", cursor: "pointer",
                      background: selected === plan.id ? "rgba(124,58,237,0.12)" : "rgba(255,255,255,0.03)",
                      transition: "all .2s", position: "relative",
                    }}
                  >
                    {plan.badge && (
                      <div style={{
                        position: "absolute", top: -10, right: 10,
                        background: "linear-gradient(135deg, #7c3aed, #db2777)",
                        color: "#fff", fontSize: ".62rem", fontWeight: 800,
                        padding: "2px 8px", borderRadius: 20,
                      }}>{plan.badge}</div>
                    )}
                    <div style={{ fontWeight: 700, marginBottom: ".3rem", fontSize: ".9rem" }}>{plan.name}</div>
                    <div style={{ fontSize: "1.3rem", fontWeight: 900, marginBottom: ".7rem" }}>
                      <span className="grad-text">{plan.price}</span>
                      <span style={{ fontSize: ".7rem", color: "var(--text-muted)", fontWeight: 400 }}>{plan.period}</span>
                    </div>
                    <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: ".3rem" }}>
                      {plan.features.map(f => (
                        <li key={f} style={{ fontSize: ".72rem", color: "var(--text-muted)", display: "flex", alignItems: "flex-start", gap: ".35rem" }}>
                          <span style={{ color: "#4ade80", flexShrink: 0 }}>✓</span> {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <label style={{ display: "block", fontSize: ".8rem", color: "var(--text-muted)", marginBottom: ".35rem" }}>
                Your Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={e => { setEmail(e.target.value); setError(""); }}
                placeholder="you@example.com"
                style={{
                  width: "100%", background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10,
                  padding: ".65rem 1rem", color: "var(--text)", fontSize: ".9rem",
                  outline: "none", marginBottom: ".8rem",
                }}
                onKeyDown={e => e.key === "Enter" && handleCheckout()}
              />

              {error && <p style={{ color: "#f87171", fontSize: ".8rem", marginBottom: ".6rem" }}>{error}</p>}

              <button
                className="btn-primary"
                onClick={handleCheckout}
                disabled={loading}
                style={{ width: "100%", padding: ".8rem", fontSize: "1rem", marginBottom: ".6rem" }}
              >
                {loading ? "Redirecting to Stripe…" : `Subscribe ${selected === "yearly" ? "($29.99/yr)" : "($4.99/mo)"}`}
              </button>

              <div style={{ textAlign: "center", fontSize: ".72rem", color: "var(--text-muted)", marginBottom: ".8rem", display: "flex", alignItems: "center", justifyContent: "center", gap: ".4rem" }}>
                <span>🔒</span> Secured by Stripe · Cancel anytime
              </div>
            </>
          )}

          <button
            onClick={onClose}
            style={{
              width: "100%", background: "transparent",
              border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10,
              padding: ".55rem", color: "var(--text-muted)", fontSize: ".82rem", fontWeight: 500,
              marginTop: tab === "stripe" ? 0 : ".4rem",
            }}
          >Maybe later</button>
        </div>
      </div>
    </div>
  );
}
