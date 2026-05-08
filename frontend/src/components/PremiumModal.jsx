import { useState } from "react";

const PLANS = [
  {
    id: "monthly",
    name: "Monthly",
    price: "$4.99",
    period: "/month",
    features: ["4K & 1080p downloads", "320kbps audio", "Subtitle embedding", "Duration trimming", "Unlimited downloads"],
    highlight: false,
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

export default function PremiumModal({ onClose, onActivate }) {
  const [selected, setSelected] = useState("yearly");
  const [email, setEmail]       = useState("");
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");

  async function handleCheckout() {
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/payments/create-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), plan: selected }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Payment setup failed");
      }

      const { checkout_url } = await res.json();
      // Redirect to Stripe's hosted checkout page
      window.location.href = checkout_url;

    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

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
          borderRadius: 24, width: "100%", maxWidth: 560,
          overflow: "hidden",
          boxShadow: "0 32px 80px rgba(124,58,237,0.25)",
        }}
      >
        {/* Header */}
        <div style={{
          background: "linear-gradient(135deg, rgba(124,58,237,0.3), rgba(219,39,119,0.2))",
          padding: "2rem 2rem 1.5rem", textAlign: "center",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}>
          <div style={{ fontSize: "2.5rem", marginBottom: ".5rem" }}>👑</div>
          <h2 style={{ fontSize: "1.6rem", fontWeight: 900, letterSpacing: "-.03em", marginBottom: ".4rem" }}>
            <span className="grad-text">Kazee Premium</span>
          </h2>
          <p style={{ color: "var(--text-muted)", fontSize: ".9rem" }}>
            Unlock 4K, 1080p, high-quality audio and more
          </p>
        </div>

        <div style={{ padding: "1.5rem 2rem 2rem" }}>

          {/* Plans */}
          <div className="plans-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1.5rem" }}>
            {PLANS.map(plan => (
              <div
                key={plan.id}
                onClick={() => setSelected(plan.id)}
                style={{
                  border: selected === plan.id ? "2px solid rgba(124,58,237,0.7)" : "1px solid rgba(255,255,255,0.08)",
                  borderRadius: 14, padding: "1.2rem", cursor: "pointer",
                  background: selected === plan.id ? "rgba(124,58,237,0.12)" : "rgba(255,255,255,0.03)",
                  transition: "all .2s", position: "relative",
                }}
              >
                {plan.badge && (
                  <div style={{
                    position: "absolute", top: -10, right: 10,
                    background: "linear-gradient(135deg, #7c3aed, #db2777)",
                    color: "#fff", fontSize: ".65rem", fontWeight: 800,
                    padding: "2px 8px", borderRadius: 20,
                  }}>{plan.badge}</div>
                )}
                <div style={{ fontWeight: 700, marginBottom: ".3rem" }}>{plan.name}</div>
                <div style={{ fontSize: "1.5rem", fontWeight: 900, marginBottom: ".8rem" }}>
                  <span className="grad-text">{plan.price}</span>
                  <span style={{ fontSize: ".75rem", color: "var(--text-muted)", fontWeight: 400 }}>{plan.period}</span>
                </div>
                <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: ".35rem" }}>
                  {plan.features.map(f => (
                    <li key={f} style={{ fontSize: ".75rem", color: "var(--text-muted)", display: "flex", alignItems: "flex-start", gap: ".4rem" }}>
                      <span style={{ color: "var(--green)", flexShrink: 0 }}>✓</span> {f}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Free vs Premium */}
          <div style={{
            background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)",
            borderRadius: 10, padding: "1rem", marginBottom: "1.5rem",
            display: "grid", gridTemplateColumns: "1fr 1fr", gap: ".5rem",
          }}>
            <div>
              <div style={{ fontSize: ".72rem", color: "var(--text-muted)", fontWeight: 700, marginBottom: ".5rem", textTransform: "uppercase", letterSpacing: ".08em" }}>Free</div>
              {["720p max", "128kbps audio", "No subtitles", "No trimming"].map(f => (
                <div key={f} style={{ fontSize: ".78rem", color: "var(--text-muted)", marginBottom: ".25rem", display: "flex", gap: ".4rem" }}>
                  <span style={{ color: "var(--red)" }}>✗</span> {f}
                </div>
              ))}
            </div>
            <div>
              <div style={{ fontSize: ".72rem", fontWeight: 700, marginBottom: ".5rem", textTransform: "uppercase", letterSpacing: ".08em" }}>
                <span className="grad-text">Premium</span>
              </div>
              {["4K & 1080p", "320kbps audio", "Subtitles", "Duration trim"].map(f => (
                <div key={f} style={{ fontSize: ".78rem", color: "var(--text)", marginBottom: ".25rem", display: "flex", gap: ".4rem" }}>
                  <span style={{ color: "var(--green)" }}>✓</span> {f}
                </div>
              ))}
            </div>
          </div>

          {/* Email input */}
          <label style={{ display: "block", fontSize: ".8rem", color: "var(--text-muted)", marginBottom: ".4rem" }}>
            Your Email Address
          </label>
          <input
            className="focus-ring"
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

          {error && <p style={{ color: "var(--red)", fontSize: ".8rem", marginBottom: ".6rem" }}>{error}</p>}

          {/* Checkout button */}
          <button
            className="btn-primary"
            onClick={handleCheckout}
            disabled={loading}
            style={{ width: "100%", padding: ".8rem", fontSize: "1rem", marginBottom: ".8rem" }}
          >
            {loading ? "Redirecting to Stripe…" : `Subscribe ${selected === "yearly" ? "($29.99/yr)" : "($4.99/mo)"}`}
          </button>

          {/* Security note */}
          <div style={{ textAlign: "center", fontSize: ".72rem", color: "var(--text-muted)", marginBottom: ".8rem", display: "flex", alignItems: "center", justifyContent: "center", gap: ".4rem" }}>
            <span>🔒</span> Secured by Stripe · Cancel anytime
          </div>

          <button
            onClick={onClose}
            style={{
              width: "100%", background: "transparent",
              border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10,
              padding: ".6rem", color: "var(--text-muted)", fontSize: ".85rem", fontWeight: 500,
            }}
          >Maybe later</button>
        </div>
      </div>
    </div>
  );
}
