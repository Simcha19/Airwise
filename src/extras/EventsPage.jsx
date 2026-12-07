import { Component, useEffect, useMemo, useState } from "react";
import EventMap from "./EventMap";
import EventTracker from "./EventTracker";
import { DISTANCES, PACES, EVENT_KINDS, assessEvent, eventSpec, startOptions, fmtDur } from "./aqi";

const KEY = "airwise:marathons";

// If the map ever fails, only the map is replaced by a message. The rest of the page keeps working.
class MapBoundary extends Component {
  state = { err: null };
  static getDerivedStateFromError(err) { return { err }; }
  render() {
    if (!this.state.err) return this.props.children;
    const stack = String(this.state.err.stack || "").split("\n").slice(0, 5).join("\n");
    return (
      <div className="panel" role="alert" style={{ minHeight: 200 }}>
        <h3>The map couldn't load</h3>
        <p className="sub">{String(this.state.err.message || this.state.err)}. Your events and the time check below still work.</p>
        <button onClick={() => this.setState({ err: null })}>Try the map again</button>
        <details style={{ marginTop: 12 }}>
          <summary style={{ cursor: "pointer" }}>Technical details (send me a screenshot of this)</summary>
          <pre style={{ whiteSpace: "pre-wrap", fontSize: ".75rem", color: "#8b93a7", marginTop: 10 }}>{stack}</pre>
        </details>
      </div>
    );
  }
}
const t12 = (h) => `${h % 12 || 12} ${h % 24 < 12 ? "am" : "pm"}`;
const at = (days, h) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, 0, 0, 0); return d.toISOString(); };
const CHIP = { ok: "Good to go", caution: "Go with care", avoid: "Not recommended", unknown: "No reading" };
const DURS = [60, 120, 180, 240, 360];

const examples = (c) => {
  const id = Date.now();
  return [
    { id: id + 1, title: "Example: 10K fun run", kind: "race", distance: "10K", pace: "steady", when: at(1, 6), lat: c.lat + 0.012, lng: c.lon + 0.01 },
    { id: id + 2, title: "Example: weekend football match", kind: "match", when: at(2, 16), lat: c.lat - 0.01, lng: c.lon + 0.014 },
    { id: id + 3, title: "Example: community street fair", kind: "market", when: at(3, 10), lat: c.lat + 0.006, lng: c.lon - 0.012 },
  ].map((e) => ({ ...e, city: c.name }));
};

