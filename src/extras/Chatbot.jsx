import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { band } from "./aqi";
import { rankAt } from "./Exercises";

/* ------------------------------------------------------------------ */
/*  Knowledge: everything below is computed from YOUR live readings    */
/* ------------------------------------------------------------------ */
const API = import.meta.env.VITE_CHAT_API; // optional: your AI proxy URL (see chat-proxy.mjs)

const POL = {
  pm2_5: { l: "PM2.5", who: 15, why: "fine smoke and dust from traffic, generators and burning" },
  pm10: { l: "PM10", who: 45, why: "coarse dust and road dirt" },
  ozone: { l: "Ozone", who: 100, why: "sunlight reacting with exhaust fumes, worst in the afternoon" },
  nitrogen_dioxide: { l: "NO₂", who: 25, why: "vehicle and generator exhaust" },
};
const dot = (a) => (a <= 50 ? "🟢" : a <= 100 ? "🟡" : a <= 150 ? "🟠" : a <= 200 ? "🔴" : a <= 300 ? "🟣" : "🟤");
const fmtT = (t) => t.slice(11, 16);
const next24 = (c) => (c.hourly || []).filter((p) => p.v != null && new Date(p.time).getTime() >= Date.now() - 3600e3).slice(0, 24);
function windowsOf(pts, cut) {
  const w = [];
  pts.forEach((p, i) => {
    if (p.v > cut) return;
    const l = w[w.length - 1];
    if (l && l.i === i - 1) { l.i = i; l.to = fmtT(p.time); } else w.push({ i, from: fmtT(p.time), to: fmtT(p.time) });
  });
  return w;
}
const showW = (w) => w.slice(0, 3).map((x) => (x.from === x.to ? x.from : `${x.from}–${x.to}`)).join(", ");
const adviceFor = (a) =>
  a <= 50 ? "Great day to be outside."
  : a <= 100 ? "Fine for most people. Unusually sensitive people should ease up on long outdoor effort."
  : a <= 150 ? "Sensitive groups should cut back on long outdoor effort."
  : a <= 200 ? "Everyone should reduce long or hard outdoor effort."
  : a <= 300 ? "Avoid outdoor exercise and stay indoors where you can."
  : "Hazardous. Stay indoors and avoid outdoor activity.";
function driver(c) {
  if (!c.pol) return null;
  const r = Object.entries(POL).map(([k, p]) => ({ ...p, k, v: c.pol[k], r: (c.pol[k] ?? 0) / p.who })).sort((a, b) => b.r - a.r)[0];
  return r.r > 1 ? r : null;
}
const readEvents = () => { try { return JSON.parse(localStorage.getItem("airwise:marathons")) || []; } catch { return []; } };

const CHIPS = [
  ["🌤️", "How is the air now?"], ["🏃", "Best time to run?"], ["😷", "Do I need a mask?"],
  ["📈", "Will it get better?"], ["🏙️", "Compare my cities"], ["🏋️", "Best exercise today?"],
];

