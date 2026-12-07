// Open-Meteo: free, no API key required.
const GEO = "https://geocoding-api.open-meteo.com/v1/search";
const AIR = "https://air-quality-api.open-meteo.com/v1/air-quality";

export async function searchCities(name) {
  const res = await fetch(`${GEO}?name=${encodeURIComponent(name)}&count=5&language=en`);
  if (!res.ok) throw new Error("City search failed");
  const data = await res.json();
  return (data.results || []).map((c) => ({
    id: c.id, name: c.name, country: c.country, admin: c.admin1, lat: c.latitude, lon: c.longitude,
  }));
}

export async function getAirQuality(lat, lon) {
  const url = `${AIR}?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide&hourly=us_aqi&forecast_days=2&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Air quality data unavailable");
  const d = await res.json();
  return { current: d.current, hourly: d.hourly };
}

// US EPA AQI bands. `fg` is the readable text color on that band.
export const BANDS = [
  { max: 50,  label: "Good",               color: "#12B76A", fg: "#06240f", advice: "Air is clean. A great time to be outside." },
  { max: 100, label: "Moderate",           color: "#FFD60A", fg: "#2b2400", advice: "Fine for most people. Unusually sensitive people should ease up on long outdoor effort." },
  { max: 150, label: "Unhealthy for some", color: "#FF8A00", fg: "#2d1600", advice: "Children, older adults and people with asthma should limit time outside." },
  { max: 200, label: "Unhealthy",          color: "#E5303A", fg: "#ffffff", advice: "Everyone should cut back on outdoor exercise. Consider a mask." },
  { max: 300, label: "Very unhealthy",     color: "#7B2CBF", fg: "#ffffff", advice: "Stay indoors where possible and keep windows closed." },
  { max: 9999, label: "Hazardous",         color: "#5A0F2E", fg: "#ffffff", advice: "Avoid going outside. Wear an N95 mask if you must." },
];
export const bandFor = (aqi) =>
  aqi == null ? { label: "No data", color: "#8A90B5", fg: "#ffffff", advice: "No reading is available for this spot right now." }
              : BANDS.find((b) => aqi <= b.max);
