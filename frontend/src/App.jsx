import { Routes, Route } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import Dashboard from "./pages/Dashboard";
import Download from "./pages/Download";
import SearchHub from "./pages/SearchHub";
import RecordingDetail from "./pages/RecordingDetail";

export default function App() {
  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      <Sidebar />
      <div style={{
        flex: 1,
        marginLeft: "var(--sidebar-w)",
        display: "flex",
        flexDirection: "column",
        minHeight: "100vh",
      }}>
        <main style={{
          flex: 1,
          padding: "2.5rem 2rem",
          maxWidth: 1200,
          width: "100%",
          margin: "0 auto",
        }}>
          <Routes>
            <Route path="/"               element={<Dashboard />} />
            <Route path="/search"         element={<SearchHub />} />
            <Route path="/download"       element={<Download />} />
            <Route path="/recordings/:id" element={<RecordingDetail />} />
          </Routes>
        </main>
        <footer style={{
          textAlign: "center",
          padding: ".8rem",
          color: "var(--text-muted)",
          fontSize: ".75rem",
          borderTop: "1px solid var(--border)",
        }}>
          © 2026 Kazee Internet DVR — All rights reserved
        </footer>
      </div>
    </div>
  );
}
