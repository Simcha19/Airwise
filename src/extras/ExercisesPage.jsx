import { useMemo, useState } from "react";
import { band } from "./aqi";
import { EXERCISES, dayHours, rate, rankAt, t12, windowsFor } from "./Exercises";

const LEVEL = { great: ["Great", "#3ddc84"], ok: ["OK with care", "#ff9f1c"], skip: ["Skip outdoors", "#ef4444"] };
const TIMES = [null, 6, 9, 12, 15, 18];
const fmtW = (w) => `${t12(w.from)} – ${t12(w.to)}${w.tm ? " (tomorrow)" : ""}`;

export default function ExercisesPage({ city }) {
  const [when, setWhen] = useState(null); // null means "now"
  const [sens, setSens] = useState(false);
  const [selId, setSelId] = useState("jog");

  const hours = useMemo(() => dayHours(city), [city]);
  const nowH = new Date().getHours();
  const v = when == null ? Math.round(city.aqi) : hours.find((h) => h.h === when)?.v ?? Math.round(city.aqi);
  const b = band(v);

  const items = useMemo(() => EXERCISES.map((e) => ({ ...e, level: rate(e, v, sens) })), [v, sens]);
  const outdoor = items.filter((e) => e.place === "outdoor");
  const n = { great: outdoor.filter((e) => e.level === "great").length, ok: outdoor.filter((e) => e.level === "ok").length, skip: outdoor.filter((e) => e.level === "skip").length };
  const greatList = items.filter((e) => e.level === "great").sort((a, c) => (a.place === c.place ? a.effort - c.effort : a.place === "outdoor" ? -1 : 1));
  const lessList = items.filter((e) => e.level !== "great").sort((a, c) => (a.level === c.level ? a.effort - c.effort : a.level === "ok" ? -1 : 1));

  const summary = n.skip === 0 ? "All outdoor exercise suits the air."
    : n.great > 0 ? "Fine for lighter exercise outdoors. Keep the hardest workouts indoors."
    : n.ok > 0 ? "Only gentle outdoor exercise, and with care. Indoor is better."
    : "The air is poor. Exercise indoors today.";

  const ex = EXERCISES.find((e) => e.id === selId) || EXERCISES[0];
  const exLevel = rate(ex, v, sens);
  const greatW = ex.place === "outdoor" ? windowsFor(hours, ex, sens, "great") : [];
  const okW = ex.place === "outdoor" && !greatW.length ? windowsFor(hours, ex, sens, "ok") : [];
  const gLim = ex.place === "outdoor" ? Math.round(ex.great * (sens ? 0.6 : 1)) : 0;
  const oLim = ex.place === "outdoor" ? Math.round(ex.ok * (sens ? 0.6 : 1)) : 0;
  const axisMax = Math.max(100, Math.ceil(Math.max(...hours.map((h) => h.v), oLim + 30) / 50) * 50);
  const colorFor = (val) => (val <= gLim ? LEVEL.great[1] : val <= oLim ? LEVEL.ok[1] : LEVEL.skip[1]);

  const card = (e, i) => (
    <button key={e.id} className="ex-card" aria-pressed={selId === e.id} style={{ "--c": LEVEL[e.level][1], "--i": i }} onClick={() => { setSelId(e.id); document.getElementById("ex-detail")?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }}>
      <span className="ex-ic" aria-hidden="true">{e.icon}</span>
      <span className="ex-body">
        <b>{e.name}</b>
        <small>{e.place === "indoor" ? "Indoors" : `Effort ${"●".repeat(e.effort)}${"○".repeat(5 - e.effort)}`}</small>
      </span>
      <span className="ex-tag">{e.place === "indoor" ? "Indoors" : LEVEL[e.level][0]}</span>
    </button>
  );

  return (
    <section className="aw ex">
      <h2>Exercises · {city.name}</h2>
      <p className="sub">See which kinds of exercise suit the air, and which to skip or move indoors. The air score (AQI) is a number: <b>lower is better</b>.</p>

      <div className="panel ex-hero" style={{ "--c": b.color }}>
        <div className="ex-aqi"><small>{when == null ? "Air score now" : `Air score at ${t12(when)}${when < nowH ? " (tomorrow)" : ""}`}</small><b key={v}>{v}</b><span>{b.label}</span></div>
        <div className="ex-sum">
          <h3>{summary}</h3>
          <div className="ex-counts">
            <span style={{ "--c": LEVEL.great[1] }}><i />{n.great} outdoor great</span>
            <span style={{ "--c": LEVEL.ok[1] }}><i />{n.ok} OK with care</span>
            <span style={{ "--c": LEVEL.skip[1] }}><i />{n.skip} better indoors</span>
          </div>
        </div>
        <div className="ex-controls">
          <div className="seg" role="group" aria-label="Time of day">
            {TIMES.map((t) => <button key={String(t)} aria-pressed={when === t} onClick={() => setWhen(t)}>{t == null ? "Now" : t12(t)}</button>)}
          </div>
          <label className="switch"><input type="checkbox" checked={sens} onChange={(e) => setSens(e.target.checked)} /> I have asthma or I'm sensitive to polluted air (stricter limits)</label>
        </div>
      </div>

      <h3 className="ex-h"><i style={{ background: LEVEL.great[1] }} />Great for the air today <span>{greatList.length}</span></h3>
      <div className="ex-grid">{greatList.map(card)}</div>

      <h3 className="ex-h"><i style={{ background: LEVEL.ok[1] }} />Less appropriate today <span>{lessList.length}</span></h3>
      {lessList.length ? <div className="ex-grid">{lessList.map(card)}</div> : <p className="sub">Nothing to avoid. Every exercise suits the air at this time.</p>}

      <div className="panel" id="ex-detail" style={{ marginTop: 24 }}>
        <div className="ex-dhead">
          <span className="ex-ic big" aria-hidden="true">{ex.icon}</span>
          <div style={{ flex: 1 }}>
            <h3 style={{ margin: 0 }}>{ex.name}</h3>
            <p className="sub" style={{ margin: "2px 0 0" }}>{ex.why}</p>
          </div>
          <span className="ex-tag" style={{ "--c": LEVEL[exLevel][1] }}>{ex.place === "indoor" ? "Great indoors" : LEVEL[exLevel][0]}</span>
        </div>

        {ex.place === "indoor" ? (
          <p style={{ margin: "16px 0 0" }}>{v > 100 ? "Today's outdoor air is poor, which makes this a good choice. Keep windows closed and run a fan or purifier if you have one." : "Outdoor air has little effect on this. You can do it any time of day."}</p>
        ) : (
          <>
            <p style={{ margin: "16px 0 0" }}>
              {greatW.length ? <>Best times today: <b>{greatW.slice(0, 3).map(fmtW).join(", ")}</b>.</>
                : okW.length ? <>No great time today. Only OK with care around: <b>{okW.slice(0, 3).map(fmtW).join(", ")}</b>.</>
                : <>No good time today. Choose an indoor option instead.</>}
            </p>
            <div className="rn-chart" style={{ marginTop: 30 }}>
              <div className="rn-cut" style={{ bottom: `${(gLim / axisMax) * 100}%` }}><span>Great for this: below this line</span></div>
              <div className="rn-cols" style={{ "--n": hours.length }}>
                {hours.map((h) => (
                  <div key={h.h} className={`rn-col${h.est ? " est" : ""}`} title={`${t12(h.h)}: air score ${h.v}${h.est ? " (estimate)" : ""}`}>
                    <i style={{ height: `${(h.v / axisMax) * 100}%`, background: colorFor(h.v) }} />
                  </div>
                ))}
              </div>
            </div>
            <div className="rn-axis" style={{ "--n": hours.length }}>{hours.map((h) => <span key={h.h}>{h.h % 2 === 0 ? t12(h.h).replace(" ", "") : ""}</span>)}</div>
            <div className="rn-legend">
              <span><i style={{ background: LEVEL.great[1] }} />Great</span><span><i style={{ background: LEVEL.ok[1] }} />OK with care</span><span><i style={{ background: LEVEL.skip[1] }} />Skip outdoors</span><span><i className="lt" />Lighter bars are estimates</span>
            </div>
          </>
        )}
      </div>

      <p className="sub" style={{ marginTop: 16 }}>General guidance, not medical advice. If you feel dizzy, wheezy or tight in the chest, stop and rest. Hours before now on the clock show tomorrow's forecast.</p>
    </section>
  );
}
