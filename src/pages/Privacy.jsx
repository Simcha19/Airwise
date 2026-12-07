import { Link } from "react-router-dom";

export default function Privacy() {
  return (
    <main className="doc">
      <p><Link to="/">← Back to Airwise</Link></p>
      <h1>Privacy policy</h1>
      <p className="muted">Last updated: 2 December 2026</p>

      <h2>Your account</h2>
      <p>Airwise accounts are created and kept on your own device. Your name and email are stored in this browser, and your password is stored only as a salted hash. Nothing is sent to our servers.</p>

      <h2>Stored on your device</h2>
      <p>Your account, saved cities and light/dark choice are kept in your browser's local storage. They never leave your device. You can remove them any time by deleting your account from the bottom of the home screen.</p>

      <h2>Location</h2>
      <p>If you tap "Use my location", your device's coordinates are sent to Open-Meteo to fetch the air-quality reading. We don't store your location.</p>

      <h2>Third parties</h2>
      <p>Open-Meteo provides city search and air-quality data. We don't sell data or show ads.</p>
    </main>
  );
}
