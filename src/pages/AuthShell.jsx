import { Link } from "react-router-dom";
import { BANDS } from "../api.js";

export default function AuthShell({ title, intro, children }) {
  return (
    <main className="auth">
      <section className="auth-side">
        <h1 className="brand">Airwise</h1>
        <div>
          <p className="auth-pitch">Can you run today? Check the air first.</p>
          <p className="auth-sub">Live pollution readings for any city, in plain language.</p>
        </div>
        <div className="scale" aria-hidden="true">
          {BANDS.map((b) => <span key={b.label} style={{ background: b.color }} />)}
        </div>
      </section>
      <section className="auth-form">
        <h2>{title}</h2>
        <p className="muted">{intro}</p>
        {children}
        <p className="legal muted"><Link to="/privacy">Privacy policy</Link></p>
      </section>
    </main>
  );
}
