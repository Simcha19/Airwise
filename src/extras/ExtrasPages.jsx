import { useNavigate, useOutletContext } from "react-router-dom";
import Chatbot from "./Chatbot.jsx";
import ExercisesPage from "./ExercisesPage.jsx";
import Hydration from "./Hydration.jsx";
import RunPlanner from "./RunPlanner.jsx";

export function ChatPage() {
  const { cities, city } = useOutletContext();
  return <Chatbot cities={cities} city={city} />;
}
export function ExercisesRoute() {
  const { city } = useOutletContext();
  return <ExercisesPage city={city} />;
}
export function HydrationPage() {
  const { city, runMinutes } = useOutletContext();
  return <Hydration aqi={city.aqi} runMinutes={runMinutes} />;
}
export function RunPage() {
  const { city, setRunMinutes } = useOutletContext();
  const go = useNavigate();
  return <RunPlanner city={city} onPlan={(m) => { setRunMinutes(m); go("/hydration"); }} />;
}
