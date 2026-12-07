import { Component, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { getAirQuality } from "../api.js";
import "./extras.css";

const LINKS = [
  ["/assistant", "Chat"],
  ["/exercises", "Exercises"],
  ["/hydration", "Hydration"],
  ["/run", "Run planner"],
];

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

function build(c, d) {
  const h = d?.hourly;
  return {
    id: c.id, name: c.name, lat: c.lat, lon: c.lon,
    aqi: d?.current?.us_aqi ?? null,
    pol: d?.current || null,
    hourly: h ? h.time.map((t, i) => ({ time: t, v: h.us_aqi[i] })) : [],
  };
}

// Shows the real error (and where it happened) instead of a blank page. Resets when you change page or city.
class Boundary extends Component {
  state = { err: null, where: "" };
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err, info) { this.setState({ where: (info?.componentStack || "").trim().split("\n").slice(0, 4).join("\n") }); }
  render() {
    if (!this.state.err) return this.props.children;
    const stack = String(this.state.err.stack || "").split("\n").slice(0, 5).join("\n");
    return (
      <div className="panel" role="alert">
        <h3>Something went wrong on this page</h3>
        <p className="sub">{String(this.state.err.message || this.state.err)}</p>
        <div className="row">
          <button className="primary" onClick={() => this.setState({ err: null, where: "" })}>Try again</button>
          <button onClick={() => location.reload()}>Reload</button>
        </div>
        <details style={{ marginTop: 14 }}>
          <summary style={{ cursor: "pointer" }}>Technical details (send me a screenshot of this)</summary>
          <pre style={{ whiteSpace: "pre-wrap", fontSize: ".75rem", color: "#8b93a7", marginTop: 10 }}>{stack}{"\n\n"}{this.state.where}</pre>
        </details>
      </div>
    );
  }
}

export default function ExtrasLayout() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const key = `airwise:cities:${user.uid}`;
  const saved = read(key) || [];
  const [cities, setCities] = useState(() => saved.map((c) => build(c, read("airwise:cache:" + c.id)?.d)));
  const [cityName, setCityName] = useState("");
  const [runMinutes, setRunMinutes] = useState(0);

  // Refresh each saved city's reading in the background
  useEffect(() => {
    let stop = false;
    saved.forEach((c) => {
      getAirQuality(c.lat, c.lon)
        .then((d) => { if (!stop) setCities((cs) => cs.map((x) => (x.id === c.id ? build(c, d) : x))); })
        .catch(() => {});
    });
    return () => { stop = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ready = cities.filter((c) => c.aqi != null);
  const city = ready.find((c) => c.name === cityName) || ready[0];

  return (
    <div style={{ minHeight: "100vh", background: "#0b0e14", padding: "24px 24px 0" }}>
      <div className="aw">
        <div className="row" style={{ marginBottom: 20, justifyContent: "space-between" }}>
          <Link to="/" style={{ color: "#f2f4f8", textDecoration: "none", fontWeight: 600 }}>← Dashboard</Link>
          {ready.length > 0 && (
            <label className="row" style={{ gap: 8 }}>City
              <select value={city?.name} onChange={(e) => setCityName(e.target.value)} style={{ width: "auto" }}>
                {ready.map((c) => <option key={c.id}>{c.name}</option>)}
              </select>
            </label>
          )}
        </div>
        <nav className="aw-tabs">
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to}>
              {({ isActive }) => <button aria-selected={isActive} tabIndex={-1}>{label}</button>}
            </NavLink>
          ))}
        </nav>
        {saved.length === 0 ? (
          <div className="panel">Save a city on the dashboard first (tap "Save this city"), then come back. These pages use your saved cities' air readings.</div>
        ) : !city ? (
          <div className="panel">Loading your cities' air readings…</div>
        ) : (
          <Boundary key={pathname + "|" + (city?.name || "")}><Outlet context={{ cities: ready, city, runMinutes, setRunMinutes }} /></Boundary>
        )}
      </div>
    </div>
  );
}