function answer(raw, { cities, city }) {
  const q = raw.toLowerCase();
  const c = cities.find((x) => q.includes(x.name.toLowerCase())) || city;
  const aqi = Math.round(c.aqi);
  const b = band(aqi);
  const card = { city: c.name, aqi, label: b.label, color: b.color };
  const sensitive = /asthma|sensitive|child|kid|baby|infant|elder|older|pregnan|heart|lung|copd|allerg/.test(q);
  const out = (text, extra = {}) => ({ text, city: c.name, ...extra });
  const pts = next24(c);

  if (/\b(thanks|thank you|thx|cheers)\b/.test(q)) return out("Anytime! Stay well, and ask me again whenever the air changes. 💙", { chips: [CHIPS[0], CHIPS[3]] });
  if (/^(hi|hello|hey|yo|good (morning|afternoon|evening))\b/.test(q)) return out(`Hello! 👋 ${c.name} is at AQI **${aqi}** (${b.label.toLowerCase()}). What would you like to know?`, { card, chips: [CHIPS[1], CHIPS[2], CHIPS[3]] });

  if (/compare|which city|cleanest city|best city|worst|all my cities|my cities/.test(q)) {
    const s = [...cities].sort((x, y) => x.aqi - y.aqi);
    const lines = s.map((x, i) => `${dot(x.aqi)} **${x.name}**: AQI ${Math.round(x.aqi)} (${band(x.aqi).label})${i === 0 && s.length > 1 ? "  ← cleanest" : ""}`).join("\n");
    return out(`Here's how your saved cities compare right now:\n${lines}`, { chips: [CHIPS[1], CHIPS[3]] });
  }

  if (/exercis|workout|work out|training|which sport|what sport|what activit|stay fit|keep fit|gym|yoga|swim/.test(q)) {
    const r = rankAt(c.aqi, sensitive);
    const names = (arr) => arr.map((x) => x.name.toLowerCase()).join(", ");
    const out1 = r.great.filter((x) => x.place === "outdoor"), ok = r.ok, skip = r.skip;
    const lines = [
      out1.length ? `✅ **Great outdoors:** ${names(out1)}` : "",
      ok.length ? `⚠️ **OK with care:** ${names(ok)}` : "",
      skip.length ? `🚫 **Better indoors today:** ${names(skip)}` : "",
      "🏠 **Any time, indoors:** gym, home workout, indoor yoga, indoor swimming, dance",
    ].filter(Boolean).join("\n");
    return out(`Exercise options for ${c.name} (AQI **${aqi}**${sensitive ? ", stricter limits for sensitive people" : ""}):\n${lines}`, { actions: [{ to: "/exercises", label: "Open Exercises" }], chips: [CHIPS[1], CHIPS[2]] });
  }

  if (/hydrat|water|thirst|drink/.test(q))
    return out(`${aqi > 100 ? "Dusty air can dry your throat, so " : ""}sip water regularly, especially if you're active or it's hot. I can set reminders and track your daily goal. 💧`, { actions: [{ to: "/hydration", label: "Open Hydration" }] });

  if (/\bmask|n95|kn95|respirator|protect/.test(q))
    return out(aqi > 100
      ? `At AQI **${aqi}** in ${c.name}, a well-fitted **N95 or KN95** mask is worth wearing outdoors. Cloth and surgical masks don't filter fine particles well. Note that masks help with dust and smoke but not with gases like ozone.`
      : `At AQI **${aqi}** in ${c.name}, most people don't need a mask. If you're sensitive or on dusty roads, a snug N95 or KN95 is a cheap precaution.`, { card, chips: [CHIPS[1], CHIPS[3]] });

  if (/window|ventilat|purifier|indoor|inside|home|house|generator/.test(q))
    return out(aqi > 100
      ? `With AQI **${aqi}**, keep windows closed, and run a HEPA purifier if you have one. Avoid frying or burning things indoors.\n\n⚠️ Never run a generator indoors or near windows. It releases carbon monoxide.`
      : `With AQI **${aqi}**, it's fine to ventilate. ${pts.length ? `The cleanest hour ahead is **${fmtT(pts.reduce((x, y) => (y.v < x.v ? y : x)).time)}**.` : ""}\n\n⚠️ Keep generators outdoors, away from windows.`);

  if (/pm ?2\.?5|pm ?10|ozone|\bno2\b|nitrogen|particulate|pollutant|in the air/.test(q) && c.pol) {
    const key = /pm ?10/.test(q) ? "pm10" : /pm ?2\.?5/.test(q) ? "pm2_5" : /ozone/.test(q) ? "ozone" : /no2|nitrogen/.test(q) ? "nitrogen_dioxide" : null;
    if (key) {
      const p = POL[key], v = Math.round(c.pol[key] ?? 0);
      return out(`**${p.l}** in ${c.name} is **${v} µg/m³**, ${v / p.who > 1 ? `${(v / p.who).toFixed(1)}× the WHO guideline of ${p.who}` : `within the WHO guideline of ${p.who}`}. It comes from ${p.why}.`, { chips: [CHIPS[2], CHIPS[3]] });
    }
    const lines = Object.entries(POL).map(([k, p]) => { const v = Math.round(c.pol[k] ?? 0); return `${v > p.who ? "⚠️" : "✅"} **${p.l}**: ${v} µg/m³ (WHO ${p.who})`; }).join("\n");
    return out(`What's in ${c.name}'s air right now:\n${lines}`, { chips: [CHIPS[2], CHIPS[3]] });
  }

  if (/why|cause|source|reason/.test(q)) {
    const d = driver(c);
    return out(d ? `The main driver in ${c.name} is **${d.l}** at ${d.r.toFixed(1)}× the WHO guideline. It comes from ${d.why}.` : `Nothing stands out in ${c.name}. All four pollutants are within WHO guidelines right now.`, { chips: [CHIPS[2], CHIPS[3]] });
  }

  if (/better|worse|later|tonight|tomorrow|forecast|next (few )?hours|trend|improve|will it|clear up/.test(q)) {
    if (pts.length < 4) return out(`I don't have an hourly forecast for ${c.name} yet. It's at AQI **${aqi}** right now.`);
    const avg = (a) => a.reduce((s, x) => s + x.v, 0) / a.length;
    const d = avg(pts.slice(-6)) - avg(pts.slice(0, 6));
    const lo = pts.reduce((x, y) => (y.v < x.v ? y : x)), hi = pts.reduce((x, y) => (y.v > x.v ? y : x));
    return out(`${d < -10 ? "📉 It should **improve** over the next day." : d > 10 ? "📈 It's likely to **get worse** over the next day." : "➡️ It should stay **about the same**."}\nCleanest hour: **${fmtT(lo.time)}** (AQI ${Math.round(lo.v)}). Worst: **${fmtT(hi.time)}** (AQI ${Math.round(hi.v)}).`, { chips: [CHIPS[1], CHIPS[2]] });
  }

  if (/\brun|jog|walk|stroll|cycl|\bbike|football|soccer|\bgym|exercis|workout|sport|\bplay|outdoor|go out|best time|when should|safe/.test(q)) {
    const kids = /kid|child|school/.test(q);
    const base = /walk|stroll/.test(q) ? 100 : kids || /\bplay/.test(q) ? 50 : 60;
    const cut = base * (sensitive ? 0.6 : 1);
    const what = /walk|stroll/.test(q) ? "a walk" : kids || /\bplay/.test(q) ? "outdoor play" : /cycl|bike/.test(q) ? "a ride" : "a run";
    if (!pts.length) return out(`${c.name} is at AQI **${aqi}**. ${adviceFor(aqi)}`, { card });
    const w = windowsOf(pts, cut);
    const nowOk = aqi <= cut;
    const t = w.length
      ? `${nowOk ? "Right now is okay for " + what + ". " : ""}Good windows for ${what} in ${c.name}: **${showW(w)}** (AQI ${Math.round(cut)} or lower${sensitive ? ", stricter because you mentioned sensitivity" : ""}).`
      : `No hour in the next 24h is clean enough for ${what} in ${c.name} (needs AQI ${Math.round(cut)} or lower; now ${aqi}). Try an indoor workout, or keep it short and easy.`;
    return out(t, { card, actions: [{ to: "/run", label: "Open Run planner" }], chips: [["💧", "Hydration tips"], CHIPS[2]] });
  }

  if (/asthma|cough|breath|wheez|health|symptom|sick|pregnan|baby|elder|heart|lung|allerg/.test(q))
    return out(`${aqi > 50 ? `At AQI **${aqi}**, ` : ""}people with asthma, heart or lung conditions, children, older adults and pregnant people should limit time outdoors and keep any prescribed medicine handy. ${adviceFor(aqi)}\n\nIf you have wheezing, chest pain or trouble breathing, seek medical care. I'm not a doctor.`, { card, chips: [CHIPS[2], CHIPS[1]] });

  if (/what is aqi|what's aqi|\baqi means|colou?rs?|scale|bands/.test(q))
    return out("AQI is a 0–500 scale of how polluted the air is:\n🟢 0–50 Good\n🟡 51–100 Moderate\n🟠 101–150 Unhealthy for sensitive groups\n🔴 151–200 Unhealthy\n🟣 201–300 Very unhealthy\n🟤 301+ Hazardous");

  if (/aqi|air|quality|now|today|how('s| is)|status|reading|current/.test(q)) {
    const d = driver(c), lo = pts.length ? pts.reduce((x, y) => (y.v < x.v ? y : x)) : null;
    return out(`**${c.name}** is at AQI **${aqi}**, ${b.label.toLowerCase()}. ${adviceFor(aqi)}${d ? `\nMain driver: **${d.l}** (${d.r.toFixed(1)}× WHO).` : ""}${lo && lo.v < c.aqi - 5 ? `\nCleanest hour ahead: **${fmtT(lo.time)}** (AQI ${Math.round(lo.v)}).` : ""}`, { card, chips: [CHIPS[1], CHIPS[2], CHIPS[3]] });
  }

  return out("I can help with the air right now, the best time to run or walk, masks, health, the forecast, your events, and comparing your cities. Try one of these:", { chips: CHIPS.slice(0, 4) });
}

/* ------------------------------------------------------------------ */
/*  UI                                                                 */
/* ------------------------------------------------------------------ */
function Logo({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
      <circle cx="14" cy="14" r="13" fill="var(--blue, #1d3fdc)" />
      <path d="M6 12h9a3 3 0 1 0-3-3M6 17h13a3 3 0 1 1-3 3" stroke="var(--lime, #c6f135)" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function RichText({ text }) {
  let t = text;
  if (((t.match(/\*\*/g) || []).length) % 2) t += "**"; // hide half-typed bold markers
  return t.split(/(\*\*.+?\*\*)/g).map((p, i) => (p.startsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>));
}

function Streamed({ text, onTick, onDone }) {
  const reduce = useMemo(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches, []);
  const [n, setN] = useState(reduce ? text.length : 0);
  useEffect(() => {
    if (n >= text.length) { onDone?.(); return; }
    const t = setTimeout(() => { setN((x) => x + 3); onTick?.(); }, 16);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  return <RichText text={text.slice(0, n)} />;
}

function AqiCard({ card }) {
  return (
    <div className="aqi-card" style={{ background: card.color }}>
      <div><small>{card.city}</small><b>{card.aqi}</b></div>
      <div style={{ flex: 1 }}>
        <strong>{card.label}</strong>
        <div className="aqi-bar"><i style={{ width: `${Math.min(card.aqi, 300) / 3}%` }} /></div>
      </div>
    </div>
  );
}

export default function Chatbot({ cities, city: cityProp }) {
  const [cityName, setCityName] = useState(cityProp?.name || cities[0].name);
  const city = cities.find((c) => c.name === cityName) || cities[0];
  const b0 = band(city.aqi);
  const [msgs, setMsgs] = useState(() => [{
    id: 0, from: "bot", done: true,
    text: `Hi, I'm **Airwise AI**. Right now **${city.name}** is at AQI **${Math.round(city.aqi)}** (${b0.label.toLowerCase()}). Ask me anything about the air, or tap a question below.`,
    card: { city: city.name, aqi: Math.round(city.aqi), label: b0.label, color: b0.color }, chips: CHIPS.slice(0, 4),
  }]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [busy, setBusy] = useState(false);
  const log = useRef(null);
  const scroll = () => { if (log.current) log.current.scrollTop = log.current.scrollHeight; };
  useEffect(scroll, [msgs, typing]);

  async function reply(text) {
    const local = answer(text, { cities, city });
    if (API) {
      try {
        const history = [...msgs, { from: "me", text }].map((m) => ({ role: m.from === "me" ? "user" : "assistant", content: m.text.replace(/\*\*/g, "") }));
        const context = {
          selectedCity: local.city,
          cities: cities.map((c) => ({ name: c.name, aqi: Math.round(c.aqi), pollutants: c.pol && Object.fromEntries(Object.keys(POL).map((k) => [k, c.pol[k]])), next24h: next24(c).map((p) => ({ time: fmtT(p.time), aqi: Math.round(p.v) })) })),
          events: readEvents().slice(0, 5),
        };
        const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history, context }) });
        if (!r.ok) throw new Error();
        const { reply: t } = await r.json();
        if (t) return { ...local, text: t, card: local.card, chips: local.chips };
      } catch { /* fall back to built-in answers */ }
    }
    return local;
  }

  async function send(text) {
    const t = text.trim();
    if (!t || busy) return;
    setInput(""); setBusy(true);
    setMsgs((m) => [...m.map((x) => ({ ...x, chips: undefined })), { id: Date.now(), from: "me", text: t, done: true }]);
    setTyping(true);
    const [a] = await Promise.all([reply(t), new Promise((r) => setTimeout(r, 700))]);
    setCityName(a.city);
    setTyping(false);
    setMsgs((m) => [...m, { id: Date.now() + 1, from: "bot", done: false, ...a }]);
  }
  const finish = (id) => { setMsgs((m) => m.map((x) => (x.id === id ? { ...x, done: true } : x))); setBusy(false); };
  const reset = () => { setMsgs((m) => [m[0]]); setBusy(false); setTyping(false); };

  return (
    <section className="aw">
      <div className="chat-head">
        <div className="orb" style={{ "--c": b0.color }} aria-hidden="true"><Logo size={30} /></div>
        <div style={{ flex: 1 }}>
          <h2 style={{ margin: 0 }}>Airwise AI</h2>
          <p className="sub" style={{ margin: 0 }}><i className="live" /> Online · {API ? "AI-powered" : "using your live readings"}</p>
        </div>
        <span className="chip" style={{ color: b0.color, borderColor: b0.color }}>{dot(city.aqi)} {city.name} · {Math.round(city.aqi)}</span>
        <button onClick={reset} aria-label="Start a new chat" title="New chat">🗑️</button>
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <div className="chat-log" ref={log} role="log" aria-live="polite">
          {msgs.map((m) => (
            <div key={m.id} className={`msg ${m.from}`}>
              <span className="av" aria-hidden="true">{m.from === "bot" ? <Logo size={22} /> : "🙂"}</span>
              <div className="col">
                <div className={`bubble ${m.from}`}>
                  {m.from === "bot" && !m.done ? <Streamed text={m.text} onTick={scroll} onDone={() => finish(m.id)} /> : <RichText text={m.text} />}
                </div>
                {m.done && m.card && <AqiCard card={m.card} />}
                {m.done && m.actions && (
                  <div className="row">{m.actions.map((a) => <Link key={a.to} to={a.to} className="act">{a.label} →</Link>)}</div>
                )}
              </div>
            </div>
          ))}
          {typing && (
            <div className="msg bot"><span className="av" aria-hidden="true"><Logo size={22} /></span><div className="bubble bot typing"><span /><span /><span /></div></div>
          )}
        </div>

        <div className="chips">
          {(msgs[msgs.length - 1].done && msgs[msgs.length - 1].chips || []).map(([i, t]) => (
            <button key={t} onClick={() => send(t)}><span aria-hidden="true">{i}</span> {t}</button>
          ))}
        </div>
        <form className="row" style={{ flexWrap: "nowrap" }} onSubmit={(e) => { e.preventDefault(); send(input); }}>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about the air, running, masks, events…" aria-label="Message" />
          <button className="primary send" disabled={!input.trim() || busy} aria-label="Send">➤</button>
        </form>
      </div>
    </section>
  );
}
