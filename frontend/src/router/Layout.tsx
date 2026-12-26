import { NavLink, Outlet } from "react-router-dom";

const linkStyle = ({ isActive }: { isActive: boolean }) => ({
  fontWeight: isActive ? 700 : 400,
});

export default function Layout() {
  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: 24 }}>
      <h1>OfferReady</h1>
      <nav style={{ display: "flex", gap: 16, marginBottom: 24 }}>
        <NavLink to="/resume" style={linkStyle}>
          简历核对
        </NavLink>
        <NavLink to="/interview" style={linkStyle}>
          面试流程
        </NavLink>
      </nav>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
