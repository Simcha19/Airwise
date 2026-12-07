import { useMemo, useState } from "react";

// "limit" = the highest air score (AQI) that still counts as good for that kind of run. Lower AQI is better.
const ACT = {
  easy: { label: "Easy jog", note: "Relaxed pace, you can chat while you run.", limit: 100, dur: 45 },
  steady: { label: "Steady run", note: "Comfortably hard, breathing a bit heavier.", limit: 75, dur: 60 },
  long: { label: "Long run", note: "An hour or more of continuous effort.", limit: 60, dur: 120 },
};
const PRESETS = [30, 45, 60, 90, 120];
const GOOD = "#3ddc84", OK = "#ff9f1c", POOR = "#ef4444";
// Used only for hours the forecast doesn't cover: cleaner early, worse in the afternoon.
const factor = (h) => (h < 8 ? 0.75 : h < 11 ? 0.9 : h < 15 ? 1.0 : h < 19 ? 1.15 : 0.95);
const t12 = (h) => `${h % 12 || 12} ${h % 24 < 12 ? "am" : "pm"}`;
const colorFor = (v, cut) => (v <= cut ? GOOD : v <= cut + 40 ? OK : POOR);

export default function RunPlanner({ city, onPlan }) {
  const [act, setAct] = useState("steady");
  const [dur, setDur] = useState(60);
  const [sens, setSens] = useState(false);
  const [from, setFrom] = useState(4);
  const [to, setTo] = useState(22);
  const [picked, setPicked] = useState(null);
  const [hover, setHover] = useState(null);
  const [copied, setCopied] = useState(false);

  const cut = Math.round(ACT[act].limit * (sens ? 0.6 : 1));
  const nowH = new Date().getHours();

  const real = useMemo(() => {
    const m = {};
    const now = Date.now();
    for (const p of city.hourly || []) {
      const t = new Date(p.time).getTime();
      if (p.v == null || t < now - 3600e3 || t > now + 24 * 3600e3) continue;
      const h = parseInt(p.time.slice(11, 13), 10);
      if (!(h in m)) m[h] = Math.round(p.v);
    }
    return m;
  }, [city]);

  const hours = useMemo(
    () => Array.from({ length: 24 }, (_, h) => ({ h, v: real[h] ?? Math.round(city.aqi * factor(h)), est: !(h in real), tm: h < nowH })).filter((x) => x.h >= from && x.h < to),
    [city, real, from, to, nowH]
  );
  const n = hours.length;
  const span = Math.max(1, Math.ceil(dur / 60));

  const best = useMemo(() => {
    let b = null;
    for (let i = 0; i + span <= n; i++) {
      const avg = hours.slice(i, i + span).reduce((s, x) => s + x.v, 0) / span;
      if (!b || avg < b.avg) b = { start: hours[i].h, avg: Math.round(avg) };
    }
    return b;
  }, [hours, span, n]);

  const selH = picked != null && hours.some((x) => x.h === picked) ? picked : best?.start ?? from;
  const idx = Math.max(0, hours.findIndex((x) => x.h === selH));
  const win = hours.slice(idx, idx + span);
  const avg = win.length ? Math.round(win.reduce((s, x) => s + x.v, 0) / win.length) : 0;
  const worst = win.length ? win.reduce((a, x) => (x.v > a.v ? x : a)) : { v: 0, h: selH };
  const level = avg <= cut ? 0 : avg <= cut + 40 ? 1 : 2;
  const V = [
    { word: "Good to run", color: GOOD, text: avg > 50 ? "The air is moderate, not perfect, but fine for this kind of run. Warm up easy and enjoy it." : "The air is clean enough for this run. Warm up easy and enjoy it." },
    { word: "Run with care", color: OK, text: "The air is so-so. Start gently, and cut it short if you cough or feel tight in the chest." },
    { word: "Not recommended", color: POOR, text: "The air is poor for this kind of effort. Try another time, a shorter run, or exercise indoors." },
  ][level];

  const axisMax = Math.max(100, Math.ceil(Math.max(...hours.map((x) => x.v), cut + 50) / 50) * 50);
  const meterMax = cut + 80;
  const windows = useMemo(() => {
    const w = [];
    hours.forEach((x, i) => {
      if (x.v > cut) return;
      const l = w[w.length - 1];
      if (l && l.end === i - 1) l.end = i; else w.push({ start: i, end: i });
    });
    return w.filter((x) => x.end - x.start + 1 >= span).map((x) => ({ from: hours[x.start].h, to: hours[x.end].h + 1 }));
  }, [hours, cut, span]);

  const vals = hours.map((x) => x.v);
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const flat = hi - lo < 10;
  const tmCount = hours.filter((x) => x.tm).length;
  const hh = hover != null ? hours.find((x) => x.h === hover) : null;
  const isBest = best && selH === best.start;
  const plan = `Run from ${t12(selH)} for ${dur} minutes in ${city.name}. Air score about ${avg} (${V.word.toLowerCase()}).`;
  const copy = async () => { try { await navigator.clipboard.writeText(plan); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch {} };

  return (
    <section className="aw rn">
      <h2>Run planner · {city.name}</h2>
      <p className="sub">Find the cleanest time for your run. The air score (AQI) is shown as a number: <b>lower is better</b>.</p>

      <div className="panel rn-result" style={{ "--c": V.color }}>
        <div className="rn-when">
          <small>{isBest ? "Best time for your run" : "Your chosen time"}</small>
          <b key={selH}>{t12(selH)} – {t12(selH + span)}</b>
          <span>{dur} minute {ACT[act].label.toLowerCase()}</span>
        </div>
        <div className="rn-say">
          <div className="rn-verdict"><i />{V.word}</div>
          <p>{V.text}</p>
          {flat && <p className="rn-extra">The air is about the same all day, so pick whatever time suits you.</p>}
          {avg > 100 && <p className="rn-extra">An N95 or KN95 mask helps with dust and smoke.</p>}
          {dur >= 90 && <p className="rn-extra">Carry water for a run this long.</p>}
          <div className="rn-meter" aria-label={`Air score ${avg}`}>
            <div className="rn-track">
              <span style={{ width: `${(cut / meterMax) * 100}%`, background: GOOD }} />
              <span style={{ width: `${(40 / meterMax) * 100}%`, background: OK }} />
              <span style={{ width: `${(40 / meterMax) * 100}%`, background: POOR }} />
              <u style={{ left: `${Math.min(avg / meterMax, 1) * 100}%` }}><em>{avg}</em></u>
            </div>
            <div className="rn-scale"><span>Good</span><span style={{ marginLeft: `${(cut / meterMax) * 100 - 6}%` }}>OK</span><span style={{ marginLeft: "auto" }}>Poor</span></div>
          </div>
        </div>
        <div className="rn-facts">
          <div><small>Average air score</small><b>{avg}</b><small>limit for this run: {cut}</small></div>
          {win.length > 1
            ? <div><small>Worst hour</small><b>{worst.v}</b><small>at {t12(worst.h)}</small></div>
            : <div><small>Range today</small><b>{lo}–{hi}</b><small>across your time range</small></div>}
          {best && <div><small>Best start today</small><b>{t12(best.start)}</b><small>score {best.avg}</small></div>}
        </div>
        <div className="row rn-actions">
          {!isBest && <button onClick={() => setPicked(null)}>Use the best time</button>}
          <button onClick={copy}>{copied ? "Copied" : "Copy plan"}</button>
          {onPlan && <button className="primary" onClick={() => onPlan(dur)}>Plan my water</button>}
        </div>
      </div>

      <div className="panel" style={{ marginTop: 20 }}>
        <div className="rn-step"><i>1</i>What kind of run?</div>
        <div className="seg" role="group" aria-label="Type of run">
          {Object.entries(ACT).map(([k, a]) => <button key={k} aria-pressed={act === k} onClick={() => { setAct(k); setDur(a.dur); setPicked(null); }}>{a.label}</button>)}
        </div>
        <p className="sub rn-note">{ACT[act].note}</p>

        <div className="rn-step"><i>2</i>How long will you run?</div>
        <div className="seg" role="group" aria-label="Run length">
          {PRESETS.map((m) => <button key={m} aria-pressed={dur === m} onClick={() => setDur(m)}>{m} min</button>)}
        </div>
        <label className="switch rn-sens"><input type="checkbox" checked={sens} onChange={(e) => setSens(e.target.checked)} /> I have asthma or I'm sensitive to polluted air (uses stricter limits)</label>
        <details className="rn-more">
          <summary>More options</summary>
          <div className="row" style={{ marginTop: 10, gap: 16 }}>
            <label>Earliest start <select value={from} onChange={(e) => setFrom(Math.min(+e.target.value, to - 1))} style={{ width: "auto" }}>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 3}>{t12(i + 3)}</option>)}</select></label>
            <label>Latest finish <select value={to} onChange={(e) => setTo(Math.max(+e.target.value, from + 1))} style={{ width: "auto" }}>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 14}>{t12(i + 14)}</option>)}</select></label>
          </div>
        </details>

        <div className="rn-step" style={{ marginTop: 24 }}><i>3</i>Tap a bar to choose your start time</div>
        <div className="rn-chart" onMouseLeave={() => setHover(null)}>
          <div className="rn-cut" style={{ bottom: `${(cut / axisMax) * 100}%` }}><span>Good for your run: below this line</span></div>
          {win.length > 0 && <div className="rn-win" style={{ left: `${(idx / n) * 100}%`, width: `${(win.length / n) * 100}%` }}><small>Your run</small></div>}
          <div className="rn-cols" style={{ "--n": n }}>
            {hours.map((x) => (
              <button key={x.h} className={`rn-col${x.est ? " est" : ""}${win.some((w) => w.h === x.h) ? " in" : ""}`} aria-label={`${t12(x.h)}: air score ${x.v}`}
                onClick={() => setPicked(x.h)} onMouseEnter={() => setHover(x.h)} onFocus={() => setHover(x.h)}>
                <i style={{ height: `${(x.v / axisMax) * 100}%`, background: colorFor(x.v, cut) }} />
              </button>
            ))}
          </div>
          {hh && (
            <div className="rn-tip" style={{ left: `${((hours.indexOf(hh) + 0.5) / n) * 100}%` }}>
              <b>{t12(hh.h)}{hh.tm ? " (tomorrow)" : ""}</b> · air score {hh.v}<small>{hh.est ? "Estimate" : "Forecast"}</small>
            </div>
          )}
        </div>
        <div className="rn-axis" style={{ "--n": n }}>{hours.map((x) => <span key={x.h}>{x.h % 2 === 0 ? t12(x.h).replace(" ", "") : ""}</span>)}</div>
        {tmCount > 0 && tmCount < n && (
          <div className="rn-days" style={{ gridTemplateColumns: `${tmCount}fr ${n - tmCount}fr` }}><span>Tomorrow</span><span>Today</span></div>
        )}
        <div className="rn-legend">
          <span><i style={{ background: GOOD }} />Good</span><span><i style={{ background: OK }} />OK with care</span><span><i style={{ background: POOR }} />Poor</span><span><i className="lt" />Lighter bars are estimates</span>
        </div>

        {windows.length > 0 ? (
          <div className="rn-windows"><b>Good times to start:</b>{windows.slice(0, 4).map((w) => <button key={w.from} aria-pressed={selH === w.from} onClick={() => setPicked(w.from)}>{t12(w.from)} – {t12(w.to)}</button>)}</div>
        ) : (
          <p className="sub" style={{ margin: "14px 0 0" }}>No hour is clean enough for this kind of run (it needs a score of {cut} or lower). Try a shorter or easier run, or a wider time range under More options.</p>
        )}
      </div>
    </section>
  );
}
