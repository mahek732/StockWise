import React, { useState, useEffect } from "react";

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any>(() => {
    try { return JSON.parse(localStorage.getItem("sw_user") || "null"); } catch { return null; }
  });
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const origFetch = window.fetch;
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const saved = JSON.parse(localStorage.getItem("sw_user") || "null");
      const headers = new Headers(init?.headers || {});
      if (saved?.role) headers.set("X-User-Role", saved.role);
      return origFetch(input, { ...init, headers });
    };
    return () => { window.fetch = origFetch; };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const base = (import.meta as any).env?.VITE_API_BASE_URL || "http://localhost:8080/api";
      const res = await fetch(`${base}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) throw new Error(await res.text() || "Login failed");
      const data = await res.json();
      localStorage.setItem("sw_user", JSON.stringify(data));
      setUser(data);
    } catch (err: any) {
      setError(err.message || "Invalid credentials");
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("sw_user");
    setUser(null);
  };

  if (!user) {
    return (
      <div style={{ minHeight: "100vh", background: "#0b0d14", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "system-ui, sans-serif", padding: 16 }}>
        <form onSubmit={handleLogin} style={{ width: "100%", maxWidth: 380, background: "#131722", border: "1px solid #262c3f", borderRadius: 16, padding: 28, boxShadow: "0 20px 50px rgba(0,0,0,0.5)" }}>
          <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>StockWise Login</div>
          <div style={{ fontSize: 13, color: "#8e98b3", marginBottom: 20 }}>Sign in with your MySQL staff account</div>
          {error && <div style={{ background: "rgba(239,68,68,0.15)", border: "1px solid #ef4444", color: "#fca5a5", padding: "8px 12px", borderRadius: 8, fontSize: 13, marginBottom: 14 }}>{error}</div>}
          <label style={{ display: "block", fontSize: 12, color: "#9ca3af", marginBottom: 6 }}>Username</label>
          <input value={username} onChange={e => setUsername(e.target.value)} style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #2d354d", background: "#0b0d14", color: "#fff", marginBottom: 14, boxSizing: "border-box" }} required />
          <label style={{ display: "block", fontSize: 12, color: "#9ca3af", marginBottom: 6 }}>Password</label>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #2d354d", background: "#0b0d14", color: "#fff", marginBottom: 18, boxSizing: "border-box" }} required />
          <button type="submit" disabled={loading} style={{ width: "100%", padding: "11px", borderRadius: 8, border: "none", background: "#10b981", color: "#052e16", fontWeight: 700, cursor: "pointer", fontSize: 14 }}>
            {loading ? "Signing in..." : "Sign In"}
          </button>
          <div style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid #22283a", fontSize: 12, color: "#8e98b3", display: "flex", justifyContent: "space-between" }}>
            <span style={{ cursor: "pointer", textDecoration: "underline" }} onClick={() => { setUsername("admin"); setPassword("admin123"); }}>Fill Admin</span>
            <span style={{ cursor: "pointer", textDecoration: "underline" }} onClick={() => { setUsername("cashier"); setPassword("cashier123"); }}>Fill Cashier</span>
          </div>
        </form>
      </div>
    );
  }

  return (
    <>
      <div style={{ background: "#111521", borderBottom: "1px solid #23293d", padding: "8px 20px", display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: "system-ui, sans-serif", fontSize: 13, color: "#d1d5db" }}>
        <div>
          Signed in as <strong style={{ color: "#fff" }}>{user.fullName}</strong>{" "}
          <span style={{ marginLeft: 8, padding: "2px 8px", borderRadius: 999, fontSize: 11, fontWeight: 700, background: user.role === "ADMIN" ? "rgba(16,185,129,0.2)" : "rgba(59,130,246,0.2)", color: user.role === "ADMIN" ? "#34d399" : "#60a5fa" }}>{user.role}</span>
        </div>
        <button onClick={logout} style={{ background: "#1f2638", border: "1px solid #323c57", color: "#f3f4f6", padding: "4px 12px", borderRadius: 6, cursor: "pointer", fontSize: 12 }}>Logout</button>
      </div>
      {children}
    </>
  );
}
