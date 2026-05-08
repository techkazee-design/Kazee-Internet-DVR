import { NavLink } from "react-router-dom";

const styles = {
  nav: {
    background: "var(--surface)",
    borderBottom: "1px solid var(--border)",
    padding: "0 1.5rem",
    display: "flex",
    alignItems: "center",
    gap: "2rem",
    height: 56,
  },
  brand: {
    fontWeight: 700,
    fontSize: "1.2rem",
    color: "var(--accent)",
    textDecoration: "none",
    display: "flex",
    alignItems: "center",
    gap: ".4rem",
  },
  link: {
    color: "var(--text-muted)",
    fontWeight: 500,
    fontSize: ".95rem",
    padding: "4px 0",
    borderBottom: "2px solid transparent",
    transition: "color .2s, border-color .2s",
    textDecoration: "none",
  },
  activeLink: {
    color: "var(--text)",
    borderBottom: "2px solid var(--accent)",
  },
};

export default function Navbar() {
  return (
    <nav style={styles.nav}>
      <a href="/" style={styles.brand}>📼 Internet DVR</a>
      <NavLink
        to="/"
        end
        style={({ isActive }) => ({ ...styles.link, ...(isActive ? styles.activeLink : {}) })}
      >
        Library
      </NavLink>
      <NavLink
        to="/download"
        style={({ isActive }) => ({ ...styles.link, ...(isActive ? styles.activeLink : {}) })}
      >
        + Download
      </NavLink>
    </nav>
  );
}
