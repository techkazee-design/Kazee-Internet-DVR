import { useNavigate } from "react-router-dom";

export default function PaymentCancel() {
  const navigate = useNavigate();
  return (
    <div style={{ textAlign: "center", padding: "5rem 2rem" }} className="fade-up">
      <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>😔</div>
      <h1 style={{ fontSize: "1.8rem", fontWeight: 800, marginBottom: ".8rem" }}>Payment Cancelled</h1>
      <p style={{ color: "var(--text-muted)", marginBottom: "2rem" }}>
        No charge was made. You can upgrade anytime.
      </p>
      <button className="btn-primary" onClick={() => navigate("/")} style={{ padding: ".7rem 1.8rem" }}>
        Back to Library
      </button>
    </div>
  );
}
