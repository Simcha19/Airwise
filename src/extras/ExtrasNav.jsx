import { Link } from "react-router-dom";
import "./dashboard-motion.css"; // animations for the dashboard (loads wherever this component is imported)

const TOOLS = [
  ["/assistant", "💬", "Chat", "Ask Airwise AI about your air"],
  ["/exercises", "🏋️", "Exercises", "Which workouts suit today's air?"],
  ["/hydration", "💧", "Hydration", "Reminders and a daily water goal"],
  ["/run", "🏃", "Run planner", "Find the cleanest time to run"],
];

// Tiles that sit inside the dashboard layout (no longer floating over the content).
export default function ExtrasNav() {
  return (
    <nav className="xt" aria-label="More tools">
      {TOOLS.map(([to, icon, title, text], n) => (
        <Link key={to} to={to} className="xt-tile" style={{ "--i": n }}>
          <span className="xt-ic" aria-hidden="true">{icon}</span>
          <span className="xt-tx"><b>{title}</b><small>{text}</small></span>
          <span className="xt-go" aria-hidden="true">→</span>
        </Link>
      ))}
    </nav>
  );
}