export default function EventsPage({ cities, city: cityProp }) {
  const city = cityProp || cities[0]; // fall back if an older ExtrasPages.jsx doesn't pass the city
  const [events, setEvents] = useState(() => {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(s)) return s; } catch {}
    return [];
  });
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(events)); } catch {} }, [events]);

  const [selectedId, setSelectedId] = useState(null);
  const [preview, setPreview] = useState(null);
  const [userPos, setUserPos] = useState(null);
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState({ title: "", when: "", kind: "market", distance: "10K", pace: "steady", durMin: 180, pos: null });

  const local = useMemo(() => events.filter((e) => e.city === city.name).sort((a, b) => new Date(a.when) - new Date(b.when)), [events, city.name]);
  const sel = local.find((e) => e.id === selectedId) || local[0];
  useEffect(() => { setPreview(null); }, [sel?.id, sel?.when]);

  const assess = (e) => assessEvent(cities.find((c) => c.name === e.city) || city, e);
  const opts = useMemo(() => (sel ? startOptions(city, sel) : []), [sel, city]);
  const plannedH = sel ? new Date(sel.when).getHours() : 0;
  const showH = preview ?? plannedH;
  const cur = opts.find((o) => o.h === showH);
  const selAssess = sel ? assess(sel) : null;
  const spec = sel ? eventSpec(sel) : null;
  const span = spec ? Math.max(1, Math.ceil(spec.dur / 60)) : 1;
  const bestOpt = opts.length ? opts.reduce((a, o) => (o.avg < a.avg ? o : a)) : null;
  const axisMax = spec ? Math.max(100, Math.ceil(Math.max(...opts.map((o) => o.avg), spec.limit + 50) / 50) * 50) : 100;
  const startIdx = opts.findIndex((o) => o.h === showH);

  function add() {
    if (!draft.title || !draft.when) return;
    const pos = draft.pos || { lat: city.lat, lng: city.lon };
    const e = { id: Date.now(), title: draft.title, city: city.name, when: new Date(draft.when).toISOString(), kind: draft.kind, ...pos };
    if (draft.kind === "race") { e.distance = draft.distance; e.pace = draft.pace; } else e.durMin = draft.durMin;
    setEvents((es) => [...es, e]);
    setSelectedId(e.id);
    setDraft({ ...draft, title: "", when: "", pos: null });
    setPicking(false);
  }
  const remove = (id) => { setEvents((es) => es.filter((e) => e.id !== id)); if (selectedId === id) setSelectedId(null); };
  const moveTo = (iso) => setEvents((es) => es.map((e) => (e.id === sel.id ? { ...e, when: iso } : e)));

  return (
    <section className="aw">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <h2>Events in {city.name}</h2>
          <p className="sub" style={{ margin: 0 }}>See what's happening around {city.name} and check whether each event would be okay at different times of the day. This is general guidance, not medical advice.</p>
        </div>
        <span className="chip">Air in {city.name} now: AQI {Math.round(city.aqi)}</span>
      </div>

      <div className="grid2" style={{ marginTop: 20 }}>
        <div>
          <MapBoundary key={city.name}><EventMap city={city} events={local} assess={assess} selectedId={sel?.id} onSelect={setSelectedId} userPos={userPos} picking={picking} onPick={(p) => { setDraft((d) => ({ ...d, pos: p })); setPicking(false); }} draftPos={draft.pos} /></MapBoundary>
          <div className="row" style={{ marginTop: 12 }}>
            <button onClick={() => navigator.geolocation?.getCurrentPosition((p) => setUserPos({ lat: p.coords.latitude, lng: p.coords.longitude }))}>Show my location</button>
            {sel && (
              <a href={`https://www.google.com/maps/dir/?api=1&destination=${sel.lat},${sel.lng}${userPos ? `&origin=${userPos.lat},${userPos.lng}` : ""}`} target="_blank" rel="noreferrer">
                <button>Get directions</button>
              </a>
            )}
          </div>
        </div>

        <div>
          {local.length === 0 ? (
            <div className="panel">
              <h3>No events here yet</h3>
              <p className="sub">Airwise doesn't have a live events feed yet, so add the events you know about in {city.name}. Or start with examples to see how it works.</p>
              <button className="primary" onClick={() => setEvents((es) => [...es, ...examples(city)])}>Add example events</button>
            </div>
          ) : local.map((e) => {
            const a = assess(e), k = EVENT_KINDS[e.kind || "race"];
            return (
              <div key={e.id} style={{ position: "relative" }}>
                <button className="ev" aria-current={e.id === sel?.id} onClick={() => setSelectedId(e.id)}>
                  <b><span aria-hidden="true">{k.icon}</span> {e.title}</b>
                  <div className="sub" style={{ margin: "2px 0 8px" }}>
                    {new Date(e.when).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })} · about {fmtDur(a.dur)}{e.distance ? ` · ${e.distance}` : ""}
                  </div>
                  <span className="chip" style={{ color: a.v.color, borderColor: a.v.color }}>{CHIP[a.v.level]}</span>
                  {a.st && <span className="sub" style={{ marginLeft: 10 }}>avg air score {a.st.avg}</span>}
                </button>
                <button onClick={() => remove(e.id)} aria-label={`Remove ${e.title}`} style={{ position: "absolute", top: 10, right: 10, padding: "2px 8px" }}>×</button>
              </div>
            );
          })}
          <details className="panel" style={{ marginTop: 10 }} open={local.length === 0}>
            <summary style={{ cursor: "pointer", fontWeight: 600 }}>+ Add an event in {city.name}</summary>
            <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
              <input placeholder="Event name" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
              <select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value })} aria-label="Type of event">
                {Object.entries(EVENT_KINDS).map(([k, v]) => <option key={k} value={k}>{v.icon} {v.label}</option>)}
              </select>
              <label className="sub" style={{ margin: 0 }}>Start time<input type="datetime-local" value={draft.when} onChange={(e) => setDraft({ ...draft, when: e.target.value })} /></label>
              {draft.kind === "race" ? (
                <>
                  <select value={draft.distance} onChange={(e) => setDraft({ ...draft, distance: e.target.value })} aria-label="Distance">{Object.keys(DISTANCES).map((d) => <option key={d}>{d}</option>)}</select>
                  <select value={draft.pace} onChange={(e) => setDraft({ ...draft, pace: e.target.value })} aria-label="Pace">{Object.entries(PACES).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}</select>
                </>
              ) : (
                <select value={draft.durMin} onChange={(e) => setDraft({ ...draft, durMin: +e.target.value })} aria-label="How long it lasts">{DURS.map((m) => <option key={m} value={m}>Lasts about {fmtDur(m)}</option>)}</select>
              )}
              <button onClick={() => setPicking(true)}>{picking ? "Click the map to place it" : draft.pos ? "Spot chosen · change" : "Pick the spot on the map"}</button>
              <button className="primary" onClick={add}>Add event</button>
            </div>
          </details>
        </div>
      </div>

      {sel && selAssess && (
        <div className="panel" style={{ marginTop: 20 }}>
          <h3 style={{ marginBottom: 4 }}>Would "{sel.title.replace("Example: ", "")}" be okay at a different time?</h3>
          <p className="sub" style={{ margin: "0 0 8px" }}>Each bar is the air score if the event started at that hour (lower is better). Tap a bar to try it.</p>

          {cur && (
            <div className="ev-check" style={{ "--c": cur.v.color }}>
              <div>
                <small>If it starts at</small>
                <b>{t12(showH)}{showH === plannedH ? " (planned)" : ""}</b>
              </div>
              <div style={{ flex: 1 }}>
                <div className="rn-verdict"><i />{CHIP[cur.v.level]}</div>
                <p className="sub" style={{ margin: "4px 0 0" }}>{cur.v.text} Average air score {cur.avg}, peak {cur.max}{cur.est ? " (estimate)" : " (forecast)"}.</p>
              </div>
              {showH !== plannedH && <button className="primary" onClick={() => moveTo(cur.iso)}>Move the event to {t12(showH)}</button>}
            </div>
          )}

          <div className="rn-chart" onMouseLeave={() => {}} style={{ marginTop: 34 }}>
            <div className="rn-cut" style={{ bottom: `${(spec.limit / axisMax) * 100}%` }}><span>Good for this event: below this line</span></div>
            {startIdx >= 0 && <div className="rn-win" style={{ left: `${(startIdx / opts.length) * 100}%`, width: `${(Math.min(span, opts.length - startIdx) / opts.length) * 100}%` }}><small>Event</small></div>}
            <div className="rn-cols" style={{ "--n": opts.length }}>
              {opts.map((o) => (
                <button key={o.h} className={`rn-col${o.est ? " est" : ""}`} aria-label={`Start ${t12(o.h)}: ${CHIP[o.v.level]}, air score ${o.avg}`} onClick={() => setPreview(o.h)} onMouseEnter={() => setPreview(o.h)}>
                  <i style={{ height: `${(o.avg / axisMax) * 100}%`, background: o.v.color }} />
                </button>
              ))}
            </div>
          </div>
          <div className="rn-axis" style={{ "--n": opts.length }}>{opts.map((o) => <span key={o.h}>{o.h % 2 === 0 ? t12(o.h).replace(" ", "") : ""}</span>)}</div>
          <div className="rn-legend">
            <span><i style={{ background: "#3ddc84" }} />Good to go</span><span><i style={{ background: "#ff9f1c" }} />Go with care</span><span><i style={{ background: "#ef4444" }} />Not recommended</span><span><i className="lt" />Lighter bars are estimates</span>
          </div>
          {bestOpt && <p style={{ margin: "14px 0 0" }}>Cleanest start time that day: <b>{t12(bestOpt.h)}</b> (air score {bestOpt.avg}).{bestOpt.h !== plannedH && <button style={{ marginLeft: 10 }} onClick={() => setPreview(bestOpt.h)}>Preview it</button>}</p>}
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <EventTracker events={local} assess={assess} onSelect={setSelectedId} />
      </div>
    </section>
  );
}