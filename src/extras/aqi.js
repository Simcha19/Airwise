export const CITIES = {
  'Port Harcourt': { lat: 4.8156, lng: 7.0498 },
  Kaduna: { lat: 10.5105, lng: 7.4165 },
  Lagos: { lat: 6.5244, lng: 3.3792 },
  Abuja: { lat: 9.0765, lng: 7.3986 },
};

// Replace with the cities/AQI your dashboard already tracks.
export const DEFAULT_CITIES = [
  { name: 'Port Harcourt', aqi: 78 },
  { name: 'Kaduna', aqi: 279 },
];

export function band(aqi) {
  if (aqi <= 50) return { label: 'Good', color: '#3ddc84' };
  if (aqi <= 100) return { label: 'Moderate', color: '#ffd60a' };
  if (aqi <= 150) return { label: 'Unhealthy for sensitive groups', color: '#ff9f1c' };
  if (aqi <= 200) return { label: 'Unhealthy', color: '#ef4444' };
  if (aqi <= 300) return { label: 'Very unhealthy', color: '#a855f7' };
  return { label: 'Hazardous', color: '#be123c' };
}

// How much effort an event needs decides how clean the air must be.
export const INTENSITY = {
  seated: { label: 'Seated or indoors-style (concert, ceremony)', max: 150 },
  light: { label: 'Light activity (walking, market, fair)', max: 100 },
  intense: { label: 'Intense (football, running, cycling)', max: 75 },
};

export function verdict(aqi, intensity) {
  if (aqi == null) return { level: 'unknown', color: '#8b93a7', text: 'No air reading for this city yet.' };
  const max = (INTENSITY[intensity] || INTENSITY.light).max;
  if (aqi <= max) return { level: 'ok', color: '#3ddc84', text: 'Air is fine for this.' };
  if (aqi <= max + 50)
    return { level: 'caution', color: '#ff9f1c', text: 'Okay with care: keep it shorter and take breaks.' };
  return { level: 'avoid', color: '#ef4444', text: 'Not recommended outdoors. Move it indoors or reschedule.' };
}

// Air quality for a city at a given time: the hourly forecast if it covers that hour, else the current reading.
export function aqiAt(city, when) {
  if (!city) return null;
  const t = new Date(when).getTime();
  let best = null, diff = Infinity;
  for (const p of city.hourly || []) {
    const d = Math.abs(new Date(p.time).getTime() - t);
    if (d < diff) { diff = d; best = p; }
  }
  if (best && diff <= 90 * 60e3 && best.v != null) return { v: Math.round(best.v), forecast: true };
  return city.aqi != null ? { v: Math.round(city.aqi), forecast: false } : null;
}

/* ---------------- Marathons / races ---------------- */
// "max" = highest average AQI that still counts as good conditions for that distance.
export const DISTANCES = {
  '5K': { km: 5, max: 75 },
  '10K': { km: 10, max: 75 },
  'Half marathon': { km: 21.1, max: 60 },
  'Marathon': { km: 42.2, max: 50 },
  'Ultra (50K)': { km: 50, max: 50 },
};
export const PACES = {
  fast: { label: 'Fast (5:00 per km)', min: 5 },
  steady: { label: 'Steady (6:30 per km)', min: 6.5 },
  easy: { label: 'Easy (8:00 per km)', min: 8 },
};
export const durationMin = (e) => Math.round((DISTANCES[e.distance] || DISTANCES['10K']).km * (PACES[e.pace] || PACES.steady).min);
export const fmtDur = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);

// Average and peak AQI across the hours the race covers, from the hourly forecast when it reaches that far.
export function windowStats(city, startISO, durMin) {
  const s = new Date(startISO).getTime(), e = s + durMin * 60e3;
  const pts = (city?.hourly || []).filter((p) => p.v != null).map((p) => ({ t: new Date(p.time).getTime(), time: p.time, v: p.v }));
  const inWin = pts.filter((p) => p.t + 3600e3 > s && p.t < e);
  const covers = pts.length && inWin.length && s >= pts[0].t - 3600e3 && e <= pts[pts.length - 1].t + 3600e3;
  if (covers) {
    const avg = inWin.reduce((a, p) => a + p.v, 0) / inWin.length;
    const pk = inWin.reduce((a, p) => (p.v > a.v ? p : a));
    return { avg: Math.round(avg), max: Math.round(pk.v), maxAt: pk.time.slice(11, 16), forecast: true };
  }
  if (city?.aqi != null) return { avg: Math.round(city.aqi), max: Math.round(city.aqi), maxAt: null, forecast: false };
  return null;
}

