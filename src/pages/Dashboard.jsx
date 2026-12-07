import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../AuthContext.jsx";
import { searchCities, getAirQuality, bandFor, BANDS } from "../api.js";
import { Link } from "react-router-dom";
import { useCountUp } from "../hooks/UseCountUp.js";
import { aqiTheme } from "../utils/aqiTheme.js";
import ExtrasNav from "../extras/ExtrasNav.jsx";

// max = where the bar is full. who = WHO guideline (µg/m³; ozone uses the 8-hour value).
const POLLUTANTS = [
  { key: "pm2_5", label: "PM2.5", max: 150, who: 15, full: "Particulate matter, 2.5 micrometres or smaller", info: "Tiny enough to reach deep into your lungs and blood.", why: "fine smoke and dust from traffic, generators and burning" },
  { key: "pm10", label: "PM10", max: 300, who: 45, full: "Particulate matter, 10 micrometres or smaller", info: "Dust that irritates your nose, throat and lungs.", why: "coarse dust and road dirt" },
  { key: "ozone", label: "Ozone", max: 240, who: 100, full: "Ground-level ozone", info: "Can cause coughing and chest tightness, worst in afternoon sun.", why: "sunlight reacting with exhaust fumes" },
  { key: "nitrogen_dioxide", label: "NO₂", max: 200, who: 25, full: "Nitrogen dioxide", info: "Irritates airways. Comes mostly from traffic and generators.", why: "vehicle and generator exhaust" },
];
// [icon, label, highest AQI that still counts as a good hour]
const ACTIVITIES = { run: ["🏃", "Run", 60], walk: ["🚶", "Walk", 100], play: ["⚽", "Kids' play", 50] };
const readCache = (id) => { try { return JSON.parse(localStorage.getItem("airwise:cache:" + id)); } catch { return null; } };
const writeCache = (id, d) => { try { localStorage.setItem("airwise:cache:" + id, JSON.stringify({ d, at: Date.now() })); } catch {} };
const ls = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

const prefersDark = () => window.matchMedia?.("(prefers-color-scheme: dark)").matches;

function Skeleton() {
  return (
    <div className="skeleton" aria-hidden="true">
      <div className="sk sk-s" /><div className="sk sk-xl" /><div className="sk sk-m" /><div className="sk sk-l" />
    </div>
  );
}

