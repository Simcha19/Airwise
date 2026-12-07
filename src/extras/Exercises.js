// effort: 1 (gentle) to 5 (very hard). great / ok = highest AQI for "great" and "OK with care" outdoors.
// These limits are general guidance, not an official standard. Adjust them here.
export const EXERCISES = [
  { id: "walk", name: "Gentle walk", icon: "🚶", place: "outdoor", effort: 1, great: 100, ok: 150, why: "Light effort, so you breathe in less polluted air than with harder exercise." },
  { id: "yogaO", name: "Outdoor yoga or stretching", icon: "🧘", place: "outdoor", effort: 1, great: 75, ok: 125, why: "Slow breathing, but you stay outside for a while, so cleaner air matters." },
  { id: "cycle", name: "Easy cycling", icon: "🚴", place: "outdoor", effort: 3, great: 75, ok: 125, why: "Moderate effort, and many routes put you close to traffic fumes." },
  { id: "jog", name: "Easy jog", icon: "🏃", place: "outdoor", effort: 3, great: 75, ok: 125, why: "You breathe harder than when walking, so you take in more of the air around you." },
  { id: "hike", name: "Hiking", icon: "🥾", place: "outdoor", effort: 3, great: 75, ok: 125, why: "Long, steady effort. Trails away from roads usually have cleaner air." },
  { id: "kids", name: "Kids' outdoor play", icon: "🧒", place: "outdoor", effort: 3, great: 50, ok: 100, why: "Children breathe faster than adults and their lungs are still developing." },
  { id: "football", name: "Football or basketball", icon: "⚽", place: "outdoor", effort: 4, great: 60, ok: 100, why: "Fast, stop-start effort for an hour or more means a lot of air going in." },
  { id: "run", name: "Hard run or intervals", icon: "⚡", place: "outdoor", effort: 5, great: 50, ok: 100, why: "Heavy breathing pulls polluted air deep into your lungs." },
  { id: "hiit", name: "Outdoor bootcamp or HIIT", icon: "🔥", place: "outdoor", effort: 5, great: 50, ok: 100, why: "Very hard breathing makes this the most sensitive to poor air." },
  { id: "gym", name: "Gym strength training", icon: "🏋️", place: "indoor", effort: 4, why: "Indoors, so outdoor air matters much less. On poor-air days keep windows closed." },
  { id: "home", name: "Home workout", icon: "🏠", place: "indoor", effort: 3, why: "Indoors, so outdoor air matters much less. On poor-air days keep windows closed." },
  { id: "yogaI", name: "Indoor yoga or pilates", icon: "🧘‍♀️", place: "indoor", effort: 1, why: "A calm, low-effort option that doesn't depend on the air outside." },
  { id: "swim", name: "Indoor swimming", icon: "🏊", place: "indoor", effort: 4, why: "A full-body workout in a covered pool, away from outdoor pollution." },
  { id: "dance", name: "Dance or aerobics class", icon: "💃", place: "indoor", effort: 3, why: "Fun, energetic exercise that doesn't depend on the air outside." },
];

export const t12 = (h) => `${h % 12 || 12} ${h % 24 < 12 ? "am" : "pm"}`;

// Used only for hours the forecast doesn't cover: cleaner early, worse in the afternoon.
const factor = (h) => (h < 8 ? 0.75 : h < 11 ? 0.9 : h < 15 ? 1.0 : h < 19 ? 1.15 : 0.95);

// Air score for each hour from 4 am to 9 pm: the real forecast where available, an estimate otherwise.
export function dayHours(city) {
  const m = {}, now = Date.now(), nowH = new Date().getHours();
  for (const p of city.hourly || []) {
    const t = new Date(p.time).getTime();
    if (p.v == null || t < now - 3600e3 || t > now + 24 * 3600e3) continue;
    const h = parseInt(p.time.slice(11, 13), 10);
    if (!(h in m)) m[h] = Math.round(p.v);
  }
  return Array.from({ length: 18 }, (_, i) => {
    const h = i + 4;
    return { h, v: m[h] ?? Math.round(city.aqi * factor(h)), est: !(h in m), tm: h < nowH };
  });
}

export function rate(ex, v, sens) {
  if (ex.place === "indoor") return "great";
  const k = sens ? 0.6 : 1;
  return v <= ex.great * k ? "great" : v <= ex.ok * k ? "ok" : "skip";
}

export function rankAt(v, sens) {
  const out = { great: [], ok: [], skip: [] };
  EXERCISES.forEach((e) => out[rate(e, v, sens)].push(e));
  return out;
}

// Stretches of the day when the air is at or below the exercise's limit ("great" or "ok").
export function windowsFor(hours, ex, sens, key = "great") {
  const lim = ex[key] * (sens ? 0.6 : 1), w = [];
  hours.forEach((x, i) => {
    if (x.v > lim) return;
    const l = w[w.length - 1];
    if (l && l.end === i - 1) l.end = i; else w.push({ start: i, end: i });
  });
  return w.map((x) => ({ from: hours[x.start].h, to: hours[x.end].h + 1, tm: hours[x.start].tm }));
}
