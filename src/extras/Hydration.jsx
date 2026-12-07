import { useEffect, useMemo, useRef, useState } from "react";

const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

const DRINKS = [["💧", "Sip", 150], ["🥛", "Glass", 250], ["🍶", "Bottle", 500], ["🚰", "Big bottle", 750]];
const MILESTONES = [[25, "💧"], [50, "🥛"], [75, "🍶"], [100, "🏆"]];
const TIPS = [
  "Keep a bottle where you can see it. You drink more when it's in sight.",
  "Drink a glass when you wake up, before anything else.",
  "Have water with every meal and one glass after.",
  "Hot or busy day? Sip often rather than gulping a lot at once.",
  "Sip before, during and after a run. Don't wait until you're thirsty.",
  "Pale yellow urine is a good sign you're drinking enough.",
];

function useTween(target) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const s = from.current, t0 = performance.now();
    let raf;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / 700);
      const val = Math.round(s + (target - s) * (1 - Math.pow(1 - p, 3)));
      setV(val); from.current = val;
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}

export default function Hydration({ aqi = 0, runMinutes = 0 }) {
  const today = dayKey();
  const [ml, setMl] = useState(() => get(`aw-water-${today}`, 0));
  const [log, setLog] = useState(() => get(`aw-water-log-${today}`, []));
  const [every, setEvery] = useState(45);
  const [on, setOn] = useState(false);
  const [nextAt, setNextAt] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [banner, setBanner] = useState(false);
  const [drops, setDrops] = useState([]);
  const [pops, setPops] = useState([]);
  const [confetti, setConfetti] = useState(0);
  const [custom, setCustom] = useState("");
  const [tip, setTip] = useState(0);

  // Suggested goal: a base amount, a little more in dusty air, and extra for runs.
  const goal = 2500 + (aqi > 100 ? 250 : 0) + Math.round(runMinutes / 30) * 250;
  const pct = Math.min(100, Math.round((ml / goal) * 100));
  const shown = useTween(ml);

  useEffect(() => { put(`aw-water-${today}`, ml); put(`aw-water-log-${today}`, log); put(`aw-water-goal-${today}`, goal); }, [ml, log, goal, today]);

  const prev = useRef(ml);
  useEffect(() => {
    if (prev.current < goal && ml >= goal) { setConfetti((c) => c + 1); setTimeout(() => setConfetti(0), 3500); }
    prev.current = ml;
  }, [ml, goal]);

  useEffect(() => {
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (on && nextAt && n >= nextAt) {
        setBanner(true);
        if ("Notification" in window && Notification.permission === "granted") new Notification("Time for water", { body: "Have a glass of water." });
        setNextAt(n + every * 60e3);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [on, nextAt, every]);

  async function toggle() {
    if (!on) {
      if ("Notification" in window && Notification.permission === "default") await Notification.requestPermission();
      setNextAt(Date.now() + every * 60e3); setOn(true);
    } else { setOn(false); setNextAt(null); }
  }
  function add(v, label) {
    v = Math.round(Number(v));
    if (!v || v <= 0 || v > 3000) return;
    const id = Date.now();
    setLog((l) => [...l, { id, ml: v, at: id, label }]);
    setMl((m) => m + v);
    setBanner(false);
    setDrops((d) => [...d, id]); setPops((p) => [...p, { id, v }]);
    setTimeout(() => { setDrops((d) => d.filter((x) => x !== id)); setPops((p) => p.filter((x) => x.id !== id)); }, 1200);
  }
  function undo() {
    const last = log[log.length - 1];
    if (!last) return;
    setLog((l) => l.slice(0, -1)); setMl((m) => Math.max(0, m - last.ml));
  }

  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    const k = dayKey(d), t = i === 6;
    const total = t ? ml : get(`aw-water-${k}`, 0), g = t ? goal : get(`aw-water-goal-${k}`, 2500);
    return { label: d.toLocaleDateString([], { weekday: "short" }), total, g, today: t };
  }), [ml, goal]);
  const streak = useMemo(() => {
    let n = 0;
    for (let i = 0; i < 60; i++) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const k = dayKey(d);
      const total = i === 0 ? ml : get(`aw-water-${k}`, 0), g = i === 0 ? goal : get(`aw-water-goal-${k}`, 2500);
      if (total >= g) n++; else if (i > 0) break;
    }
    return n;
  }, [ml, goal]);

  const hour = new Date().getHours() + new Date().getMinutes() / 60;
  const expected = Math.max(0, Math.min(100, ((hour - 7) / 14) * 100));
  const status = pct >= 100 ? ["Goal reached. Well done! 🎉", "#3ddc84"]
    : pct >= expected + 10 ? ["Ahead of pace 👏", "#3ddc84"]
    : pct < expected - 15 ? ["A bit behind. Have a glass now 💧", "#ff9f1c"]
    : ["On track 👍", "#6d86ff"];
  const rem = nextAt ? Math.max(0, Math.ceil((nextAt - now) / 1000)) : null;
  const total = every * 60;
  const C = 2 * Math.PI * 34;
  const confettiBits = useMemo(() => Array.from({ length: 30 }, (_, i) => ({ l: (i * 37) % 100, d: (i % 10) * 0.12, c: ["#3ddc84", "#ffd60a", "#2f7bff", "#ff6b9a", "#a855f7"][i % 5], r: (i * 53) % 360 })), [confetti]);
  const over = ml - goal;

  return (
    <section className="aw hy">
      {confetti > 0 && <div className="confetti" aria-hidden="true">{confettiBits.map((b, i) => <i key={i} style={{ left: `${b.l}%`, animationDelay: `${b.d}s`, background: b.c, transform: `rotate(${b.r}deg)` }} />)}</div>}

      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <h2>Hydration</h2>
          <p className="sub" style={{ margin: 0 }}>Today's suggested goal is {(goal / 1000).toFixed(2)} L{aqi > 100 ? ", raised a little for the dusty air" : ""}{runMinutes ? " and your planned run" : ""}.</p>
        </div>
        <div className="streak" title="Days in a row you reached your goal"><span aria-hidden="true">🔥</span> {streak} day streak</div>
      </div>

      {banner && (
        <div className="toast" role="alert" style={{ marginTop: 16 }}>
          <span className="bell" aria-hidden="true">🔔</span> Time for water! Log it when you've had a glass.
          <button onClick={() => add(250, "Glass")} style={{ marginLeft: 10 }}>Log 250 ml</button>
        </div>
      )}

      <div className="grid2" style={{ marginTop: 20 }}>
        <div className="panel hy-scene">
          <div className="drops" aria-hidden="true">{drops.map((id) => <span key={id}><i>💧</i><i>💧</i><i>💧</i></span>)}</div>
          <div className="pops" aria-hidden="true">{pops.map((p) => <b key={p.id}>+{p.v} ml</b>)}</div>
          <div className={`bottle big${pct >= 100 ? " full" : ""}`} role="img" aria-label={`${pct}% of daily goal`}>
            <div className="water" style={{ height: `${pct}%` }}>
              {[8, 22, 38, 54, 70, 84].map((l, i) => <u key={l} className="bub" style={{ left: `${l}%`, animationDelay: `${i * 0.7}s`, animationDuration: `${3 + (i % 3)}s` }} />)}
            </div>
            <b>{pct}%</b>
          </div>
          <p className="big-num"><span>{shown.toLocaleString()}</span> ml <small>of {goal.toLocaleString()} ml</small></p>
          {over > 0 && <p className="sub" style={{ margin: 0 }}>{over} ml over your goal. Nice.</p>}
          <p className="status" style={{ color: status[1] }}>{status[0]}</p>
          <div className="miles">
            {MILESTONES.map(([m, e]) => <span key={m} className={pct >= m ? "done" : ""}><i aria-hidden="true">{pct >= m ? e : "·"}</i>{m}%</span>)}
          </div>
        </div>

        <div style={{ display: "grid", gap: 20, alignContent: "start" }}>
          <div className="panel">
            <h3>Log a drink</h3>
            <div className="drinks">
              {DRINKS.map(([i, l, v]) => <button key={l} onClick={() => add(v, l)}><span aria-hidden="true">{i}</span><b>{l}</b><small>{v} ml</small></button>)}
            </div>
            <form className="row" style={{ marginTop: 12, flexWrap: "nowrap" }} onSubmit={(e) => { e.preventDefault(); add(custom, "Custom"); setCustom(""); }}>
              <input type="number" min="1" max="3000" inputMode="numeric" placeholder="Custom amount (ml)" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Custom amount in millilitres" />
              <button className="primary" disabled={!custom}>Add</button>
              <button type="button" onClick={undo} disabled={!log.length}>Undo</button>
            </form>
          </div>

          <div className="panel">
            <h3>Reminders</h3>
            <div className="row" style={{ gap: 18 }}>
              <div className={`hy-ring${banner ? " ring-alert" : ""}`}>
                <svg viewBox="0 0 80 80" width="96" height="96"><circle className="rg-bg" cx="40" cy="40" r="34" /><circle className="rg-fg" cx="40" cy="40" r="34" strokeDasharray={C} strokeDashoffset={C * (1 - (rem == null ? 0 : 1 - rem / total))} /></svg>
                <b>{rem == null ? "Off" : `${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, "0")}`}</b>
              </div>
              <div style={{ display: "grid", gap: 10 }}>
                <label>Every <select value={every} onChange={(e) => { setEvery(+e.target.value); if (on) setNextAt(Date.now() + e.target.value * 60e3); }} style={{ width: "auto" }}>{[15, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} min</option>)}</select></label>
                <button className="primary" onClick={toggle}>{on ? "Stop reminders" : "Start reminders"}</button>
              </div>
            </div>
            {on && <p className="sub" style={{ margin: "12px 0 0" }}>Keep this tab open to get reminders.</p>}
          </div>
        </div>
      </div>

      <div className="grid3" style={{ marginTop: 20 }}>
        <div className="panel">
          <h3>Your week</h3>
          <div className="week">
            {week.map((d) => (
              <div key={d.label + d.today} className={d.today ? "today" : ""}>
                <div className="col"><i className={d.total >= d.g ? "met" : ""} style={{ height: `${Math.min(100, (d.total / d.g) * 100)}%` }} /></div>
                <small>{d.label}</small>
              </div>
            ))}
          </div>
          <p className="sub" style={{ margin: "10px 0 0" }}>Blue bars reached the goal.</p>
        </div>

        <div className="panel">
          <h3>Today's log</h3>
          {log.length === 0 ? <p className="sub" style={{ margin: 0 }}>No drinks yet. Your first glass starts the day off.</p> : (
            <ul className="loglist">
              {[...log].reverse().slice(0, 6).map((l) => (
                <li key={l.id}><span>{l.label === "Sip" ? "💧" : l.label === "Bottle" ? "🍶" : l.label === "Big bottle" ? "🚰" : "🥛"} {l.ml} ml</span><small>{new Date(l.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small></li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel tip">
          <h3>💡 Tip</h3>
          <p key={tip} className="tip-text">{TIPS[tip]}</p>
          <button onClick={() => setTip((t) => (t + 1) % TIPS.length)}>Next tip</button>
        </div>
      </div>
    </section>
  );
}