export default function Dashboard() {
  const { user, logout, deleteAccount } = useAuth();
  const key = `airwise:cities:${user.uid}`;
  const [saved, setSaved] = useState(() => {
    try {
      const own = JSON.parse(localStorage.getItem(key));
      if (own) return own;
      // The first account on this device adopts cities saved before accounts existed
      const legacy = localStorage.getItem("airwise:cities");
      if (legacy) { localStorage.removeItem("airwise:cities"); return JSON.parse(legacy); }
    } catch {}
    return [];
  });
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [active, setActive] = useState(saved[0] || null);
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [retry, setRetry] = useState(0);
  const [updated, setUpdated] = useState(null);
  const [sel, setSel] = useState(null);
  const [act, setAct] = useState(() => (ACTIVITIES[ls("airwise:act")] ? ls("airwise:act") : "run"));
  const [sens, setSens] = useState(() => ls("airwise:sens") === "1");
  const [offlineAt, setOfflineAt] = useState(null);
  const [badges, setBadges] = useState({});
  const menuRef = useRef(null);
  const [dark, setDark] = useState(() => {
    try {
      const t = localStorage.getItem("airwise:theme");
      return t ? t === "dark" : prefersDark();
    } catch { return false; }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try { localStorage.setItem("airwise:theme", dark ? "dark" : "light"); } catch {}
  }, [dark]);

  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(saved)); } catch {} }, [saved, key]);

  // Close the account menu when tapping outside it or pressing Escape
  useEffect(() => {
    const close = (e) => {
      const m = menuRef.current;
      if (m?.open && (e.type === "keydown" ? e.key === "Escape" : !m.contains(e.target))) m.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
  }, []);

  // Load the reading. Keeps the old data on screen while refreshing.
  useEffect(() => {
    if (!active) return;
    let stop = false;
    setStatus(""); setSel(null);
    if (retry === 0 || !data) setLoading(true); else setRefreshing(true);
    getAirQuality(active.lat, active.lon)
      .then((d) => { if (!stop) { setData(d); setUpdated(new Date()); setOfflineAt(null); writeCache(active.id, d); } })
      .catch(() => {
        if (stop) return;
        const c = readCache(active.id);
        if (c) { setData(c.d); setOfflineAt(c.at); }
        else setStatus("Couldn't load air quality. Check your connection, then tap Retry.");
      })
      .finally(() => { if (!stop) { setLoading(false); setRefreshing(false); } });
    return () => { stop = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, retry]);

  useEffect(() => { try { localStorage.setItem("airwise:act", act); localStorage.setItem("airwise:sens", sens ? "1" : "0"); } catch {} }, [act, sens]);

  // Keep a live AQI badge on every saved city (cached first, then refreshed)
  useEffect(() => {
    let stop = false;
    saved.forEach((c) => {
      const cached = readCache(c.id);
      if (cached) setBadges((b) => ({ ...b, [c.id]: cached.d.current?.us_aqi }));
      getAirQuality(c.lat, c.lon)
        .then((d) => { writeCache(c.id, d); if (!stop) setBadges((b) => ({ ...b, [c.id]: d.current?.us_aqi })); })
        .catch(() => {});
    });
    return () => { stop = true; };
  }, [saved, retry]);

  // Refresh quietly every 10 minutes while the tab is visible
  useEffect(() => {
    const id = setInterval(() => { if (!document.hidden) setRetry((n) => n + 1); }, 600000);
    return () => clearInterval(id);
  }, []);

  function changeCity(c) { setData(null); setRetry(0); setActive(c); }

  async function search(e) {
    e.preventDefault();
    if (!q.trim()) return;
    setStatus("Searching…");
    try {
      const r = await searchCities(q.trim());
      setResults(r); setStatus(r.length ? "" : "No city found. Try a different spelling.");
    } catch { setStatus("Search failed. Check your connection and try again."); }
  }

  function useMyLocation() {
    if (!navigator.geolocation) return setStatus("This device can't share its location. Search for a city instead.");
    setStatus("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      (p) => { setStatus(""); pick({ id: "mylocation", name: "My location", country: "", lat: p.coords.latitude, lon: p.coords.longitude }); },
      () => setStatus("Location access was denied. Search for a city instead."),
      { timeout: 10000 }
    );
  }

  const pick = (c) => { changeCity(c); setResults([]); setQ(""); };
  const isSaved = active && saved.some((c) => c.id === active.id);
  const toggleSave = () => setSaved(isSaved ? saved.filter((c) => c.id !== active.id) : [...saved, active]);
  const label = (c) => (c.country ? `${c.name}, ${c.country}` : c.name);

  const aqi = data?.current?.us_aqi;
  const band = data ? bandFor(aqi) : null;
  // aqi can be null (no data). Don't show "Good" tips for a missing reading.
  const theme = data && aqi != null ? aqiTheme(aqi) : null;
  const shown = useCountUp(aqi == null ? 0 : Math.round(aqi));
  const markerPos = (Math.min(shown, 300) / 300) * 100;

  const next24 = useMemo(() => {
    if (!data) return [];
    const { time, us_aqi } = data.hourly;
    const start = Math.max(0, time.findIndex((t) => t >= data.current.time));
    return time.slice(start, start + 24).map((t, i) => ({ t: t.slice(11, 16), v: us_aqi[start + i] })).filter((p) => p.v != null);
  }, [data]);

  const name = user.displayName || user.email || "?";

  async function removeAccount() {
    if (!window.confirm("Delete your account and saved cities from this device?")) return;
    try { localStorage.removeItem(key); } catch {}
    await deleteAccount();
  }

  function clearData() {
    if (!window.confirm("Clear all saved cities from this device?")) return;
    setSaved([]); setActive(null); setData(null);
    if (menuRef.current) menuRef.current.open = false;
  }

  const cutoff = ACTIVITIES[act][2] * (sens ? 0.6 : 1);
  const wins = [];
  next24.forEach((p, i) => {
    if (p.v > cutoff) return;
    const w = wins[wins.length - 1];
    if (w && w.end === i - 1) { w.end = i; w.to = p.t; } else wins.push({ end: i, from: p.t, to: p.t });
  });
  const top = data ? POLLUTANTS.map((p) => ({ ...p, r: (data.current[p.key] ?? 0) / p.who })).sort((a, b) => b.r - a.r)[0] : null;

  async function share() {
    const text = `${label(active)} air quality: AQI ${Math.round(aqi)} (${band.label}). Checked on Airwise.`;
    try {
      if (navigator.share) await navigator.share({ text, url: location.origin });
      else { await navigator.clipboard.writeText(text); setStatus("Copied to clipboard."); }
    } catch {}
  }

  const best = next24.length ? next24.reduce((a, b) => (b.v < a.v ? b : a)) : null;
  const picked = sel != null ? next24[sel] : null;

  return (
    <div className="page" style={band ? { "--band": band.color, "--fg": band.fg } : undefined}>
      <div className="blob" aria-hidden="true" />
      <div className="app">
        <header>
          <h1 className="brand">
            <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true">
              <circle cx="14" cy="14" r="13" fill="var(--blue)" />
              <path d="M6 12h9a3 3 0 1 0-3-3M6 17h13a3 3 0 1 1-3 3" stroke="var(--lime)" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            </svg>
            Airwise
          </h1>
          <div className="head-actions">
            <button type="button" className={refreshing ? "icon-btn spin" : "icon-btn"} onClick={() => setRetry((n) => n + 1)} disabled={!active} aria-label="Refresh reading"><span aria-hidden="true">↻</span></button>
            <button type="button" className="icon-btn" onClick={() => setDark((d) => !d)} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}>{dark ? "☀️" : "🌙"}</button>
            <details className="menu" ref={menuRef}>
              <summary className="avatar" aria-label="Account menu">{name[0].toUpperCase()}</summary>
              <div className="menu-panel">
                <p className="menu-name">{name}</p>
                <button onClick={logout}>Log out</button>
                <button onClick={clearData}>Clear saved cities</button>
              </div>
            </details>
          </div>
        </header>

        <form className="search" onSubmit={search}>
          <input aria-label="Search for a city" placeholder="Search a city, e.g. Lagos" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="primary">Search</button>
          <button type="button" className="ghost" onClick={useMyLocation}>📍 Use my location</button>
        </form>
        {results.length > 0 && (
          <ul className="results">
            {results.map((c) => (
              <li key={c.id}><button onClick={() => pick(c)}>{c.name}{c.admin ? `, ${c.admin}` : ""}, {c.country}</button></li>
            ))}
          </ul>
        )}
        {status && (
          <p className="muted" role="status">
            {status} {status.startsWith("Couldn't") && <button className="link" onClick={() => setRetry((n) => n + 1)}>Retry</button>}
          </p>
        )}

        {saved.length > 0 && (
          <nav className="chips" aria-label="Saved cities">
            {saved.map((c) => {
              const on = active?.id === c.id;
              return (
                <button key={c.id} className={on ? "chip on" : "chip"} aria-pressed={on} onClick={() => !on && changeCity(c)}>
                  {badges[c.id] != null && <span className="dot" style={{ background: bandFor(badges[c.id]).color }} />}
                  {c.name}
                  {badges[c.id] != null && <b className="badge" aria-label={`AQI ${Math.round(badges[c.id])}`}>{Math.round(badges[c.id])}</b>}
                </button>
              );
            })}
          </nav>
        )}

        <ExtrasNav />

        {!active && (
          <div className="empty"><b aria-hidden="true">🌤️</b>Search for a city, or tap Use my location, to see the air quality right now.</div>
        )}

        {loading && !data && <Skeleton />}

        {active && data && (
          <div className="dash">
            <section className="reading">
              <p className="city">{label(active)}</p>
              {offlineAt ? <p className="updated">📴 Offline. Showing the reading from {new Date(offlineAt).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
                : updated && <p className="updated">Updated {updated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>}
              <p className="aqi">{aqi == null ? "–" : shown}</p>
              <p className="pill"><span aria-hidden="true">{theme ? theme.emoji : "❔"}</span> {band.label}</p>

              <div className="gauge" role="img" aria-label={`Air quality index ${aqi == null ? "unknown" : Math.round(aqi)} on a scale of 0 to 300`}>
                {aqi != null && <i style={{ left: `${markerPos}%` }} />}
              </div>

              <details className="legend">
                <summary>What do the colours mean?</summary>
                <ul>{BANDS.map((b) => <li key={b.label}><span className="dot" style={{ background: b.color }} /> {b.label} <span>up to {b.max > 999 ? 500 : b.max}</span></li>)}</ul>
              </details>

              <p className="advice">{band.advice}</p>
              {sens && aqi > 50 && <p className="advice">Sensitive mode: take it easy, even moderate air can bother you.</p>}
              {top && top.r > 1 && <p className="small">Main driver: <strong>{top.label}</strong> is {top.r.toFixed(1)}× the WHO guideline ({top.why}).</p>}
              {theme && (
                <ul className="tips">
                  {theme.tips.map(([icon, title, text]) => (
                    <li key={title}><span aria-hidden="true">{icon}</span><span><strong>{title}.</strong> {text}</span></li>
                  ))}
                </ul>
              )}
              <div className="actions">
                <button className="toggle" onClick={toggleSave}>{isSaved ? "★ Saved · tap to remove" : "☆ Save this city"}</button>
                <button className="toggle" onClick={share}>Share</button>
              </div>
              <p className="small note">Modeled estimate, not a ground sensor. Local sources like generators can make the air near you worse.</p>
            </section>

            <div className="side">
              <section className="card">
                <h3>What's in the air</h3>
                {POLLUTANTS.map(({ key: k, label: l, max, who, full, info }) => {
                  const v = data.current[k];
                  return (
                    <div className="pol" key={k}>
                      <div className="pol-top"><span>{l}{v != null && v > who && <small className="over"> above WHO</small>}</span><strong>{v == null ? "–" : Math.round(v)}</strong></div>
                      <p className="pol-info small muted"><strong>{full}.</strong> {info}</p>
                      <div className="pol-track"><div className="pol-fill" style={{ width: `${v == null ? 0 : Math.min(v / max, 1) * 100}%` }} /><i className="who" style={{ left: `${(who / max) * 100}%` }} title="WHO guideline" /></div>
                    </div>
                  );
                })}
                <p className="muted small">Micrograms per cubic metre (µg/m³). The line on each bar is the WHO guideline.</p>
              </section>

              {next24.length > 0 && (
                <section className="card">
                  <h3>Best time to go out</h3>
                  <div className="seg" role="group" aria-label="Activity">
                    {Object.entries(ACTIVITIES).map(([k, [i, l]]) => (
                      <button key={k} type="button" aria-pressed={act === k} className={act === k ? "on" : ""} onClick={() => setAct(k)}>{i} {l}</button>
                    ))}
                  </div>
                  <label className="switch"><input type="checkbox" checked={sens} onChange={(e) => setSens(e.target.checked)} /> I'm sensitive (asthma, child, older adult)</label>
                  <p className="readout" role="status">
                    {wins.length ? `Good windows: ${wins.slice(0, 2).map((w) => (w.from === w.to ? w.from : `${w.from}–${w.to}`)).join(", ")}` : "No good window in the next 24 hours."}
                  </p>
                  <p className="muted small">Counts hours with AQI {Math.round(cutoff)} or lower.</p>
                </section>
              )}

              {next24.length > 0 && (
                <section className="card">
                  <h3>Next 24 hours</h3>
                  <p className="readout" role="status">
                    {picked ? `${picked.t} · AQI ${Math.round(picked.v)} · ${bandFor(picked.v).label}` : "Tap a bar to see the hour."}
                  </p>
                  <div className="bars" role="group" aria-label="Forecast air quality index for the next 24 hours">
                    {next24.map((p, i) => (
                      <button key={i} type="button" className={sel === i ? "bar sel" : "bar"} aria-label={`${p.t}: AQI ${Math.round(p.v)}`} onClick={() => setSel(sel === i ? null : i)}>
                        <span style={{ height: `${Math.min(100, (p.v / 200) * 100)}%`, background: bandFor(p.v).color }} />
                        <em>{i % 6 === 0 ? p.t : ""}</em>
                      </button>
                    ))}
                  </div>
                  <p className="muted small">Bar height is the AQI. Lower is better.</p>
                  {best && <p className="small"><strong>Cleanest hour:</strong> {best.t} (AQI {Math.round(best.v)})</p>}
                </section>
              )}
            </div>
          </div>
        )}

        <footer className="muted small">
          <p>Data: Open-Meteo Air Quality API. AQI follows the US EPA scale.</p>
          <p><Link to="/privacy">Privacy policy</Link> · <button className="link danger" onClick={removeAccount}>Delete my account</button></p>
        </footer>
      </div>
    </div>
  );
}