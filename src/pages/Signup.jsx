import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth, friendlyError } from "../AuthContext.jsx";
import AuthShell from "./AuthShell.jsx";

export default function Signup() {
  const { user, signup } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", email: "", pw: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);

  if (user) return <Navigate to="/" replace />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setErr(""); setBusy(true);
    try { await signup(f.name, f.email, f.pw); nav("/"); } catch (x) { setErr(friendlyError(x)); } finally { setBusy(false); }
  }

  return (
    <AuthShell title="Create your account" intro="Save the cities you care about and check them in one tap. Your account stays on this device.">
      <form onSubmit={submit}>
        <label>Name<input required value={f.name} onChange={set("name")} autoComplete="name" /></label>
        <label>Email<input required type="email" value={f.email} onChange={set("email")} autoComplete="email" /></label>
        <label>Password
          <div className="pw">
            <input required type={showPw ? "text" : "password"} minLength={8} value={f.pw} onChange={set("pw")} autoComplete="new-password" />
            <button type="button" className="pw-toggle" onClick={() => setShowPw((s) => !s)} aria-pressed={showPw} aria-label={showPw ? "Hide password" : "Show password"}>{showPw ? "Hide" : "Show"}</button>
          </div>
        </label>
        <p className="muted small">At least 8 characters.</p>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="primary wide" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
      </form>
      <p className="muted">Already have an account? <Link to="/login">Log in</Link></p>
    </AuthShell>
  );
}