import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth, friendlyError } from "../AuthContext.jsx";
import AuthShell from "./AuthShell.jsx";

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ email: "", pw: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [showPw, setShowPw] = useState(false);

  if (user) return <Navigate to="/" replace />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setErr(""); setBusy(true);
    try { await login(f.email, f.pw); nav("/"); } catch (x) { setErr(friendlyError(x)); } finally { setBusy(false); }
  }

  return (
    <AuthShell title="Log in" intro="Welcome back.">
      <form onSubmit={submit} autoComplete="off">
        <label>Email<input required type="email" name="airwise-email" value={f.email} onChange={set("email")} autoComplete="off" readOnly={!unlocked} onFocus={() => setUnlocked(true)} /></label>
        <label>Password
          <div className="pw">
            <input required type={showPw ? "text" : "password"} name="airwise-pw" value={f.pw} onChange={set("pw")} autoComplete="new-password" readOnly={!unlocked} onFocus={() => setUnlocked(true)} />
            <button type="button" className="pw-toggle" onClick={() => setShowPw((s) => !s)} aria-pressed={showPw} aria-label={showPw ? "Hide password" : "Show password"}>{showPw ? "Hide" : "Show"}</button>
          </div>
        </label>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="primary wide" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
      </form>
      <p className="muted">New here? <Link to="/signup">Create an account</Link></p>
    </AuthShell>
  );
}