function raceVerdict(avg, max, lim) {
  if (avg <= lim && max <= lim + 25) return { level: 'ok', color: '#3ddc84', text: 'Good conditions for this event. Stay hydrated and enjoy it.' };
  if (avg <= lim + 50) return { level: 'caution', color: '#ff9f1c', text: 'Fine to go ahead, but the air will have an effect. Take breaks, drink water, and consider a cleaner time of day.' };
  return { level: 'avoid', color: '#ef4444', text: 'Not recommended at this time. Poor air can harm people outdoors, especially children and anyone with asthma. Consider another time or day, or move it indoors.' };
}

function bestStart(city, e, dur, cur) {
  const d = new Date(e.when);
  let best = null;
  for (let h = 4; h <= 11; h++) {
    const iso = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h).toISOString();
    const st = windowStats(city, iso, dur);
    if (st?.forecast && (!best || st.avg < best.avg)) best = { ...st, iso, h, time: `${String(h).padStart(2, '0')}:00` };
  }
  return best && best.h !== d.getHours() && best.avg <= cur.avg - 8 ? best : null;
}

function assessRaceOld(city, e) {
  const d = DISTANCES[e.distance] || DISTANCES['10K'];
  const dur = durationMin(e);
  const st = windowStats(city, e.when, dur);
  if (!st) return { v: verdict(null), st: null, dur, suggest: null };
  return { v: raceVerdict(st.avg, st.max, d.max), st, dur, suggest: st.forecast ? bestStart(city, e, dur, st) : null };
}

/* ---------------- Any kind of event ---------------- */
export const EVENT_KINDS = {
  race: { label: 'Race or marathon', icon: '🏃' },
  match: { label: 'Football or sports match', icon: '⚽', limit: 65, dur: 120 },
  festival: { label: 'Outdoor festival or concert', icon: '🎶', limit: 100, dur: 240 },
  market: { label: 'Market or street fair', icon: '🛍️', limit: 100, dur: 180 },
  walk: { label: 'Walk, hike or tour', icon: '🥾', limit: 100, dur: 120 },
  kids: { label: "Kids' event", icon: '🧒', limit: 50, dur: 150 },
};
// How long the event lasts and the highest average AQI that still counts as good for it.
export function eventSpec(e) {
  const k = e.kind || 'race';
  if (k === 'race') { const d = DISTANCES[e.distance] || DISTANCES['10K']; return { limit: d.max, dur: durationMin(e) }; }
  const s = EVENT_KINDS[k] || EVENT_KINDS.market;
  return { limit: s.limit, dur: e.durMin || s.dur };
}
const diurnal = (h) => { h = h % 24; return h < 8 ? 0.75 : h < 11 ? 0.9 : h < 15 ? 1.0 : h < 19 ? 1.15 : 0.95; };

// What would happen if the event started at each hour of its day? Uses the forecast where it reaches, an estimate otherwise.
export function startOptions(city, e) {
  const { limit, dur } = eventSpec(e);
  const d = new Date(e.when), span = Math.max(1, Math.ceil(dur / 60)), out = [];
  for (let h = 4; h <= 21; h++) {
    const iso = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h).toISOString();
    let st = windowStats(city, iso, dur), est = false;
    if (!st) continue;
    if (!st.forecast) {
      est = true;
      const fs = Array.from({ length: span }, (_, i) => diurnal(h + i));
      st = { avg: Math.round(city.aqi * (fs.reduce((a, b) => a + b, 0) / span)), max: Math.round(city.aqi * Math.max(...fs)), maxAt: null, forecast: false };
    }
    out.push({ h, iso, est, ...st, v: raceVerdict(st.avg, st.max, limit) });
  }
  return out;
}

export function assessEvent(city, e) {
  const { limit, dur } = eventSpec(e);
  const st = windowStats(city, e.when, dur);
  if (!st) return { v: verdict(null), st: null, dur, limit, suggest: null };
  const v = raceVerdict(st.avg, st.max, limit);
  const real = startOptions(city, e).filter((o) => !o.est);
  let suggest = null;
  if (real.length) {
    const b = real.reduce((a, o) => (o.avg < a.avg ? o : a));
    if (b.h !== new Date(e.when).getHours() && b.avg <= st.avg - 8) suggest = { ...b, time: `${String(b.h).padStart(2, '0')}:00` };
  }
  return { v, st, dur, limit, suggest };
}
export const assessRace = assessEvent;
