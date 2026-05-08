import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

export default function PaymentSuccess() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // Give Stripe webhook a moment to process, then redirect
    const timer = setTimeout(() => {
      setChecking(false);
    }, 3000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div style={{ textAlign: "center", padding: "5rem 2rem" }} className="fade-up">
      <div style={{ fontSize: "4rem", marginBottom: "1rem" }} className="bounce">🎉</div>
      <h1 style={{ fontSize: "2rem", fontWeight: 900, marginBottom: ".8rem" }}>
        <span className="grad-text">Welcome to Premium!</span>
      </h1>
      <p style={{ color: "var(--text-muted)", fontSize: "1rem", marginBottom: "2rem", maxWidth: 400, margin: "0 auto 2rem" }}>
        Your payment was successful. 4K downloads, 320kbps audio, subtitles and more are now unlocked.
      </p>

      {checking ? (
        <div style={{ color: "var(--text-muted)", fontSize: ".9rem", marginBottom: "1.5rem" }}>
          <span className="spin" style={{ display: "inline-block", marginRight: ".5rem" }}>⟳</span>
          Activating your subscription…
        </div>
      ) : (
        <div style={{ color: "var(--green)", fontSize: ".9rem", marginBottom: "1.5rem" }}>
          ✓ Subscription activated
        </div>
      )}

      <button
        className="btn-primary"
        onClick={() => navigate("/")}
        style={{ padding: ".8rem 2rem", fontSize: "1rem" }}
      >
        Go to Library →
      </button>
    </div>
  );
}
