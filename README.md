# Airwise extra pages (react-router version)

1. Copy this folder to `src/extras/` and put the new `App.jsx` at `src/App.jsx`.
2. `npm install leaflet react-leaflet@4`  (React 19: `react-leaflet@5`)
3. In Dashboard.jsx add links, e.g.
   import { Link } from "react-router-dom";
   <Link to="/assistant">Chat</Link> <Link to="/events">Events</Link>
   <Link to="/hydration">Hydration</Link> <Link to="/run">Run planner</Link>
4. In ExtrasLayout.jsx replace DEFAULT_CITIES with your real cities + AQI.