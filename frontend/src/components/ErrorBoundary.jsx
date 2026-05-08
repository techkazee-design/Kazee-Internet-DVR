import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error: error.message || String(error) };
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{
          minHeight: "100vh", display: "flex", alignItems: "center",
          justifyContent: "center", background: "#080810", color: "#f1f1f8",
          flexDirection: "column", gap: "1rem", padding: "2rem", textAlign: "center",
        }}>
          <div style={{ fontSize: "3rem" }}>⚠️</div>
          <h2 style={{ fontSize: "1.4rem", fontWeight: 700 }}>Something went wrong</h2>
          <pre style={{
            background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: 10, padding: "1rem", fontSize: ".8rem", color: "#ff6b6b",
            maxWidth: 600, overflowX: "auto", textAlign: "left",
          }}>{this.state.error}</pre>
          <button
            onClick={() => window.location.reload()}
            style={{
              background: "linear-gradient(135deg, #7c3aed, #db2777)",
              color: "#fff", border: "none", borderRadius: 10,
              padding: ".7rem 1.6rem", fontWeight: 700, cursor: "pointer",
            }}
          >Reload Page</button>
        </div>
      );
    }
    return this.props.children;
  }
}
