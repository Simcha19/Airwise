import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, Circle, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { EVENT_KINDS } from "./aqi";

// Real map imagery from free providers that need no API key. If one fails, the next is tried automatically.
const SRC = {
  esriStreet: { url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", attr: "Tiles &copy; Esri", native: 17 },
  esriSat: { url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", attr: "Tiles &copy; Esri, Maxar, Earthstar Geographics", native: 17 },
  osm: { url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", attr: "&copy; OpenStreetMap contributors", native: 19, ref: "origin" },
  topo: { url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", attr: "Map data &copy; OpenStreetMap contributors, SRTM | Style &copy; OpenTopoMap", native: 17 },
};
const STYLES = { Streets: ["esriStreet", "osm", "topo"], Satellite: ["esriSat"], Terrain: ["topo", "osm"], Dark: ["esriStreet", "osm"] };
const pin = (color, sel, icon) => L.divIcon({ className: `aw-pin${sel ? " sel" : ""}`, html: `<span style="background:${color}">${icon || ""}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] });

function View({ events, target, center }) {
  const map = useMap();
  useEffect(() => {
    const zoomClass = () => map.getContainer().classList.toggle("z-hi", map.getZoom() > 8);
    map.on("zoomend", zoomClass); zoomClass();
    return () => map.off("zoomend", zoomClass);
  }, [map]);
  // Always frame the chosen city: its events if it has any, otherwise the city itself.
  useEffect(() => {
    if (events.length > 1) map.fitBounds(L.latLngBounds(events.map((e) => [e.lat, e.lng])), { padding: [60, 60], maxZoom: 12 });
    else if (events.length === 1) map.setView([events[0].lat, events[0].lng], 12);
    else map.setView([center.lat, center.lon], 11);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center.lat, center.lon, events.length]);
  useEffect(() => { if (target) map.flyTo([target.lat, target.lng], 13, { duration: 1.2 }); }, [target, map]);
  return null;
}
function Picker({ active, onPick }) {
  useMapEvents({ click(e) { if (active) onPick({ lat: e.latlng.lat, lng: e.latlng.lng }); } });
  return null;
}

export default function EventMap({ events: allEvents, assess, selectedId, onSelect, userPos, picking, onPick, draftPos, city: cityProp }) {
  // Ignore events without coordinates, and cope if the page didn't pass a city.
  const events = (allEvents || []).filter((e) => e && Number.isFinite(e.lat) && Number.isFinite(e.lng));
  const cityIn = cityProp || (events[0] ? { lat: events[0].lat, lon: events[0].lng } : { lat: 9, lon: 8 });
  const city = Number.isFinite(+cityIn.lat) && Number.isFinite(+cityIn.lon) ? { lat: +cityIn.lat, lon: +cityIn.lon } : { lat: 9, lon: 8 };
  const [style, setStyle] = useState("Streets");
  const [idx, setIdx] = useState(0);
  const [failed, setFailed] = useState(false);
  const [nonce, setNonce] = useState(0);
  const errs = useRef(0);
  const list = STYLES[style];
  const src = SRC[list[Math.min(idx, list.length - 1)]];
  const selected = events.find((e) => e.id === selectedId);

  const pickStyle = (s) => { setStyle(s); setIdx(0); setFailed(false); errs.current = 0; };
  const onError = () => {
    errs.current += 1;
    if (errs.current < 4) return;
    errs.current = 0;
    if (idx < list.length - 1) setIdx(idx + 1); else setFailed(true);
  };
  const retry = () => { setIdx(0); setFailed(false); errs.current = 0; setNonce((n) => n + 1); };

  return (
    <div className={`aw-map${style === "Dark" ? " dark" : ""}`} style={picking ? { cursor: "crosshair" } : undefined}>
      <div className="map-styles" role="group" aria-label="Map style">
        {Object.keys(STYLES).map((s) => <button key={s} aria-pressed={style === s} onClick={() => pickStyle(s)}>{s}</button>)}
      </div>
      <MapContainer center={[city.lat, city.lon]} zoom={11} minZoom={3} maxZoom={18} style={{ height: "100%", width: "100%" }}>
        <TileLayer key={`${style}-${idx}-${nonce}`} url={src.url} attribution={src.attr} maxZoom={18} maxNativeZoom={src.native} referrerPolicy={src.ref || false}
          eventHandlers={{ tileerror: onError, tileload: () => { errs.current = 0; if (failed) setFailed(false); } }} />
        <Circle center={[city.lat, city.lon]} radius={20000} interactive={false} pathOptions={{ color: "#6d86ff", weight: 1.5, dashArray: "6 8", fillOpacity: 0.05 }} />
        <View events={events} target={selected} center={city} />
        <Picker active={picking} onPick={onPick} />
        {events.map((e) => {
          const a = assess(e);
          const k = EVENT_KINDS[e.kind || "race"];
          return (
            <Marker key={e.id} position={[e.lat, e.lng]} icon={pin(a.v.color, e.id === selectedId, k.icon)} eventHandlers={{ click: () => onSelect(e.id) }}>
              <Popup>
                <b>{e.title}</b><br />
                {k.label} · {new Date(e.when).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}<br />
                {a.st ? `Air during the event: avg AQI ${a.st.avg}, peak ${a.st.max}` : "No air reading yet"}<br />
                {a.v.text}
              </Popup>
            </Marker>
          );
        })}
        {draftPos && <Marker position={[draftPos.lat, draftPos.lng]} icon={pin("#6d86ff", true, "📍")} />}
        {userPos && <Marker position={[userPos.lat, userPos.lng]} icon={pin("#ffffff", false, "")}><Popup>You are here</Popup></Marker>}
        {userPos && selected && <Polyline positions={[[userPos.lat, userPos.lng], [selected.lat, selected.lng]]} pathOptions={{ color: "#6d86ff", dashArray: "6 8" }} />}
      </MapContainer>
      {failed && (
        <div className="map-banner" role="alert">
          Map images can't load on this connection. Check your internet, turn off any VPN or ad blocker for this page, then
          <button onClick={retry}>Try again</button>
        </div>
      )}
    </div>
  );
}